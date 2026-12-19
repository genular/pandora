<template>
    <div class="editing-pca-tab">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert
                    :title="$t('globals.alerts.feature_unavailable_title')"
                    :description="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.alert.function_disabled.description')"
                    type="warning"
                    style="margin-top: 12px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <discovery-smart-guide
            v-if="tabEnabled !== false"
            mode="pca"
            :columns="availableColumns"
            :summary="selectedFileDetails ? selectedFileDetails.summary : null"
            :selected-features="settingsForm.selectedColumns"
            :selected-groups="settingsForm.groupingVariables"
            :excluded-columns="settingsForm.excludedColumns"
            :current-pre-process="selectedPreProcess"
            @toggle-feature="onGuideToggleFeature"
            @toggle-group="onGuideToggleGroup"
            @apply-feature-preset="onGuideApplyPreset"
            @exclude-columns="onGuideExcludeColumns"
            @apply-preprocess="onGuideApplyPreProcess"
            @apply-starter="onGuideApplyStarter"
        />
        <el-row v-if="tabEnabled !== false" :gutter="16" class="editing-split-row">
            <el-col :xs="24" :sm="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                    <el-collapse v-model="activeSections" :accordion="false" class="settings-tabpanel-content">
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.sections.column_selection')" name="columnSelection">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.columns.title") }}</span>
                                    <span class="field-label-actions">
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.columns.description')" />
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.export_column_metadata')">
                                            <el-button
                                                size="mini"
                                                type="success"
                                                plain
                                                circle
                                                icon="el-icon-download"
                                                :aria-label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.export_column_metadata')"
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
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.first_n_columns.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.first_n_columns.description')" />
                                </div>
                                <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="100" :min="2" :max="50000"></el-input-number>
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.exclude_columns.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.exclude_columns.description')" />
                                </div>
                                <column-select
                                    v-model="settingsForm.excludedColumns"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.columns.placeholder')"
                                />
                            </el-form-item>
                        </el-collapse-item>

                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.sections.preprocessing')" name="preprocessingOptions">
                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.remove_by_unique.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.remove_by_unique.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.cutOffUnique"></el-switch>
                                </div>
                            </el-form-item>

                            <el-form-item v-if="settingsForm.cutOffUnique === true">
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.unique_threshold.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.unique_threshold.description')" />
                                </div>
                                <el-input-number size="small" v-model="settingsForm.cutOffUniqueSize" :step="1" :max="10000" :min="1"></el-input-number>
                            </el-form-item>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.remove_less_10p.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.remove_less_10p.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.remove_less_10p"></el-switch>
                                </div>
                            </el-form-item>

                            <preprocess-controls
                                v-model="selectedPreProcess"
                                :has-na="datasetHasNa"
                                :tooltip-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.preprocess_tooltip')"
                            />

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.remove_na.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.remove_na.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.removeNA"></el-switch>
                                </div>
                            </el-form-item>
                        </el-collapse-item>

                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.sections.pca_settings')" name="PCASettings">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.grouping_variable.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.grouping_variable.description')" />
                                </div>
                                <column-select
                                    v-model="settingsForm.groupingVariables"
                                    :columns="availableColumns"
                                    :multiple="true"
                                    :emit-object="true"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isGroupingOptionDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.axis_x.title") }}</span>
                                            <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.axis_x.description')" />
                                        </div>
                                        <el-select size="small" v-model="settingsForm.pcaComponentsDisplayX" placeholder="PC1">
                                            <el-option
                                                v-for="item in selectedOptions.pca_components"
                                                :key="'x_' + item"
                                                :label="item"
                                                :value="item"
                                                :disabled="item === settingsForm.pcaComponentsDisplayY"
                                            ></el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.axis_y.title") }}</span>
                                            <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.axis_y.description')" />
                                        </div>
                                        <el-select size="small" v-model="settingsForm.pcaComponentsDisplayY" placeholder="PC2">
                                            <el-option
                                                v-for="item in selectedOptions.pca_components"
                                                :key="'y_' + item"
                                                :label="item"
                                                :value="item"
                                                :disabled="item === settingsForm.pcaComponentsDisplayX"
                                            ></el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <el-row class="settings-mini-grid">
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.analysis_method.title") }}</span>
                                            <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.analysis_method.description')" />
                                        </div>
                                        <el-select v-model="settingsForm.analysis_method" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.select_placeholder')">
                                            <el-option v-for="item in selectedOptions.analysis_method" :key="item.id" :label="item.name" :value="item.id">
                                                <span style="float: left">{{ item.name }}</span>
                                                <span style="float: right; color: #8492a6; font-size: 13px">
                                                    <el-tooltip placement="top">
                                                        <div slot="content" style="text-align: center">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.analysis_method.options." + item.id + ".description") }}</div>
                                                        <span class="el-icon-info"></span>
                                                    </el-tooltip>
                                                </span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item>
                                        <div class="field-label-row">
                                            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.kmo_bartlett_limit.title") }}</span>
                                            <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.kmo_bartlett_limit.description')" />
                                        </div>
                                        <el-input-number size="small" v-model="settingsForm.kmo_bartlett_limit" :step="100" :max="100000" :min="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.display_loadings.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.display_loadings.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.displayLoadings"></el-switch>
                                </div>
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
                            <el-button size="small" type="danger" plain round @click="downloadRawData(plot_data.saveObjectHash, '_pca_analysis')">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-tooltip v-if="plot_data.saveDatasetHash !== false" placement="top">
                            <div slot="content">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.buttons.download_csv_tooltip") }}</div>
                            <el-button size="small" type="success" plain round icon="el-icon-document" @click="downloadRawData(plot_data.saveDatasetHash, '_pca_dataset')">
                                CSV
                            </el-button>
                        </el-tooltip>
                        <el-button v-if="loadingPlot" type="danger" size="small" round icon="el-icon-close" @click="cancelActiveRequest(false)">
                            {{ $t("globals.buttons.cancel") }}
                        </el-button>
                        <el-button v-else type="primary" size="small" round icon="el-icon-data-analysis" @click="redrawImage">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19" class="correlation-svg-container">
                <discovery-workbench-shell
                    :title="workbenchTitle"
                    :kpi-cards="workbenchKpiCards"
                    :stage-view.sync="workbenchStageView"
                    :show-stage-toggle="activePCATabName !== 'tab_batch_audit'"
                    :interactive-disabled="!hasInteractiveScatter"
                    :style-button-label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.workbench.style_button')"
                    :style-drawer-title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.workbench.style_drawer_title')"
                >
                    <span
                        v-if="hasInteractiveScatter && activePCATabName !== 'tab_individuals' && activePCATabName !== 'tab_batch_audit'"
                        slot="bar-left"
                        class="dwb-bar-hint"
                    >
                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.workbench.interactive_hint_prefix") }}
                        <el-button type="text" size="mini" class="dwb-inline-link" @click="activePCATabName = 'tab_individuals'">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.individuals") }}
                        </el-button>
                    </span>

                    <div slot="bar-actions" class="dwb-bar-actions-inline">
                        <span v-if="isPlotCached && activePCATabName !== 'tab_batch_audit'" class="scatter-cache-chip">
                            <i class="el-icon-time"></i> {{ $t("globals.common.cached") }}
                        </span>
                        <el-button
                            v-if="activePCATabName !== 'tab_batch_audit' && Number(selectedFileId) > 0"
                            size="mini"
                            plain
                            icon="el-icon-s-data"
                            @click="activePCATabName = 'tab_batch_audit'"
                        >
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.buttons.batch_pvca") }}
                        </el-button>
                        <el-button
                            v-if="hasInteractiveScatter && activePCATabName !== 'tab_batch_audit'"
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
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.theme')">
                                        <el-select v-model="settingsForm.theme" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.select_placeholder')">
                                            <el-option v-for="item in selectedOptions.theme" :key="item.id" :label="item.name" :value="item.id">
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
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.color')">
                                        <el-select v-model="settingsForm.colorPalette" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.select_placeholder')">
                                            <el-option v-for="item in selectedOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id">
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
                                                            <span style="max-width: 150px; display: block">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.colorblind", { value: item.colorblind ? $t("globals.common.yes") : $t("globals.common.no") }) }}</span>
                                                        </div>
                                                        <span class="el-icon-info"></span>
                                                    </el-tooltip>
                                                </span>
                                            </el-option>
                                        </el-select>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.font_size')">
                                        <el-input-number size="small" v-model="settingsForm.fontSize" :step="1" :min="8" :max="24"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.point_size')">
                                        <el-input-number size="small" v-model="settingsForm.pointSize" :step="0.5" :min="0.1" :max="25"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.label_size')">
                                        <el-input-number size="small" v-model="settingsForm.labelSize" :step="1" :min="1" :max="25"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.ellipse_alpha')">
                                        <el-input-number size="small" v-model="settingsForm.ellipseAlpha" :step="0.01" :min="0" :max="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.ratio')">
                                        <el-input-number size="small" v-model="settingsForm.aspect_ratio" :step="0.1" :max="4" :min="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                                <el-col :span="12">
                                    <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.plot_size')">
                                        <el-input-number size="small" v-model="settingsForm.plot_size" :step="1" :max="48" :min="1"></el-input-number>
                                    </el-form-item>
                                </el-col>
                            </el-row>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.show_ellipses.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.form.show_ellipses.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.addEllipses"></el-switch>
                                </div>
                            </el-form-item>

                            <div class="dwb-drawer-footer">
                                <el-button type="primary" size="small" round icon="el-icon-refresh" :disabled="loadingPlot" @click="redrawImage">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.buttons.apply_and_rerender") }}
                                </el-button>
                            </div>
                        </el-form>
                    </div>

                    <template slot-scope="stage">
                <el-tabs v-model="activePCATabName" type="border-card" class="tab-container-second">
                    <!-- Bartlett / KMO Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.bartlett')"
                        name="bartlett"
                        :lazy="true"
                        :disabled="activePCATabName !== 'bartlett' && !hasBartlettDetails"
                    >
                        <div v-if="loadingPlot && hasBartlettDetails" class="text-pane-loading-bar" role="status">
                            <span><i class="el-icon-loading"></i> {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.bartlett_recomputing") }}</span>
                            <el-button size="mini" type="danger" plain round icon="el-icon-close" @click="cancelActiveRequest(false)">{{ $t("globals.buttons.cancel") }}</el-button>
                        </div>
                        <div v-if="hasBartlettDetails">
                            <div v-if="details.bartlett !== false" class="code-output">
                                <div class="code-header">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.bartlett_header") }}
                                </div>
                                <div class="highlight_code">{{ details.bartlett }}</div>
                            </div>
                            <div v-if="details.kmo !== false" class="code-output">
                                <div class="code-header">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.kmo_header") }}
                                </div>
                                <div class="highlight_code">{{ details.kmo }}</div>
                            </div>
                        </div>
                        <plot-viewer
                            v-else
                            :src="''"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.bartlett.title')"
                            :loading="loadingPlot"
                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.bartlett.loading')"
                            :error-message="plotError"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-document"
                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.bartlett.empty_title')"
                            :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.bartlett.empty_description')"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Eigenvalues / Variances Tab (default) -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.eigenvalues_variances')"
                        name="tab_eigenvalues"
                        :disabled="activePCATabName !== 'tab_eigenvalues' && isTabDisabled('plot_scree') && details.eig === false && !isPanelAvailable('scree')"
                    >
                        <el-tabs
                            v-if="plot_data.plot_scree_url || details.eig !== false || isPanelAvailable('scree')"
                            v-model="activeEigSubTab"
                            :tab-position="responsiveTabPosition('left')"
                        >
                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.scree_plot')" name="tab_eigenvalues_scree_plot">
                                <el-collapse v-model="openHelpPanels.scree" class="pca-help-collapse">
                                    <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                        <div class="tab_intro_text">
                                            <p>
                                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.scree.p1") }}
                                            </p>
                                            <p>
                                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.scree.p2") }}
                                            </p>
                                            <p>
                                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.scree.references_prefix") }}
                                                <a href="https://stats.stackexchange.com/a/143949" target="_blank" rel="noopener noreferrer">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.scree.ref_geometric") }}</a>,
                                                <a href="https://stats.stackexchange.com/a/35653" target="_blank" rel="noopener noreferrer">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.scree.ref_eigenvalues") }}</a>, {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.scree.references_and") }}
                                                <a
                                                    href="https://web.archive.org/web/20210221232219/https://www.sthda.com/english/articles/31-principal-component-methods-in-r-practical-guide/112-pca-principal-component-analysis-essentials/"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.scree.ref_sthda") }}</a>.
                                            </p>
                                        </div>
                                    </el-collapse-item>
                                </el-collapse>
                                <plot-viewer
                                    :src="plot_data.plot_scree_url"
                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.scree_title')"
                                    :caption="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.scree_caption', { method: settingsForm.analysis_method, x: settingsForm.pcaComponentsDisplayX, y: settingsForm.pcaComponentsDisplayY })"
                                    :filename="getBaseFilename() + '_pca_plot_scree'"
                                    :loading="loadingPlot"
                                    :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.computing_plots')"
                                    :error-message="plotError"
                                    :show-svg-download="Boolean(plot_data.plot_scree_has_svg)"
                                    :resolve-svg="makeSvgResolver('plot_scree')"
                                    :cached="isPlotCached"
                                    :cached-at="plotCachedAt"
                                    @generate="redrawImage"
                                    @rerender="handleForceRerender"
                                    @cancel="cancelActiveRequest(false)"
                                    @download-svg="downloadSvgKey('plot_scree', getBaseFilename() + '_pca_plot_scree')"
                                />
                            </el-tab-pane>
                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.eigenvalues_table')" name="tab_eigenvalues_table" :lazy="true">
                                <div v-if="loadingPlot" class="text-pane-loading-bar" role="status">
                                    <span><i class="el-icon-loading"></i> {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.eigenvalues_recomputing") }}</span>
                                    <el-button size="mini" type="danger" plain round icon="el-icon-close" @click="cancelActiveRequest(false)">{{ $t("globals.buttons.cancel") }}</el-button>
                                </div>
                                <el-collapse v-model="openHelpPanels.eig" class="pca-help-collapse">
                                    <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_table_example')" name="help">
                                        <div class="tab_intro_text">
                                            <em>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.eigenvalues_table.emphasis") }}</em>
                                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.eigenvalues_table.body") }}
                                        </div>
                                    </el-collapse-item>
                                </el-collapse>
                                <div v-if="details.eig !== false" class="code-output">
                                    <div class="highlight_code">{{ details.eig }}</div>
                                </div>
                            </el-tab-pane>
                        </el-tabs>
                        <plot-viewer
                            v-else
                            :src="''"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.main_empty.title')"
                            :loading="loadingPlot"
                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.computing_plots')"
                            :error-message="plotError"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-pie-chart"
                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.main_empty.empty_title')"
                            :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.main_empty.empty_description')"
                            :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.main_empty.empty_hint')"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Variables Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.variables')"
                        name="tab_variables"
                        :lazy="true"
                        :disabled="activePCATabName !== 'tab_variables' && isTabDisabled('plot_var_cos2_correlation') && !isPanelAvailable('var_cos2') && !isPanelAvailable('var_contrib')"
                    >
                        <el-tabs v-model="activeVarSubTab" :tab-position="responsiveTabPosition('left')">
                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_circles')" name="tab_variables_correlation_circle">
                                <el-tabs v-model="activeVarCircleTab" tab-position="top">
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_plot')" name="tab_variables_correlation_circle_correlation_plot">
                                        <el-collapse v-model="openHelpPanels.varCircle" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.var_circle") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_var_cos2_correlation_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.var_cos2_circle_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_var_cos2_correlation'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_var_cos2_correlation_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_var_cos2_correlation')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_var_cos2_correlation', getBaseFilename() + '_pca_var_cos2_correlation')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_plot_clustered')" name="tab_variables_correlation_circle_correlation_plot_clustered" :lazy="true">
                                        <el-collapse v-model="openHelpPanels.varCluster" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.var_cluster") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_var_cos2_correlation_cluster_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.var_cos2_cluster_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_var_cos2_cluster'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_var_cos2_correlation_cluster_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_var_cos2_correlation_cluster')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_var_cos2_correlation_cluster', getBaseFilename() + '_pca_var_cos2_cluster')"
                                        />
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>

                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.quality_of_representation')" name="tab_variables_quality" :lazy="true">
                                <el-tabs v-model="activeVarQualityTab" tab-position="top">
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_plot')" name="tab_variables_quality_correlation">
                                        <el-collapse v-model="openHelpPanels.varQualCorr" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.var_qual_corr") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_var_cos2_corrplot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.var_cos2_matrix_title')"
                                            :filename="getBaseFilename() + '_pca_var_cos2_corrplot'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_var_cos2_corrplot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_var_cos2_corrplot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_var_cos2_corrplot', getBaseFilename() + '_pca_var_cos2_corrplot')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.bar_plot')" name="tab_variables_quality_bar" :lazy="true">
                                        <el-collapse v-model="openHelpPanels.varQualBar" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.var_qual_bar") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_var_bar_plot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.var_cos2_bar_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_var_cos2_bar'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_var_bar_plot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_var_bar_plot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_var_bar_plot', getBaseFilename() + '_pca_var_cos2_bar')"
                                        />
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>

                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.var_contributions')" name="tab_variables_contributions" :lazy="true">
                                <el-tabs v-model="activeVarContribTab" tab-position="top">
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_plot')" name="tab_variables_contributions_correlation">
                                        <el-collapse v-model="openHelpPanels.varContribCorr" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.var_contrib_corr") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_var_contrib_corrplot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.var_contrib_matrix_title')"
                                            :filename="getBaseFilename() + '_pca_var_contrib_corrplot'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_var_contrib_corrplot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_var_contrib_corrplot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_var_contrib_corrplot', getBaseFilename() + '_pca_var_contrib_corrplot')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.bar_plot')" name="tab_variables_contributions_bar" :lazy="true">
                                        <el-collapse v-model="openHelpPanels.varContribBar" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.var_contrib_bar") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_var_contrib_bar_plot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.var_contrib_bar_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_var_contrib_bar'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_var_contrib_bar_plot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_var_contrib_bar_plot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_var_contrib_bar_plot', getBaseFilename() + '_pca_var_contrib_bar')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_circle')" name="tab_variables_contributions_correlation_circle" :lazy="true">
                                        <plot-viewer
                                            :src="plot_data.plot_var_contrib_correlation_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.var_contrib_circle_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_var_contrib_circle'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_var_contrib_correlation_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_var_contrib_correlation')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_var_contrib_correlation', getBaseFilename() + '_pca_var_contrib_circle')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.dimension_description')" name="tab_variables_contributions_dimension" :lazy="true">
                                        <div v-if="details.desc_dim_1 !== false || details.desc_dim_2 !== false">
                                            <div v-if="details.desc_dim_1 !== false" class="code-output">
                                                <div class="code-header">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.dim1_header_prefix") }} <code>data$res.desc$Dim.1</code> {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.dim1_header_suffix") }}
                                                </div>
                                                <div class="highlight_code">{{ details.desc_dim_1 }}</div>
                                            </div>
                                            <div v-if="details.desc_dim_2 !== false" class="code-output">
                                                <div class="code-header">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.dim2_header") }}</div>
                                                <div class="highlight_code">{{ details.desc_dim_2 }}</div>
                                            </div>
                                        </div>
                                        <plot-viewer
                                            v-else
                                            :src="''"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.dim_desc.title')"
                                            :loading="loadingPlot"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            empty-icon="el-icon-document"
                                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.dim_desc.empty_title')"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                        />
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>
                        </el-tabs>
                    </el-tab-pane>

                    <!-- Individuals Tab (fixed all copy-pasted 'variables' labels/prose -> 'individuals / samples') -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.individuals')"
                        name="tab_individuals"
                        :lazy="true"
                        :disabled="activePCATabName !== 'tab_individuals' && isTabDisabled('plot_ind_cos2_correlation') && !hasInteractiveScatter && !isPanelAvailable('ind_cos2') && !isPanelAvailable('ind_contrib')"
                    >
                        <el-tabs v-model="activeIndSubTab" :tab-position="responsiveTabPosition('left')">
                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.individuals_factor_map')" name="tab_individuals_factor_map">
                                <el-tabs v-model="activeIndCircleTab" tab-position="top">
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.all_individuals')" name="tab_individuals_factor_map_original">
                                        <div
                                            v-if="stage.effectiveView === 'split' && interactiveScatterData"
                                            key="pca-split-ind-cos2"
                                            class="dwb-split-grid"
                                        >
                                            <div key="pca-split-int-wrap-ind-cos2" class="dwb-split-pane">
                                                <interactive-scatter
                                                    v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_factor_map' && activeIndCircleTab === 'tab_individuals_factor_map_original'"
                                                    :key="'pca-split-int-ind-cos2'"
                                                    :interactive-data="interactiveScatterData"
                                                    :file-id="selectedFileId"
                                                    :file-name="getBaseFilename()"
                                                    :height="isMobile ? '360px' : '480px'"
                                                    default-color-by="cos2"
                                                    :loading="loadingPlot"
                                                />
                                            </div>
                                            <div key="pca-split-pub-wrap-ind-cos2" class="dwb-split-pane">
                                                <plot-viewer
                                                    :key="'pca-split-pub-ind-cos2'"
                                                    :src="plot_data.plot_ind_cos2_correlation_url"
                                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_cos2_title')"
                                                    :caption="axesCaption"
                                                    :filename="getBaseFilename() + '_pca_ind_cos2'"
                                                    :loading="loadingPlot"
                                                    :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                                    :error-message="plotError"
                                                    :show-svg-download="Boolean(plot_data.plot_ind_cos2_correlation_has_svg)"
                                                    :resolve-svg="makeSvgResolver('plot_ind_cos2_correlation')"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey('plot_ind_cos2_correlation', getBaseFilename() + '_pca_ind_cos2')"
                                                />
                                            </div>
                                        </div>
                                        <div
                                            v-else-if="stage.effectiveView === 'interactive' && interactiveScatterData"
                                            key="pca-int-wrap-ind-cos2"
                                        >
                                            <interactive-scatter
                                                v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_factor_map' && activeIndCircleTab === 'tab_individuals_factor_map_original'"
                                                :key="'pca-int-ind-cos2'"
                                                :interactive-data="interactiveScatterData"
                                                :file-id="selectedFileId"
                                                :file-name="getBaseFilename()"
                                                :height="isMobile ? '380px' : '540px'"
                                                default-color-by="cos2"
                                                :loading="loadingPlot"
                                            />
                                        </div>
                                        <plot-viewer
                                            v-else
                                            :key="'pca-pub-ind-cos2'"
                                            :src="plot_data.plot_ind_cos2_correlation_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_cos2_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_ind_cos2'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_ind_cos2_correlation_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_ind_cos2_correlation')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_ind_cos2_correlation', getBaseFilename() + '_pca_ind_cos2')"
                                        />
                                    </el-tab-pane>

                                    <el-tab-pane
                                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.grouped')"
                                        name="tab_individuals_factor_map_grouped"
                                        :lazy="true"
                                        :disabled="!plot_data.plot_ind_cos2_correlation_grouped.length"
                                    >
                                        <el-tabs
                                            v-if="plot_data.plot_ind_cos2_correlation_grouped.length"
                                            v-model="activeIndGroupedTab"
                                            :tab-position="responsiveTabPosition('right', 1200)"
                                        >
                                            <el-tab-pane
                                                v-for="(plotData, plotIndex) in plot_data.plot_ind_cos2_correlation_grouped"
                                                :key="'tab_ind_grp_' + plotIndex"
                                                :label="plotData.name"
                                                :name="'tab_ind_grp_' + plotIndex"
                                                :lazy="plotIndex !== 0"
                                            >
                                                <div
                                                    v-if="stage.effectiveView === 'split' && interactiveScatterData"
                                                    :key="'pca-split-ind-grp-' + plotIndex"
                                                    class="dwb-split-grid"
                                                >
                                                    <div :key="'pca-split-int-wrap-ind-grp-' + plotIndex" class="dwb-split-pane">
                                                        <interactive-scatter
                                                            v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_factor_map' && activeIndCircleTab === 'tab_individuals_factor_map_grouped' && activeIndGroupedTab === ('tab_ind_grp_' + plotIndex)"
                                                            :key="'pca-split-int-ind-grp-' + plotIndex"
                                                            :interactive-data="interactiveScatterData"
                                                            :file-id="selectedFileId"
                                                            :file-name="getBaseFilename()"
                                                            :height="isMobile ? '360px' : '480px'"
                                                            :default-color-by="plotData.name"
                                                            :loading="loadingPlot"
                                                        />
                                                    </div>
                                                    <div :key="'pca-split-pub-wrap-ind-grp-' + plotIndex" class="dwb-split-pane">
                                                        <plot-viewer
                                                            :key="'pca-split-pub-ind-grp-' + plotIndex"
                                                            :src="plotData.pngUrl"
                                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_grouped_title', { name: plotData.name })"
                                                            :caption="settingsForm.addEllipses ? $t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_grouped_caption_ellipses', { name: plotData.name, axes: axesCaption }) : $t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_grouped_caption', { name: plotData.name, axes: axesCaption })"
                                                            :filename="getBaseFilename() + '_pca_ind_grouped_' + plotIndex"
                                                            :loading="loadingPlot"
                                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                                            :show-svg-download="Boolean(plotData.hasSvg)"
                                                            :resolve-svg="makeSvgResolver(plotData.svgKey)"
                                                            :cached="isPlotCached"
                                                            :cached-at="plotCachedAt"
                                                            @rerender="handleForceRerender"
                                                            @cancel="cancelActiveRequest(false)"
                                                            @download-svg="downloadSvgKey(plotData.svgKey, getBaseFilename() + '_pca_ind_grouped_' + plotIndex)"
                                                        />
                                                    </div>
                                                </div>
                                                <div
                                                    v-else-if="stage.effectiveView === 'interactive' && interactiveScatterData"
                                                    :key="'pca-int-wrap-ind-grp-' + plotIndex"
                                                >
                                                    <interactive-scatter
                                                        v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_factor_map' && activeIndCircleTab === 'tab_individuals_factor_map_grouped' && activeIndGroupedTab === ('tab_ind_grp_' + plotIndex)"
                                                        :key="'pca-int-ind-grp-' + plotIndex"
                                                        :interactive-data="interactiveScatterData"
                                                        :file-id="selectedFileId"
                                                        :file-name="getBaseFilename()"
                                                        :height="isMobile ? '380px' : '540px'"
                                                        :default-color-by="plotData.name"
                                                        :loading="loadingPlot"
                                                    />
                                                </div>
                                                <plot-viewer
                                                    v-else
                                                    :key="'pca-pub-ind-grp-' + plotIndex"
                                                    :src="plotData.pngUrl"
                                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_grouped_title', { name: plotData.name })"
                                                    :caption="settingsForm.addEllipses ? $t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_grouped_caption_ellipses', { name: plotData.name, axes: axesCaption }) : $t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_grouped_caption', { name: plotData.name, axes: axesCaption })"
                                                    :filename="getBaseFilename() + '_pca_ind_grouped_' + plotIndex"
                                                    :loading="loadingPlot"
                                                    :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                                    :show-svg-download="Boolean(plotData.hasSvg)"
                                                    :resolve-svg="makeSvgResolver(plotData.svgKey)"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey(plotData.svgKey, getBaseFilename() + '_pca_ind_grouped_' + plotIndex)"
                                                />
                                            </el-tab-pane>
                                        </el-tabs>
                                    </el-tab-pane>

                                    <el-tab-pane
                                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.biplot')"
                                        name="tab_individuals_factor_map_biplot"
                                        :lazy="true"
                                        :disabled="!plot_data.plot_ind_cos2_correlation_grouped_biplot.length"
                                    >
                                        <el-tabs
                                            v-if="plot_data.plot_ind_cos2_correlation_grouped_biplot.length"
                                            v-model="activeIndBiplotTab"
                                            :tab-position="responsiveTabPosition('right', 1200)"
                                        >
                                            <el-tab-pane
                                                v-for="(plotData, plotIndex) in plot_data.plot_ind_cos2_correlation_grouped_biplot"
                                                :key="'tab_ind_biplot_' + plotIndex"
                                                :label="plotData.name"
                                                :name="'tab_ind_biplot_' + plotIndex"
                                                :lazy="plotIndex !== 0"
                                            >
                                                <div
                                                    v-if="stage.effectiveView === 'split' && interactiveScatterData"
                                                    :key="'pca-split-ind-biplot-' + plotIndex"
                                                    class="dwb-split-grid"
                                                >
                                                    <div :key="'pca-split-int-wrap-ind-biplot-' + plotIndex" class="dwb-split-pane">
                                                        <interactive-scatter
                                                            v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_factor_map' && activeIndCircleTab === 'tab_individuals_factor_map_biplot' && activeIndBiplotTab === ('tab_ind_biplot_' + plotIndex)"
                                                            :key="'pca-split-int-ind-biplot-' + plotIndex"
                                                            :interactive-data="interactiveScatterData"
                                                            :file-id="selectedFileId"
                                                            :file-name="getBaseFilename()"
                                                            :height="isMobile ? '360px' : '480px'"
                                                            :default-color-by="plotData.name"
                                                            :loading="loadingPlot"
                                                        />
                                                    </div>
                                                    <div :key="'pca-split-pub-wrap-ind-biplot-' + plotIndex" class="dwb-split-pane">
                                                        <plot-viewer
                                                            :key="'pca-split-pub-ind-biplot-' + plotIndex"
                                                            :src="plotData.pngUrl"
                                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_biplot_title', { name: plotData.name })"
                                                            :caption="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_biplot_caption', { name: plotData.name, axes: axesCaption })"
                                                            :filename="getBaseFilename() + '_pca_ind_biplot_' + plotIndex"
                                                            :loading="loadingPlot"
                                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                                            :show-svg-download="Boolean(plotData.hasSvg)"
                                                            :resolve-svg="makeSvgResolver(plotData.svgKey)"
                                                            :cached="isPlotCached"
                                                            :cached-at="plotCachedAt"
                                                            @rerender="handleForceRerender"
                                                            @cancel="cancelActiveRequest(false)"
                                                            @download-svg="downloadSvgKey(plotData.svgKey, getBaseFilename() + '_pca_ind_biplot_' + plotIndex)"
                                                        />
                                                    </div>
                                                </div>
                                                <div
                                                    v-else-if="stage.effectiveView === 'interactive' && interactiveScatterData"
                                                    :key="'pca-int-wrap-ind-biplot-' + plotIndex"
                                                >
                                                    <interactive-scatter
                                                        v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_factor_map' && activeIndCircleTab === 'tab_individuals_factor_map_biplot' && activeIndBiplotTab === ('tab_ind_biplot_' + plotIndex)"
                                                        :key="'pca-int-ind-biplot-' + plotIndex"
                                                        :interactive-data="interactiveScatterData"
                                                        :file-id="selectedFileId"
                                                        :file-name="getBaseFilename()"
                                                        :height="isMobile ? '380px' : '540px'"
                                                        :default-color-by="plotData.name"
                                                        :loading="loadingPlot"
                                                    />
                                                </div>
                                                <plot-viewer
                                                    v-else
                                                    :key="'pca-pub-ind-biplot-' + plotIndex"
                                                    :src="plotData.pngUrl"
                                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_biplot_title', { name: plotData.name })"
                                                    :caption="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_biplot_caption', { name: plotData.name, axes: axesCaption })"
                                                    :filename="getBaseFilename() + '_pca_ind_biplot_' + plotIndex"
                                                    :loading="loadingPlot"
                                                    :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                                    :show-svg-download="Boolean(plotData.hasSvg)"
                                                    :resolve-svg="makeSvgResolver(plotData.svgKey)"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey(plotData.svgKey, getBaseFilename() + '_pca_ind_biplot_' + plotIndex)"
                                                />
                                            </el-tab-pane>
                                        </el-tabs>
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>

                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.quality_of_representation')" name="tab_individuals_quality" :lazy="true">
                                <el-tabs v-model="activeIndQualityTab" tab-position="top">
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_plot')" name="tab_individuals_quality_correlation">
                                        <el-collapse v-model="openHelpPanels.indQualCorr" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.ind_qual_corr") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_ind_cos2_corrplot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_cos2_matrix_title')"
                                            :filename="getBaseFilename() + '_pca_ind_cos2_corrplot'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_ind_cos2_corrplot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_ind_cos2_corrplot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_ind_cos2_corrplot', getBaseFilename() + '_pca_ind_cos2_corrplot')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.bar_plot')" name="tab_individuals_quality_bar" :lazy="true">
                                        <el-collapse v-model="openHelpPanels.indQualBar" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.ind_qual_bar") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_ind_bar_plot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_cos2_bar_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_ind_cos2_bar'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_ind_bar_plot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_ind_bar_plot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_ind_bar_plot', getBaseFilename() + '_pca_ind_cos2_bar')"
                                        />
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>

                            <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.ind_contributions')" name="tab_individuals_contributions" :lazy="true">
                                <el-tabs v-model="activeIndContribTab" tab-position="top">
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.correlation_plot')" name="tab_individuals_contributions_correlation">
                                        <el-collapse v-model="openHelpPanels.indContribCorr" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.ind_contrib_corr") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_ind_contrib_corrplot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_contrib_matrix_title')"
                                            :filename="getBaseFilename() + '_pca_ind_contrib_corrplot'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_ind_contrib_corrplot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_ind_contrib_corrplot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_ind_contrib_corrplot', getBaseFilename() + '_pca_ind_contrib_corrplot')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.bar_plot')" name="tab_individuals_contributions_bar" :lazy="true">
                                        <el-collapse v-model="openHelpPanels.indContribBar" class="pca-help-collapse">
                                            <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.how_to_read_plot')" name="help">
                                                <div class="tab_intro_text">
                                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.help.ind_contrib_bar") }}
                                                </div>
                                            </el-collapse-item>
                                        </el-collapse>
                                        <plot-viewer
                                            :src="plot_data.plot_ind_contrib_bar_plot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_contrib_bar_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_ind_contrib_bar'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_ind_contrib_bar_plot_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_ind_contrib_bar_plot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_ind_contrib_bar_plot', getBaseFilename() + '_pca_ind_contrib_bar')"
                                        />
                                    </el-tab-pane>
                                    <el-tab-pane :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.contribution_map')" name="tab_individuals_contributions_map" :lazy="true">
                                        <div
                                            v-if="stage.effectiveView === 'split' && interactiveScatterData"
                                            key="pca-split-ind-contrib"
                                            class="dwb-split-grid"
                                        >
                                            <div key="pca-split-int-wrap-ind-contrib" class="dwb-split-pane">
                                                <interactive-scatter
                                                    v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_contributions' && activeIndContribTab === 'tab_individuals_contributions_map'"
                                                    :key="'pca-split-int-ind-contrib'"
                                                    :interactive-data="interactiveScatterData"
                                                    :file-id="selectedFileId"
                                                    :file-name="getBaseFilename()"
                                                    :height="isMobile ? '360px' : '480px'"
                                                    default-color-by="contrib"
                                                    :loading="loadingPlot"
                                                />
                                            </div>
                                            <div key="pca-split-pub-wrap-ind-contrib" class="dwb-split-pane">
                                                <plot-viewer
                                                    :key="'pca-split-pub-ind-contrib'"
                                                    :src="plot_data.plot_ind_contrib_correlation_url"
                                                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_contrib_map_title')"
                                                    :caption="axesCaption"
                                                    :filename="getBaseFilename() + '_pca_ind_contrib_map'"
                                                    :loading="loadingPlot"
                                                    :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                                    :error-message="plotError"
                                                    :show-svg-download="Boolean(plot_data.plot_ind_contrib_correlation_has_svg)"
                                                    :resolve-svg="makeSvgResolver('plot_ind_contrib_correlation')"
                                                    :cached="isPlotCached"
                                                    :cached-at="plotCachedAt"
                                                    @rerender="handleForceRerender"
                                                    @cancel="cancelActiveRequest(false)"
                                                    @download-svg="downloadSvgKey('plot_ind_contrib_correlation', getBaseFilename() + '_pca_ind_contrib_map')"
                                                />
                                            </div>
                                        </div>
                                        <div
                                            v-else-if="stage.effectiveView === 'interactive' && interactiveScatterData"
                                            key="pca-int-wrap-ind-contrib"
                                        >
                                            <interactive-scatter
                                                v-if="activePCATabName === 'tab_individuals' && activeIndSubTab === 'tab_individuals_contributions' && activeIndContribTab === 'tab_individuals_contributions_map'"
                                                :key="'pca-int-ind-contrib'"
                                                :interactive-data="interactiveScatterData"
                                                :file-id="selectedFileId"
                                                :file-name="getBaseFilename()"
                                                :height="isMobile ? '380px' : '540px'"
                                                default-color-by="contrib"
                                                :loading="loadingPlot"
                                            />
                                        </div>
                                        <plot-viewer
                                            v-else
                                            :key="'pca-pub-ind-contrib'"
                                            :src="plot_data.plot_ind_contrib_correlation_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.ind_contrib_map_title')"
                                            :caption="axesCaption"
                                            :filename="getBaseFilename() + '_pca_ind_contrib_map'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.rendering_plots')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.plot_ind_contrib_correlation_has_svg)"
                                            :resolve-svg="makeSvgResolver('plot_ind_contrib_correlation')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('plot_ind_contrib_correlation', getBaseFilename() + '_pca_ind_contrib_map')"
                                        />
                                    </el-tab-pane>
                                </el-tabs>
                            </el-tab-pane>
                        </el-tabs>
                    </el-tab-pane>

                    <!-- PCA Output Summary Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.pca_output')"
                        name="tab_pca_details"
                        :lazy="true"
                        :disabled="activePCATabName !== 'tab_pca_details' && details.pca === false"
                    >
                        <div v-if="loadingPlot && details.pca !== false" class="text-pane-loading-bar" role="status">
                            <span><i class="el-icon-loading"></i> {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.summary_recomputing") }}</span>
                            <el-button size="mini" type="danger" plain round icon="el-icon-close" @click="cancelActiveRequest(false)">{{ $t("globals.buttons.cancel") }}</el-button>
                        </div>
                        <div v-if="details.pca !== false" class="code-output">
                            <div class="highlight_code">{{ details.pca }}</div>
                        </div>
                        <plot-viewer
                            v-else
                            :src="''"
                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.summary.title')"
                            :loading="loadingPlot"
                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.summary.loading')"
                            :error-message="plotError"
                            :cached="isPlotCached"
                            :cached-at="plotCachedAt"
                            empty-icon="el-icon-document"
                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.summary.empty_title')"
                            :show-empty-action="true"
                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.buttons.plot_image')"
                            @generate="redrawImage"
                            @rerender="handleForceRerender"
                            @cancel="cancelActiveRequest(false)"
                        />
                    </el-tab-pane>

                    <!-- Batch & Variance (PVCA) Tab -->
                    <el-tab-pane
                        :label="$t('views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.tabs.batch_variance')"
                        name="tab_batch_audit"
                        :lazy="true"
                    >
                        <batch-variance-audit-panel
                            v-if="activePCATabName === 'tab_batch_audit' && Number(selectedFileId) > 0"
                            key="pca-batch-variance-panel"
                            :file-id="Number(selectedFileId)"
                            :file-name="getBaseFilename()"
                            :columns="availableColumns"
                            :selected-pre-process="selectedPreProcess"
                        />
                        <div v-else key="pca-batch-variance-empty" class="dwb-empty-note">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.details.batch_empty_note") }}
                        </div>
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
import { fetchEditingPcaAnalysisPlot, downloadSavedObject } from "@/api/plots";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import PreprocessControls from "../../PreprocessControls";
import DiscoverySmartGuide from "../../DiscoverySmartGuide";
import DiscoveryWorkbenchShell from "../../DiscoveryWorkbenchShell.vue";
import { toggleColumnItem, mergeUniqueColumns, removeColumnsByKeys } from "../../discoverySuggestions";
import {
    createBlobRegistry,
    decodeBase64Utf8,
    downloadPlotSvgAsset,
    isValidPlotPayload,
    makePlotSvgResolver,
    resolvePlotMediaSlot,
} from "@/utils/plotMedia";
import { withPlotCache, getCachedPlotResponse, buildPlotCacheKey, deleteCachedPlotResponse } from "@/utils/plotCache";
import { readSessionState, writeSessionState, removeSessionState, replaceRouteQuery, sanitizeScalarObject } from "@/utils/viewState";
import { hasImputationMethod, resolvePreProcessSelection } from "@/utils/preprocessing";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";
import { dismissAllTooltips } from "@/utils/tooltipGuard";

const PLOT_CACHE_ENDPOINT = "/plots/editing/pcaAnalysis/render-plot";
const EDITING_ROUTE_PATH = "/apps/unsupervised-learning/start-exploration";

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
const PARENT_TAB_KEY = "pcaAnalysisTab";
const TAB_STATE_KEY = "pca";
const DEFAULT_PCA_TAB = "tab_eigenvalues";
var ALLOWED_PCA_TABS = ["bartlett", "tab_eigenvalues", "tab_variables", "tab_individuals", "tab_pca_details", "tab_batch_audit"];

function normalizeStageView(mode) {
    if (mode === "svg" || mode === "publication") {
        return "publication";
    }
    if (mode === "split") {
        return "split";
    }
    return "interactive";
}

function unwrapScalar(val) {
    return Array.isArray(val) && val.length > 0 ? val[0] : val;
}

function toFiniteNumber(val) {
    var raw = unwrapScalar(val);
    if (raw === null || typeof raw === "undefined" || raw === "" || typeof raw === "boolean") {
        return null;
    }
    var n = Number(raw);
    return isFinite(n) ? n : null;
}

function normalizeEigenvalueList(rawList) {
    if (!Array.isArray(rawList) || rawList.length === 0) {
        return Object.freeze([]);
    }
    var out = [];
    for (var i = 0; i < rawList.length; i++) {
        var row = rawList[i];
        if (!row || typeof row !== "object") {
            continue;
        }
        var ev = toFiniteNumber(row.eigenvalue);
        var vp = toFiniteNumber(row.variance_pct);
        var cp = toFiniteNumber(row.cumulative_pct);
        if (ev === null && vp === null) {
            continue;
        }
        out.push(
            Object.freeze({
                component: String(unwrapScalar(row.component) || ("PC" + (i + 1))),
                eigenvalue: ev,
                variance_pct: vp,
                cumulative_pct: cp
            })
        );
    }
    return Object.freeze(out);
}

function parseEigenvaluesFromText(text) {
    if (typeof text !== "string" || !text.trim()) {
        return [];
    }
    var lines = text.split(/\r?\n/);
    var out = [];
    var rx = /^\s*(?:Dim\.?|Comp\.?|PC)\s*(\d+)\s+([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s+([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)(?:\s+([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?))?/i;
    for (var i = 0; i < lines.length; i++) {
        var m = lines[i].match(rx);
        if (m) {
            var ev = Number(m[2]);
            var vp = Number(m[3]);
            var cp = typeof m[4] !== "undefined" ? Number(m[4]) : null;
            if (isFinite(ev) || isFinite(vp)) {
                out.push({
                    component: "PC" + m[1],
                    eigenvalue: isFinite(ev) ? ev : null,
                    variance_pct: isFinite(vp) ? vp : null,
                    cumulative_pct: cp !== null && isFinite(cp) ? cp : null
                });
            }
        }
    }
    return out;
}

function parseKmoOverall(kmoText) {
    if (typeof kmoText !== "string" || !kmoText.trim()) {
        return null;
    }
    var direct = kmoText.match(/(?:Overall\s+MSA|Overall\s+KMO|overall\s+sampling\s+adequacy)\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (direct) {
        var dVal = Number(direct[1]);
        if (isFinite(dVal) && dVal >= 0 && dVal <= 1) {
            return dVal;
        }
    }
    var rSlot = kmoText.match(/\$(?:MSA|overall|KMO)\s*\r?\n\s*\[\d+\]\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (rSlot) {
        var rVal = Number(rSlot[1]);
        if (isFinite(rVal) && rVal >= 0 && rVal <= 1) {
            return rVal;
        }
    }
    return null;
}

function parseAxisPct(label) {
    if (typeof label !== "string") {
        return null;
    }
    var m = label.match(/\(([0-9]+(?:\.[0-9]+)?)%\)/);
    if (!m) {
        return null;
    }
    var n = Number(m[1]);
    return isFinite(n) ? n : null;
}

function resolveSummaryRows(summary) {
    var src = Array.isArray(summary) ? (summary.length > 0 ? summary[0] : null) : summary;
    if (!src || typeof src !== "object") {
        return null;
    }
    var candidates = [src.total_rows, src.rows, src.n_rows, src.observations];
    for (var i = 0; i < candidates.length; i++) {
        var n = toFiniteNumber(candidates[i]);
        if (n !== null && n >= 0) {
            return Math.round(n);
        }
    }
    return null;
}
const ALLOWED_EIG_SUB_TABS = ["tab_eigenvalues_scree_plot", "tab_eigenvalues_table"];
const ALLOWED_VAR_SUB_TABS = ["tab_variables_correlation_circle", "tab_variables_quality", "tab_variables_contributions"];
const ALLOWED_VAR_CIRCLE_TABS = ["tab_variables_correlation_circle_correlation_plot", "tab_variables_correlation_circle_correlation_plot_clustered"];
const ALLOWED_VAR_QUALITY_TABS = ["tab_variables_quality_correlation", "tab_variables_quality_bar"];
const ALLOWED_VAR_CONTRIB_TABS = [
    "tab_variables_contributions_correlation",
    "tab_variables_contributions_bar",
    "tab_variables_contributions_correlation_circle",
    "tab_variables_contributions_dimension",
];
const ALLOWED_IND_SUB_TABS = ["tab_individuals_factor_map", "tab_individuals_quality", "tab_individuals_contributions"];
const ALLOWED_IND_CIRCLE_TABS = [
    "tab_individuals_factor_map_original",
    "tab_individuals_factor_map_grouped",
    "tab_individuals_factor_map_biplot",
];
const ALLOWED_IND_QUALITY_TABS = ["tab_individuals_quality_correlation", "tab_individuals_quality_bar"];
const ALLOWED_IND_CONTRIB_TABS = [
    "tab_individuals_contributions_correlation",
    "tab_individuals_contributions_bar",
    "tab_individuals_contributions_map",
];

function pickAllowed(val, allowed, fallback) {
    return typeof val === "string" && allowed.indexOf(val) !== -1 ? val : fallback;
}

function isValidPcaTab(val) {
    return typeof val === "string" && ALLOWED_PCA_TABS.indexOf(val) !== -1;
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
const SCALAR_PLOT_KEYS = [
    "plot_scree",
    "plot_var_cos2_correlation",
    "plot_var_cos2_correlation_cluster",
    "plot_var_cos2_corrplot",
    "plot_var_bar_plot",
    "plot_var_contrib_correlation",
    "plot_var_contrib_corrplot",
    "plot_var_contrib_bar_plot",
    "plot_ind_cos2_correlation",
    "plot_ind_cos2_corrplot",
    "plot_ind_bar_plot",
    "plot_ind_contrib_correlation",
    "plot_ind_contrib_corrplot",
    "plot_ind_contrib_bar_plot",
];
var PCA_PANEL_SCALAR_KEYS = {
    scree: ["plot_scree"],
    var_cos2: [
        "plot_var_cos2_correlation",
        "plot_var_cos2_correlation_cluster",
        "plot_var_cos2_corrplot",
        "plot_var_bar_plot",
    ],
    var_contrib: [
        "plot_var_contrib_correlation",
        "plot_var_contrib_corrplot",
        "plot_var_contrib_bar_plot",
    ],
    ind_cos2: [
        "plot_ind_cos2_correlation",
        "plot_ind_cos2_corrplot",
        "plot_ind_bar_plot",
    ],
    ind_contrib: [
        "plot_ind_contrib_correlation",
        "plot_ind_contrib_corrplot",
        "plot_ind_contrib_bar_plot",
    ],
};
var PCA_ALL_PUBLICATION_PANELS = ["scree", "var_cos2", "var_contrib", "ind_cos2", "ind_contrib"];
const DETAIL_KEYS = ["pca", "bartlett", "kmo", "eig", "desc_dim_1", "desc_dim_2"];
const PC_AXIS_OPTIONS = ["PC1", "PC2", "PC3", "PC4", "PC5", "PC6", "PC7", "PC8", "PC9", "PC10"];

function parsePcIndex(label, fallback) {
    if (typeof label === "number" && isFinite(label) && label >= 1) {
        return Math.min(10, Math.max(1, Math.round(label)));
    }
    var match = String(label || "").match(/(\d+)/);
    if (match) {
        var n = parseInt(match[1], 10);
        if (isFinite(n) && n >= 1 && n <= 10) {
            return n;
        }
    }
    return fallback;
}

function createDefaultSettings() {
    return {
        analysis_method: "PCA",
        selectedColumns: [],
        cutOffColumnSize: 50000,

        cutOffUnique: true,
        cutOffUniqueSize: 5,
        remove_less_10p: false,

        excludedColumns: [],
        pcaComponentsDisplayX: "PC1",
        pcaComponentsDisplayY: "PC2",

        preProcessDataset: [],
        removeNA: true,
        kmo_bartlett_limit: 1000,

        groupingVariables: [],
        displayLoadings: true,
        fontSize: 12,
        pointSize: 2,
        labelSize: 4,
        ellipseAlpha: 0.05,
        addEllipses: true,
        theme: "theme_bw",
        colorPalette: "Dark2",
        aspect_ratio: 1,
        plot_size: 12,
        anyNAValues: false,
        categoricalVariables: false,
    };
}

function createEmptyPlotData() {
    var out = {
        plot_ind_cos2_correlation_grouped: Object.freeze([]),
        plot_ind_cos2_correlation_grouped_biplot: Object.freeze([]),
        saveObjectHash: false,
        saveDatasetHash: false,
    };
    for (var i = 0; i < SCALAR_PLOT_KEYS.length; i++) {
        out[SCALAR_PLOT_KEYS[i] + "_url"] = "";
        out[SCALAR_PLOT_KEYS[i] + "_has_svg"] = false;
    }
    return Object.freeze(out);
}

function createEmptyDetails() {
    return Object.freeze({
        pca: false,
        bartlett: false,
        kmo: false,
        eig: false,
        desc_dim_1: false,
        desc_dim_2: false,
        eigenvalues: Object.freeze([])
    });
}

function createClosedHelpPanels() {
    return {
        scree: [],
        eig: [],
        varCircle: [],
        varCluster: [],
        varQualCorr: [],
        varQualBar: [],
        varContribCorr: [],
        varContribBar: [],
        indQualCorr: [],
        indQualBar: [],
        indContribCorr: [],
        indContribBar: [],
    };
}

export default {
    name: "pcaAnalysisTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer,
        ColumnSelect,
        PreprocessControls,
        DiscoverySmartGuide,
        DiscoveryWorkbenchShell,
        BatchVarianceAuditPanel: function() {
            return import("../../BatchVarianceAuditPanel.vue");
        },
        InteractiveScatter: () => import("@/components/InteractiveScatter"),
    },
    directives: {
        waves,
    },
    data() {
        return {
            activeSections: ["columnSelection"],
            tabEnabled: false,
            loadingPlot: false,
            isPlotCached: false,
            plotCachedAt: 0,
            scatterViewMode: "interactive",
            interactiveData: null,
            availablePanels: [],
            hasBaseAnalysis: false,
            plotError: "",

            activePCATabName: "tab_eigenvalues",
            activeEigSubTab: "tab_eigenvalues_scree_plot",
            activeVarSubTab: "tab_variables_correlation_circle",
            activeVarCircleTab: "tab_variables_correlation_circle_correlation_plot",
            activeVarQualityTab: "tab_variables_quality_correlation",
            activeVarContribTab: "tab_variables_contributions_correlation",
            activeIndSubTab: "tab_individuals_factor_map",
            activeIndCircleTab: "tab_individuals_factor_map_original",
            activeIndGroupedTab: "tab_ind_grp_0",
            activeIndBiplotTab: "tab_ind_biplot_0",
            activeIndQualityTab: "tab_individuals_quality_correlation",
            activeIndContribTab: "tab_individuals_contributions_correlation",

            openHelpPanels: createClosedHelpPanels(),

            plot_data: createEmptyPlotData(),
            details: createEmptyDetails(),

            selectedOptions: {
                analysis_method: [
                    { id: "PCA", name: "PCA" },
                    { id: "MCA", name: "MCA" },
                ],
                pca_components: PC_AXIS_OPTIONS,
                theme: plotThemes,
                colorPalette: plotColorPalettes,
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
        workbenchStageView: {
            get: function() {
                return normalizeStageView(this.scatterViewMode);
            },
            set: function(value) {
                this.scatterViewMode = normalizeStageView(value);
            }
        },
        workbenchTitle: function() {
            if (this.activePCATabName === "tab_batch_audit") {
                return this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.workbench.title_batch_audit");
            }
            var method = this.settingsForm && this.settingsForm.analysis_method ? this.settingsForm.analysis_method : "PCA";
            return this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.workbench.title_analysis", { method: method });
        },
        workbenchKpiCards: function() {
            var summary = this.selectedFileDetails ? this.selectedFileDetails.summary : null;
            var totalCols = Array.isArray(this.availableColumns) ? this.availableColumns.length : 0;
            var excludedCount = Array.isArray(this.settingsForm.excludedColumns) ? this.settingsForm.excludedColumns.length : 0;
            var groupCount = Array.isArray(this.settingsForm.groupingVariables) ? this.settingsForm.groupingVariables.length : 0;
            var selectedCount = Array.isArray(this.settingsForm.selectedColumns) ? this.settingsForm.selectedColumns.length : 0;
            var featureCount = selectedCount > 0 ? selectedCount : Math.max(0, totalCols - excludedCount - groupCount);
            var sampleCount = this.interactiveScatterData && Array.isArray(this.interactiveScatterData.x)
                ? this.interactiveScatterData.x.length
                : resolveSummaryRows(summary);
            var dimValue = (sampleCount !== null ? String(sampleCount) : "—") + " × " + (totalCols > 0 ? String(featureCount) : "—");
            var ppCount = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.length : 0;
            var dimSub = this.interactiveScatterData
                ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.complete_rows_analyzed")
                : (ppCount > 0
                    ? this.$tc("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.preprocess_steps", ppCount, { count: ppCount })
                    : this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.dataset_dimensions"));

            var eigRows = this.details && Array.isArray(this.details.eigenvalues) && this.details.eigenvalues.length > 0
                ? this.details.eigenvalues
                : parseEigenvaluesFromText(this.details ? this.details.eig : "");
            var pc12Value = "—";
            var pc12Sub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.render_to_compute");
            if (eigRows.length >= 2 && eigRows[0].variance_pct !== null && eigRows[1].variance_pct !== null) {
                var v1 = eigRows[0].variance_pct;
                var v2 = eigRows[1].variance_pct;
                pc12Value = (v1 + v2).toFixed(1) + "%";
                pc12Sub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.pc12_sub", { pc1: v1.toFixed(1), pc2: v2.toFixed(1) });
            } else if (eigRows.length === 1 && eigRows[0].variance_pct !== null) {
                pc12Value = eigRows[0].variance_pct.toFixed(1) + "%";
                pc12Sub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.pc1_explained");
            } else if (this.interactiveScatterData) {
                var px = parseAxisPct(this.interactiveScatterData.xLabel);
                var py = parseAxisPct(this.interactiveScatterData.yLabel);
                if (px !== null && py !== null) {
                    pc12Value = (px + py).toFixed(1) + "%";
                    pc12Sub = this.interactiveScatterData.xLabel + " · " + this.interactiveScatterData.yLabel;
                }
            }

            var kmoVal = parseKmoOverall(this.details ? this.details.kmo : "");
            var kaiserLabel = this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.kaiser_label");
            var kaiserValue = "—";
            var kaiserSub = this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.awaiting_eigenvalues");
            if (eigRows.length > 0) {
                var kaiserCount = 0;
                var validEvCount = 0;
                for (var i = 0; i < eigRows.length; i++) {
                    if (eigRows[i].eigenvalue !== null) {
                        validEvCount += 1;
                        if (eigRows[i].eigenvalue > 1) {
                            kaiserCount += 1;
                        }
                    }
                }
                if (validEvCount > 0) {
                    var lastRow = eigRows[eigRows.length - 1];
                    var truncatedAboveOne = this.details &&
                        Array.isArray(this.details.eigenvalues) &&
                        this.details.eigenvalues.length === 15 &&
                        lastRow &&
                        lastRow.eigenvalue !== null &&
                        lastRow.eigenvalue > 1;
                    kaiserValue = String(kaiserCount) + (truncatedAboveOne ? "+" : "");
                    kaiserSub = kmoVal !== null
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.kmo_overall_sub", { value: kmoVal.toFixed(3) })
                        : this.$tc("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.across_top_pcs", validEvCount, { count: validEvCount });
                }
            } else if (kmoVal !== null) {
                kaiserLabel = this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.kmo_overall_label");
                kaiserValue = kmoVal.toFixed(3);
                kaiserSub = kmoVal >= 0.8
                    ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.kmo_meritorious")
                    : (kmoVal >= 0.6
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.kmo_acceptable")
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.kmo_low"));
            }

            var method = this.settingsForm && this.settingsForm.analysis_method ? this.settingsForm.analysis_method : "PCA";
            var axisX = this.settingsForm && this.settingsForm.pcaComponentsDisplayX ? this.settingsForm.pcaComponentsDisplayX : "PC1";
            var axisY = this.settingsForm && this.settingsForm.pcaComponentsDisplayY ? this.settingsForm.pcaComponentsDisplayY : "PC2";
            var mode = this.hasInteractiveScatter ? this.workbenchStageView : "publication";
            var modeLabel = mode === "split"
                ? this.$t("globals.common.split")
                : (mode === "interactive" ? this.$t("globals.common.interactive") : this.$t("globals.common.publication"));

            return [
                { label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.samples_features_label"), value: dimValue, sub: dimSub, tone: "blue" },
                { label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.pc12_variance_label"), value: pc12Value, sub: pc12Sub, tone: "emerald" },
                { label: kaiserLabel, value: kaiserValue, sub: kaiserSub, tone: "amber" },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.method_view_label"),
                    value: method + " · " + axisX + "/" + axisY,
                    sub: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.kpi.view_sub", { mode: modeLabel }),
                    tone: "slate"
                }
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
        hasBartlettDetails() {
            return Boolean(this.details && (this.details.bartlett !== false || this.details.kmo !== false));
        },
        hasInteractiveScatter() {
            return isValidScatterPayload(this.interactiveData);
        },
        interactiveScatterData() {
            return this.hasInteractiveScatter ? this.interactiveData : null;
        },
        axesCaption() {
            return this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.viewer.axes_caption", {
                x: this.settingsForm.pcaComponentsDisplayX,
                y: this.settingsForm.pcaComponentsDisplayY
            });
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
        this.revokeAllPanelRegistries();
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
        onGuideApplyPreset(preset) {
            if (preset && Array.isArray(preset.items)) {
                var filtered = removeColumnsByKeys(preset.items.slice(), this.settingsForm.groupingVariables);
                this.settingsForm.selectedColumns = removeColumnsByKeys(filtered, this.settingsForm.excludedColumns);
                var count = this.settingsForm.selectedColumns.length;
                this.$message.success(this.$tc("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.preset_selected", count, { count: count }));
            }
        },
        onGuideExcludeColumns(cols) {
            var toDrop = removeColumnsByKeys(cols, this.settingsForm.groupingVariables);
            this.settingsForm.excludedColumns = mergeUniqueColumns(this.settingsForm.excludedColumns, toDrop);
            this.settingsForm.selectedColumns = removeColumnsByKeys(this.settingsForm.selectedColumns, toDrop);
            this.$message.success(this.$tc("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.columns_excluded", toDrop.length, { count: toDrop.length }));
        },
        onGuideApplyPreProcess(methods) {
            this.selectedPreProcess = Array.isArray(methods) ? methods.slice() : [];
            this.$message.success(this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.preprocess_applied", { methods: this.selectedPreProcess.join(", ") }));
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
            this.$message.success(this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.starter_applied", { summary: s.summary }));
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
            return {
                activePCATabName: pickAllowed(this.activePCATabName, ALLOWED_PCA_TABS, DEFAULT_PCA_TAB),
                activeEigSubTab: pickAllowed(this.activeEigSubTab, ALLOWED_EIG_SUB_TABS, "tab_eigenvalues_scree_plot"),
                activeVarSubTab: pickAllowed(this.activeVarSubTab, ALLOWED_VAR_SUB_TABS, "tab_variables_correlation_circle"),
                activeVarCircleTab: pickAllowed(this.activeVarCircleTab, ALLOWED_VAR_CIRCLE_TABS, "tab_variables_correlation_circle_correlation_plot"),
                activeVarQualityTab: pickAllowed(this.activeVarQualityTab, ALLOWED_VAR_QUALITY_TABS, "tab_variables_quality_correlation"),
                activeVarContribTab: pickAllowed(this.activeVarContribTab, ALLOWED_VAR_CONTRIB_TABS, "tab_variables_contributions_correlation"),
                activeIndSubTab: pickAllowed(this.activeIndSubTab, ALLOWED_IND_SUB_TABS, "tab_individuals_factor_map"),
                activeIndCircleTab: pickAllowed(this.activeIndCircleTab, ALLOWED_IND_CIRCLE_TABS, "tab_individuals_factor_map_original"),
                activeIndGroupedTab:
                    typeof this.activeIndGroupedTab === "string" && /^tab_ind_grp_\d+$/.test(this.activeIndGroupedTab)
                        ? this.activeIndGroupedTab
                        : "tab_ind_grp_0",
                activeIndBiplotTab:
                    typeof this.activeIndBiplotTab === "string" && /^tab_ind_biplot_\d+$/.test(this.activeIndBiplotTab)
                        ? this.activeIndBiplotTab
                        : "tab_ind_biplot_0",
                activeIndQualityTab: pickAllowed(this.activeIndQualityTab, ALLOWED_IND_QUALITY_TABS, "tab_individuals_quality_correlation"),
                activeIndContribTab: pickAllowed(this.activeIndContribTab, ALLOWED_IND_CONTRIB_TABS, "tab_individuals_contributions_correlation"),
                scatterViewMode: normalizeStageView(this.scatterViewMode),
                settings: sanitizeScalarObject(this.settingsForm, 80),
                selectedColumnKeys: extractColumnKeys(this.settingsForm.selectedColumns, 80),
                excludedColumnKeys: extractColumnKeys(this.settingsForm.excludedColumns, 80),
                groupingVariableKeys: extractColumnKeys(this.settingsForm.groupingVariables, 80),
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
        saveSubTabChange() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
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
            var safeSub = isValidPcaTab(this.activePCATabName) ? this.activePCATabName : DEFAULT_PCA_TAB;
            replaceRouteQuery(this.$router, this.$route, { sub: safeSub }, { sub: DEFAULT_PCA_TAB });
        },
        applyUrlSubTabIfPresent() {
            if (!this.isOnEditingRoute() || !this.isParentTabActive()) {
                return false;
            }
            var rawSub = this.$route && this.$route.query ? this.$route.query.sub : null;
            if (isValidPcaTab(rawSub)) {
                if (this.activePCATabName !== rawSub) {
                    this._suppressSave = true;
                    this.activePCATabName = rawSub;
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
                    if (k === "selectedColumns" || k === "excludedColumns" || k === "groupingVariables" || k === "preProcessDataset") {
                        continue;
                    }
                    var sv = saved.settings[k];
                    if (typeof sv !== "undefined" && sv !== null && typeof sv === typeof defaults[k]) {
                        if (typeof sv === "number" && !isFinite(sv)) {
                            continue;
                        }
                        nextSettings[k] = sv;
                    }
                }
            }
            if (saved && typeof saved === "object") {
                if (Array.isArray(saved.selectedColumnKeys)) {
                    nextSettings.selectedColumns = resolveColumnsByKeys(saved.selectedColumnKeys, this.availableColumns);
                }
                if (Array.isArray(saved.excludedColumnKeys)) {
                    nextSettings.excludedColumns = resolveColumnsByKeys(saved.excludedColumnKeys, this.availableColumns);
                }
                if (Array.isArray(saved.groupingVariableKeys)) {
                    nextSettings.groupingVariables = resolveColumnsByKeys(saved.groupingVariableKeys, this.availableColumns);
                }
            }

            var urlSub = this.isOnEditingRoute() && this.$route && this.$route.query ? this.$route.query.sub : null;
            var nextPcaTab = DEFAULT_PCA_TAB;
            if (isValidPcaTab(urlSub)) {
                nextPcaTab = urlSub;
            } else if (saved && typeof saved === "object" && isValidPcaTab(saved.activePCATabName)) {
                nextPcaTab = saved.activePCATabName;
            }

            this._suppressSave = true;
            this.settingsForm = nextSettings;
            this.activePCATabName = nextPcaTab;
            if (saved && typeof saved === "object") {
                this.activeEigSubTab = pickAllowed(saved.activeEigSubTab, ALLOWED_EIG_SUB_TABS, "tab_eigenvalues_scree_plot");
                this.activeVarSubTab = pickAllowed(saved.activeVarSubTab, ALLOWED_VAR_SUB_TABS, "tab_variables_correlation_circle");
                this.activeVarCircleTab = pickAllowed(
                    saved.activeVarCircleTab,
                    ALLOWED_VAR_CIRCLE_TABS,
                    "tab_variables_correlation_circle_correlation_plot"
                );
                this.activeVarQualityTab = pickAllowed(saved.activeVarQualityTab, ALLOWED_VAR_QUALITY_TABS, "tab_variables_quality_correlation");
                this.activeVarContribTab = pickAllowed(
                    saved.activeVarContribTab,
                    ALLOWED_VAR_CONTRIB_TABS,
                    "tab_variables_contributions_correlation"
                );
                this.activeIndSubTab = pickAllowed(saved.activeIndSubTab, ALLOWED_IND_SUB_TABS, "tab_individuals_factor_map");
                this.activeIndCircleTab = pickAllowed(saved.activeIndCircleTab, ALLOWED_IND_CIRCLE_TABS, "tab_individuals_factor_map_original");
                this.activeIndGroupedTab =
                    typeof saved.activeIndGroupedTab === "string" && /^tab_ind_grp_\d+$/.test(saved.activeIndGroupedTab)
                        ? saved.activeIndGroupedTab
                        : "tab_ind_grp_0";
                this.activeIndBiplotTab =
                    typeof saved.activeIndBiplotTab === "string" && /^tab_ind_biplot_\d+$/.test(saved.activeIndBiplotTab)
                        ? saved.activeIndBiplotTab
                        : "tab_ind_biplot_0";
                this.activeIndQualityTab = pickAllowed(saved.activeIndQualityTab, ALLOWED_IND_QUALITY_TABS, "tab_individuals_quality_correlation");
                this.activeIndContribTab = pickAllowed(
                    saved.activeIndContribTab,
                    ALLOWED_IND_CONTRIB_TABS,
                    "tab_individuals_contributions_correlation"
                );
                this.scatterViewMode = typeof saved.scatterViewMode === "string"
                    ? normalizeStageView(saved.scatterViewMode)
                    : "interactive";
            } else {
                this.scatterViewMode = "interactive";
            }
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
        downloadTable() {
            const exportData = this.availableColumns;
            if (!exportData.length) {
                return;
            }
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    var tHeader = [
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.export_headers.feature"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.export_headers.remapped"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.export_headers.unique_values"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.export_headers.numeric"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.export_headers.zero_variance"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.export_headers.unique_10p"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.export_headers.na_percentage")
                    ];
                    var filterVal = ["original", "remapped", "unique_count", "valid_numeric", "valid_zv", "valid_10p", "na_percentage"];
                    excel.export_json_to_excel(tHeader, this.formatJson(filterVal, exportData), this.getBaseFilename() + "_column_info");
                })
                .catch((err) => {
                    console.error("Failed to export column table:", err);
                    this.$message.error(this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.export_table_failed"));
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
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.request_canceled"),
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
        getCacheUserId() {
            return this.$store && this.$store.getters && typeof this.$store.getters.user_id !== "undefined"
                ? this.$store.getters.user_id
                : "";
        },
        isPanelAvailable(panelName) {
            return Boolean(panelName && Array.isArray(this.availablePanels) && this.availablePanels.indexOf(panelName) !== -1);
        },
        resolveTargetPanel() {
            if (
                this.activePCATabName === "bartlett" ||
                this.activePCATabName === "tab_pca_details" ||
                this.activePCATabName === "tab_batch_audit"
            ) {
                return "interactive";
            }
            if (this.activePCATabName === "tab_eigenvalues") {
                return this.activeEigSubTab === "tab_eigenvalues_table" ? "interactive" : "scree";
            }
            if (this.activePCATabName === "tab_variables") {
                return this.activeVarSubTab === "tab_variables_contributions" ? "var_contrib" : "var_cos2";
            }
            if (this.activePCATabName === "tab_individuals") {
                if (this.activeIndSubTab === "tab_individuals_contributions") {
                    if (
                        this.activeIndContribTab === "tab_individuals_contributions_map" &&
                        this.workbenchStageView === "interactive"
                    ) {
                        return "interactive";
                    }
                    return "ind_contrib";
                }
                if (
                    this.activeIndSubTab === "tab_individuals_factor_map" &&
                    this.workbenchStageView === "interactive"
                ) {
                    return "interactive";
                }
                return "ind_cos2";
            }
            return "interactive";
        },
        hasRenderedPlots() {
            if (this.hasBaseAnalysis || this.hasInteractiveScatter) {
                return true;
            }
            if (this.plot_data) {
                for (var i = 0; i < SCALAR_PLOT_KEYS.length; i++) {
                    if (this.plot_data[SCALAR_PLOT_KEYS[i] + "_url"]) {
                        return true;
                    }
                }
                if (
                    (Array.isArray(this.plot_data.plot_ind_cos2_correlation_grouped) && this.plot_data.plot_ind_cos2_correlation_grouped.length > 0) ||
                    (Array.isArray(this.plot_data.plot_ind_cos2_correlation_grouped_biplot) && this.plot_data.plot_ind_cos2_correlation_grouped_biplot.length > 0)
                ) {
                    return true;
                }
            }
            return Boolean(this.details && (this.details.pca !== false || this.details.bartlett !== false || this.details.kmo !== false || this.details.eig !== false));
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
            this.availablePanels = [];
            this.hasBaseAnalysis = false;
            this.plot_data = createEmptyPlotData();
            this.details = createEmptyDetails();
            this.interactiveData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
            this._activePlotKey = "";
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
        downloadRawData(downloadHash, filenameAddon) {
            if (!downloadHash) {
                return;
            }
            var addon = typeof filenameAddon === "string" ? filenameAddon : "";
            var downloadFilename = this.getBaseFilename() + addon;
            downloadSavedObject(downloadHash, downloadFilename).catch(function () {});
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
                    self.$message.error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.export_svg_failed"));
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
        isTabDisabled(plotKey) {
            if (!this.plot_data || !plotKey) {
                return true;
            }
            if (Array.isArray(this.plot_data[plotKey])) {
                return this.plot_data[plotKey].length === 0;
            }
            return !this.plot_data[plotKey + "_url"];
        },
        resolveGroupedArrayAsync(rawGroup, prefix, registry, cancelToken) {
            if (!rawGroup || typeof rawGroup !== "object") {
                return Promise.resolve({ list: Object.freeze([]), svgEntries: Object.create(null), hasMedia: false, stale404: false });
            }
            var keys = Array.isArray(rawGroup) ? rawGroup.map(function (_, idx) { return idx; }) : Object.keys(rawGroup);
            var tasks = [];
            for (var i = 0; i < keys.length; i++) {
                (function (k) {
                    var sub = rawGroup[k];
                    if (!sub || typeof sub !== "object") {
                        return;
                    }
                    var itemName = sub.name ? String(sub.name) : String(k);
                    var rawPng = typeof sub.png !== "undefined" ? sub.png : sub;
                    var rawSvg = typeof sub.svg !== "undefined" ? sub.svg : sub;
                    if (sub.lazy === true && !isValidPlotPayload(rawPng) && !isValidPlotPayload(rawSvg)) {
                        tasks.push(
                            Promise.resolve({
                                name: itemName,
                                url: "",
                                hasSvg: false,
                                svgStoreVal: "",
                                lazy: true,
                                stale404: false,
                            })
                        );
                        return;
                    }
                    tasks.push(
                        resolvePlotMediaSlot(rawPng, rawSvg, registry, { cancelToken: cancelToken }).then(function (slot) {
                            var svgStoreVal = slot.isRef ? slot.svgHash : slot.hasSvg && typeof rawSvg === "string" ? rawSvg : "";
                            return {
                                name: itemName,
                                url: slot.url || "",
                                hasSvg: Boolean(slot.hasSvg),
                                svgStoreVal: svgStoreVal,
                                lazy: false,
                                stale404: Boolean(slot.stale404),
                            };
                        })
                    );
                })(keys[i]);
            }
            return Promise.all(tasks).then(function (resolvedItems) {
                var list = [];
                var svgEntries = Object.create(null);
                var hasMedia = false;
                var anyStale404 = false;
                for (var j = 0; j < resolvedItems.length; j++) {
                    var it = resolvedItems[j];
                    if (it.stale404) {
                        anyStale404 = true;
                    }
                    if (!it.lazy && !it.url && !it.hasSvg) {
                        continue;
                    }
                    var svgKey = prefix + "_" + list.length;
                    if (it.hasSvg && it.svgStoreVal) {
                        svgEntries[svgKey] = it.svgStoreVal;
                    }
                    if (it.url) {
                        hasMedia = true;
                    }
                    list.push(
                        Object.freeze({
                            name: it.name,
                            pngUrl: it.url,
                            hasSvg: it.hasSvg,
                            svgKey: svgKey,
                            lazy: it.lazy,
                        })
                    );
                }
                return {
                    list: Object.freeze(list),
                    svgEntries: svgEntries,
                    hasMedia: hasMedia,
                    stale404: anyStale404,
                };
            });
        },
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            const pcX = parsePcIndex(this.settingsForm.pcaComponentsDisplayX, 1);
            const pcY = parsePcIndex(this.settingsForm.pcaComponentsDisplayY, 2);
            if (pcX === pcY) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.axes_must_differ"),
                        type: "warning",
                    });
                }
                return null;
            }

            const preProcessList = resolvePreProcessSelection(this.selectedPreProcess, { sort: true });
            const settingsForm = JSON.parse(JSON.stringify(this.settingsForm));
            settingsForm.preProcessDataset = preProcessList;
            settingsForm.pcaComponentsDisplayX = "PC" + pcX;
            settingsForm.pcaComponentsDisplayY = "PC" + pcY;
            settingsForm.axes = [pcX, pcY];
            settingsForm.pcX = pcX;
            settingsForm.pcY = pcY;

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

            settingsForm.groupingVariables = Array.isArray(this.settingsForm.groupingVariables)
                ? this.settingsForm.groupingVariables.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];
            if (settingsForm.groupingVariables.length > 0) {
                settingsForm.selectedColumns = settingsForm.selectedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
                settingsForm.excludedColumns = settingsForm.excludedColumns.filter((x) => settingsForm.groupingVariables.indexOf(x) === -1);
            }

            // Grouping variable NA check (grouping labels are not imputed)
            const hasGroupNA = settingsForm.groupingVariables.some(function (k) {
                return colByRemapped[k] && Number(colByRemapped[k].na_percentage) > 0;
            });
            if (hasGroupNA && settingsForm.removeNA === false) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.grouping_na_error"),
                        type: "error",
                    });
                }
                return null;
            }

            // Determine effective columns (including auto-selected columns when selectedColumns is empty)
            var effectiveCols = [];
            if (settingsForm.selectedColumns.length > 0) {
                effectiveCols = settingsForm.selectedColumns
                    .map(function (k) { return colByRemapped[k]; })
                    .filter(Boolean);
            } else {
                var cutoff = Math.max(2, Number(settingsForm.cutOffColumnSize) || 50000);
                var candidates = this.availableColumns.slice();
                if (settingsForm.cutOffUnique === true) {
                    var uniqMin = Number(settingsForm.cutOffUniqueSize) || 5;
                    candidates = candidates.filter(function (col) {
                        return Number(col.unique_count) >= uniqMin;
                    });
                }
                candidates = candidates
                    .sort(function (a, b) {
                        var ua = Number(a.unique_count) || 0;
                        var ub = Number(b.unique_count) || 0;
                        if (ub !== ua) {
                            return ub - ua;
                        }
                        return (Number(a.position) || 0) - (Number(b.position) || 0);
                    })
                    .slice(0, cutoff)
                    .sort(function (a, b) {
                        return (Number(a.position) || 0) - (Number(b.position) || 0);
                    })
                    .filter(function (col) {
                        return (
                            settingsForm.excludedColumns.indexOf(col.remapped) === -1 &&
                            settingsForm.groupingVariables.indexOf(col.remapped) === -1
                        );
                    });
                if (settingsForm.remove_less_10p === true) {
                    candidates = candidates.filter(function (col) {
                        return col.valid_10p !== 1;
                    });
                }
                effectiveCols = candidates;
            }

            const hasFeatureNA = effectiveCols.some(function (col) {
                return Number(col.na_percentage) > 0;
            });
            // Check .every() so a single binary column no longer falsely blocks PCA!
            const allCategorical =
                effectiveCols.length > 0 &&
                effectiveCols.every(function (col) {
                    return col.valid_numeric === 0 || Number(col.unique_count) <= 2;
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
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.feature_na_error"),
                        type: "error",
                    });
                }
                return null;
            }

            if (settingsForm.analysis_method === "PCA" && allCategorical === true) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.all_categorical_error"),
                        type: "error",
                    });
                }
                return null;
            }

            if (allCategorical === true && (settingsForm.cutOffUnique === true || settingsForm.remove_less_10p === true)) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.pcaAnalysisTab.messages.categorical_filter_error"),
                        type: "error",
                    });
                }
                return null;
            }

            return {
                selectedFileID: this.primaryFileId,
                settings: settingsForm,
            };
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
                    this.plotError = this.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
                    this.$message({
                        message: this.plotError,
                        type: "error",
                    });
                }
                return Promise.resolve(false);
            }

            var respData = responseData.message;
            var rawDetails = responseData.details && typeof responseData.details === "object" ? responseData.details : {};
            var epoch = ++this._renderEpoch;
            var nextRegistry = createBlobRegistry();
            var cancelToken = options.cancelToken || undefined;

            var scalarTasks = [];
            for (var sIdx = 0; sIdx < SCALAR_PLOT_KEYS.length; sIdx++) {
                (function (pKey) {
                    var rawPng = respData[pKey + "_png"];
                    var rawSvg = respData[pKey];
                    scalarTasks.push(
                        resolvePlotMediaSlot(rawPng, rawSvg, nextRegistry, { cancelToken: cancelToken }).then(function (slot) {
                            var svgStoreVal = slot.isRef ? slot.svgHash : slot.hasSvg && typeof rawSvg === "string" ? rawSvg : "";
                            return {
                                key: pKey,
                                url: slot.url || "",
                                hasSvg: Boolean(slot.hasSvg),
                                svgStoreVal: svgStoreVal,
                                stale404: Boolean(slot.stale404),
                            };
                        })
                    );
                })(SCALAR_PLOT_KEYS[sIdx]);
            }

            var groupedPromise = this.resolveGroupedArrayAsync(
                respData.plot_ind_cos2_correlation_grouped,
                "ind_grouped",
                nextRegistry,
                cancelToken
            );
            var biplotPromise = this.resolveGroupedArrayAsync(
                respData.plot_ind_cos2_correlation_grouped_biplot,
                "ind_biplot",
                nextRegistry,
                cancelToken
            );

            return Promise.all([Promise.all(scalarTasks), groupedPromise, biplotPromise]).then(function (resolved) {
                if (self._isDestroyed || epoch !== self._renderEpoch) {
                    nextRegistry.revokeAll();
                    return false;
                }

                var scalarResults = resolved[0];
                var groupedRes = resolved[1];
                var biplotRes = resolved[2];

                var anyStale404 = Boolean(groupedRes.stale404 || biplotRes.stale404);
                for (var i = 0; i < scalarResults.length; i++) {
                    if (scalarResults[i].stale404) {
                        anyStale404 = true;
                        break;
                    }
                }
                if (anyStale404 && cached && cacheKey) {
                    nextRegistry.revokeAll();
                    deleteCachedPlotResponse(cacheKey).catch(function () {});
                    if (!isSilentPeek && !options.retriedStale404) {
                        self.fetchRemoteAnalysis(true, { retriedStale404: true });
                    }
                    return false;
                }

                var nextSvgStore = Object.create(null);
                var nextPlots = {
                    plot_ind_cos2_correlation_grouped: groupedRes.list,
                    plot_ind_cos2_correlation_grouped_biplot: biplotRes.list,
                    saveObjectHash: isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                        ? respData.saveObjectHash
                        : false,
                    saveDatasetHash: isValidPlotPayload(respData.saveDatasetHash) && typeof respData.saveDatasetHash === "string"
                        ? respData.saveDatasetHash
                        : false,
                };
                var gKeys = Object.keys(groupedRes.svgEntries);
                for (var gIdx = 0; gIdx < gKeys.length; gIdx++) {
                    nextSvgStore[gKeys[gIdx]] = groupedRes.svgEntries[gKeys[gIdx]];
                }
                var bKeys = Object.keys(biplotRes.svgEntries);
                for (var bIdx = 0; bIdx < bKeys.length; bIdx++) {
                    nextSvgStore[bKeys[bIdx]] = biplotRes.svgEntries[bKeys[bIdx]];
                }

                var hasAnyPlot = Boolean(groupedRes.hasMedia || biplotRes.hasMedia);
                for (var rIdx = 0; rIdx < scalarResults.length; rIdx++) {
                    var item = scalarResults[rIdx];
                    if (item.hasSvg && item.svgStoreVal) {
                        nextSvgStore[item.key] = item.svgStoreVal;
                    }
                    if (item.url) {
                        hasAnyPlot = true;
                    }
                    nextPlots[item.key + "_url"] = item.url;
                    nextPlots[item.key + "_has_svg"] = item.hasSvg;
                }

                var nextDetails = {};
                for (var dIdx = 0; dIdx < DETAIL_KEYS.length; dIdx++) {
                    var dKey = DETAIL_KEYS[dIdx];
                    var rawVal = rawDetails[dKey];
                    if (typeof rawVal === "string" && rawVal.length > 0) {
                        try {
                            var decoded = decodeBase64Utf8(rawVal);
                            nextDetails[dKey] = decoded && decoded.trim().length > 0 ? decoded : false;
                        } catch (e) {
                            console.warn("Failed to decode PCA detail key:", dKey, e);
                            nextDetails[dKey] = false;
                        }
                    } else {
                        nextDetails[dKey] = false;
                    }
                }

                var structuredEig = normalizeEigenvalueList(rawDetails.eigenvalues);
                nextDetails.eigenvalues = structuredEig.length > 0
                    ? structuredEig
                    : normalizeEigenvalueList(parseEigenvaluesFromText(nextDetails.eig));

                var rawInteractive = respData.interactiveData;
                var frozenInteractive = isValidScatterPayload(rawInteractive)
                    ? Object.freeze(Object.assign({}, rawInteractive))
                    : null;

                if (!hasAnyPlot && nextDetails.pca === false && nextDetails.bartlett === false && !frozenInteractive) {
                    nextRegistry.revokeAll();
                    if (!isSilentPeek) {
                        self.revokeAllPanelRegistries();
                        if (self._blobRegistry) {
                            self._blobRegistry.revokeAll();
                        }
                        self._svgStore = Object.create(null);
                        self._loadedPanels = Object.create(null);
                        self.availablePanels = [];
                        self.hasBaseAnalysis = false;
                        self.plot_data = Object.freeze(nextPlots);
                        self.details = Object.freeze(nextDetails);
                        self.interactiveData = null;
                        self.isPlotCached = false;
                        self.plotCachedAt = 0;
                        self._activePlotKey = "";
                        self.plotError = self.$t("views.apps.unsupervised_learning.editing.index.errors.plot_response.title");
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
                self._svgStore = nextSvgStore;

                var nextLoaded = Object.create(null);
                nextLoaded.interactive = true;
                var requestedPanel = options.requestedPanel || "";
                if (requestedPanel && requestedPanel !== "all") {
                    nextLoaded[requestedPanel] = true;
                }
                for (var pIdx = 0; pIdx < PCA_ALL_PUBLICATION_PANELS.length; pIdx++) {
                    var pn = PCA_ALL_PUBLICATION_PANELS[pIdx];
                    var pKeys = PCA_PANEL_SCALAR_KEYS[pn] || [];
                    for (var kIdx = 0; kIdx < pKeys.length; kIdx++) {
                        if (nextPlots[pKeys[kIdx] + "_url"]) {
                            nextLoaded[pn] = true;
                            break;
                        }
                    }
                }
                if (groupedRes.hasMedia || biplotRes.hasMedia) {
                    nextLoaded.ind_cos2 = true;
                }
                self._loadedPanels = nextLoaded;

                var avail = [];
                if (Array.isArray(respData.availablePanels) && respData.availablePanels.length > 0) {
                    for (var aIdx = 0; aIdx < respData.availablePanels.length; aIdx++) {
                        if (typeof respData.availablePanels[aIdx] === "string" && respData.availablePanels[aIdx]) {
                            avail.push(respData.availablePanels[aIdx]);
                        }
                    }
                } else {
                    for (var lpIdx = 0; lpIdx < PCA_ALL_PUBLICATION_PANELS.length; lpIdx++) {
                        if (nextLoaded[PCA_ALL_PUBLICATION_PANELS[lpIdx]]) {
                            avail.push(PCA_ALL_PUBLICATION_PANELS[lpIdx]);
                        }
                    }
                }
                self.availablePanels = avail;
                self.hasBaseAnalysis = true;
                if (options.baseParams) {
                    self._lastAppliedParams = options.baseParams;
                }

                self.plot_data = Object.freeze(nextPlots);
                self.details = Object.freeze(nextDetails);
                self.interactiveData = frozenInteractive;
                self.isPlotCached = Boolean(cached);
                self.plotCachedAt = typeof cachedAt === "number" && isFinite(cachedAt) ? cachedAt : 0;
                self._activePlotKey = cacheKey || "";
                self.plotError = "";

                // Reset grouped sub-tab names if previous selection is out of range
                if (nextPlots.plot_ind_cos2_correlation_grouped.length > 0) {
                    var grpIdx = parseInt(String(self.activeIndGroupedTab || "").replace("tab_ind_grp_", ""), 10);
                    if (isNaN(grpIdx) || grpIdx < 0 || grpIdx >= nextPlots.plot_ind_cos2_correlation_grouped.length) {
                        self.activeIndGroupedTab = "tab_ind_grp_0";
                    }
                } else if (self.activeIndCircleTab === "tab_individuals_factor_map_grouped") {
                    self.activeIndCircleTab = "tab_individuals_factor_map_original";
                }

                if (nextPlots.plot_ind_cos2_correlation_grouped_biplot.length > 0) {
                    var bpIdx = parseInt(String(self.activeIndBiplotTab || "").replace("tab_ind_biplot_", ""), 10);
                    if (isNaN(bpIdx) || bpIdx < 0 || bpIdx >= nextPlots.plot_ind_cos2_correlation_grouped_biplot.length) {
                        self.activeIndBiplotTab = "tab_ind_biplot_0";
                    }
                } else if (self.activeIndCircleTab === "tab_individuals_factor_map_biplot") {
                    self.activeIndCircleTab = "tab_individuals_factor_map_original";
                }

                // Preserve restored/selected activePCATabName when its content or available panel exists
                var hasPaneData = {
                    bartlett: nextDetails.bartlett !== false || nextDetails.kmo !== false,
                    tab_eigenvalues: Boolean(nextPlots.plot_scree_url) || nextDetails.eig !== false || avail.indexOf("scree") !== -1,
                    tab_variables:
                        Boolean(nextPlots.plot_var_cos2_correlation_url) ||
                        avail.indexOf("var_cos2") !== -1 ||
                        avail.indexOf("var_contrib") !== -1,
                    tab_individuals:
                        Boolean(nextPlots.plot_ind_cos2_correlation_url) ||
                        Boolean(frozenInteractive) ||
                        avail.indexOf("ind_cos2") !== -1 ||
                        avail.indexOf("ind_contrib") !== -1,
                    tab_pca_details: nextDetails.pca !== false,
                    tab_batch_audit: Boolean(isSilentPeek),
                };
                if (!hasPaneData[self.activePCATabName]) {
                    var fallbackOrder = ["tab_eigenvalues", "tab_variables", "tab_individuals", "tab_pca_details", "bartlett"];
                    for (var fIdx = 0; fIdx < fallbackOrder.length; fIdx++) {
                        if (hasPaneData[fallbackOrder[fIdx]]) {
                            self.activePCATabName = fallbackOrder[fIdx];
                            break;
                        }
                    }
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
            var panelKeys = PCA_PANEL_SCALAR_KEYS[panelName] || [];
            var panelRegistry = createBlobRegistry();
            var cancelToken = options.cancelToken || undefined;

            var scalarTasks = [];
            for (var i = 0; i < panelKeys.length; i++) {
                (function (pKey) {
                    var rawPng = respData[pKey + "_png"];
                    var rawSvg = respData[pKey];
                    scalarTasks.push(
                        resolvePlotMediaSlot(rawPng, rawSvg, panelRegistry, { cancelToken: cancelToken }).then(function (slot) {
                            var svgStoreVal = slot.isRef ? slot.svgHash : slot.hasSvg && typeof rawSvg === "string" ? rawSvg : "";
                            return {
                                key: pKey,
                                url: slot.url || "",
                                hasSvg: Boolean(slot.hasSvg),
                                svgStoreVal: svgStoreVal,
                                stale404: Boolean(slot.stale404),
                            };
                        })
                    );
                })(panelKeys[i]);
            }

            var groupedPromise =
                panelName === "ind_cos2"
                    ? this.resolveGroupedArrayAsync(respData.plot_ind_cos2_correlation_grouped, "ind_grouped", panelRegistry, cancelToken)
                    : Promise.resolve(null);
            var biplotPromise =
                panelName === "ind_cos2"
                    ? this.resolveGroupedArrayAsync(
                          respData.plot_ind_cos2_correlation_grouped_biplot,
                          "ind_biplot",
                          panelRegistry,
                          cancelToken
                      )
                    : Promise.resolve(null);

            return Promise.all([Promise.all(scalarTasks), groupedPromise, biplotPromise]).then(function (resolved) {
                if (self._isDestroyed || baseEpoch !== self._renderEpoch || panelEpoch !== self._panelEpoch) {
                    panelRegistry.revokeAll();
                    return false;
                }
                var scalarResults = resolved[0];
                var groupedRes = resolved[1];
                var biplotRes = resolved[2];

                var anyStale404 = Boolean((groupedRes && groupedRes.stale404) || (biplotRes && biplotRes.stale404));
                for (var s = 0; s < scalarResults.length; s++) {
                    if (scalarResults[s].stale404) {
                        anyStale404 = true;
                        break;
                    }
                }
                if (anyStale404 && cached && cacheKey) {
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

                var mergedPlots = Object.assign({}, self.plot_data);
                for (var rIdx = 0; rIdx < scalarResults.length; rIdx++) {
                    var item = scalarResults[rIdx];
                    mergedPlots[item.key + "_url"] = item.url;
                    mergedPlots[item.key + "_has_svg"] = item.hasSvg;
                    if (item.hasSvg && item.svgStoreVal) {
                        self._svgStore[item.key] = item.svgStoreVal;
                    } else {
                        delete self._svgStore[item.key];
                    }
                }
                if (groupedRes) {
                    mergedPlots.plot_ind_cos2_correlation_grouped = groupedRes.list;
                    var gKeys = Object.keys(groupedRes.svgEntries);
                    for (var gIdx = 0; gIdx < gKeys.length; gIdx++) {
                        self._svgStore[gKeys[gIdx]] = groupedRes.svgEntries[gKeys[gIdx]];
                    }
                }
                if (biplotRes) {
                    mergedPlots.plot_ind_cos2_correlation_grouped_biplot = biplotRes.list;
                    var bKeys = Object.keys(biplotRes.svgEntries);
                    for (var bIdx = 0; bIdx < bKeys.length; bIdx++) {
                        self._svgStore[bKeys[bIdx]] = biplotRes.svgEntries[bKeys[bIdx]];
                    }
                }
                if (!mergedPlots.saveObjectHash && isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string") {
                    mergedPlots.saveObjectHash = respData.saveObjectHash;
                }
                if (!mergedPlots.saveDatasetHash && isValidPlotPayload(respData.saveDatasetHash) && typeof respData.saveDatasetHash === "string") {
                    mergedPlots.saveDatasetHash = respData.saveDatasetHash;
                }

                self._loadedPanels[panelName] = true;
                self.plot_data = Object.freeze(mergedPlots);
                self.plotError = "";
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

            withPlotCache(
                PLOT_CACHE_ENDPOINT,
                queryParams,
                function () {
                    return fetchEditingPcaAnalysisPlot(effectiveParams, { cancelToken: source.token });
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
                    self.plotError = (error && error.message) || self.$t("globals.errors.request_general");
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
            // Also check legacy cache key without `panel`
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

            withPlotCache(
                PLOT_CACHE_ENDPOINT,
                queryParams,
                function () {
                    return fetchEditingPcaAnalysisPlot(effectiveParams, { cancelToken: source.token });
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
            this.activePCATabName = DEFAULT_PCA_TAB;
            this.activeEigSubTab = "tab_eigenvalues_scree_plot";
            this.activeVarSubTab = "tab_variables_correlation_circle";
            this.activeVarCircleTab = "tab_variables_correlation_circle_correlation_plot";
            this.activeVarQualityTab = "tab_variables_quality_correlation";
            this.activeVarContribTab = "tab_variables_contributions_correlation";
            this.activeIndSubTab = "tab_individuals_factor_map";
            this.activeIndCircleTab = "tab_individuals_factor_map_original";
            this.activeIndGroupedTab = "tab_ind_grp_0";
            this.activeIndBiplotTab = "tab_ind_biplot_0";
            this.activeIndQualityTab = "tab_individuals_quality_correlation";
            this.activeIndContribTab = "tab_individuals_contributions_correlation";
            this.openHelpPanels = createClosedHelpPanels();
            this.scatterViewMode = "interactive";
            this.plotError = "";
            this.settingsForm = createDefaultSettings();
            this.clearPlots();
        },
    },
    watch: {
        activePCATabName() {
            dismissAllTooltips();
            this.saveSubTabChange();
            this.syncSubTabToUrl();
            this.ensureActivePanelLoaded();
        },
        activeEigSubTab() {
            this.saveSubTabChange();
            this.ensureActivePanelLoaded();
        },
        activeVarSubTab() {
            this.saveSubTabChange();
            this.ensureActivePanelLoaded();
        },
        activeVarCircleTab() {
            this.saveSubTabChange();
        },
        activeVarQualityTab() {
            this.saveSubTabChange();
        },
        activeVarContribTab() {
            this.saveSubTabChange();
        },
        activeIndSubTab() {
            this.saveSubTabChange();
            this.ensureActivePanelLoaded();
        },
        activeIndCircleTab() {
            this.saveSubTabChange();
            this.ensureActivePanelLoaded();
        },
        activeIndGroupedTab() {
            this.saveSubTabChange();
        },
        activeIndBiplotTab() {
            this.saveSubTabChange();
        },
        activeIndQualityTab() {
            this.saveSubTabChange();
        },
        activeIndContribTab() {
            this.saveSubTabChange();
            this.ensureActivePanelLoaded();
        },
        scatterViewMode: function() {
            this.saveSubTabChange();
            this.ensureActivePanelLoaded();
        },
        settingsForm: {
            handler() {
                this.scheduleSaveTabState();
            },
            deep: true,
        },
        "$route.query.sub"(next, prev) {
            if (!this._isActive || !this.isOnEditingRoute() || !this.isParentTabActive() || next === prev) {
                return;
            }
            if (isValidPcaTab(next)) {
                if (this.activePCATabName !== next) {
                    this.activePCATabName = next;
                }
            } else if ((typeof next === "undefined" || next === null || next === "") && isValidPcaTab(prev)) {
                if (this.activePCATabName !== DEFAULT_PCA_TAB) {
                    this.activePCATabName = DEFAULT_PCA_TAB;
                }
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

.text-pane-loading-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 12px;
    margin-bottom: 10px;
    border-radius: 6px;
    background: #f4f6fb;
    border: 1px solid #dce1ee;
    font-size: 13px;
    color: #2c2e3e;
}

.pca-help-collapse {
    margin-bottom: 10px;
    border: 1px solid #e6e8f0;
    border-radius: 6px;
    overflow: hidden;
    text-align: left;

    /deep/ .el-collapse-item__header {
        height: 32px;
        line-height: 32px;
        padding: 0 12px;
        font-size: 12.5px;
        font-weight: 600;
        color: #4b5563;
        background-color: #f8f9fc;
        border-bottom: none;

        &.is-active {
            border-bottom: 1px solid #e6e8f0;
        }
    }

    /deep/ .el-collapse-item__wrap {
        border-bottom: none;
    }

    /deep/ .el-collapse-item__content {
        padding: 10px 12px;
    }
}

.tab_intro_text {
    display: block;
    text-align: left;
    font-size: 13px;
    line-height: 1.55;
    color: #374151;

    p {
        margin: 0 0 8px;

        &:last-child {
            margin-bottom: 0;
        }
    }

    a {
        color: #409eff;
        text-decoration: underline;

        &:hover {
            color: #1d70d1;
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

.dwb-bar-hint {
    font-size: 11.5px;
    color: #64748b;
}

.dwb-inline-link {
    padding: 0 2px;
    font-size: 11.5px;
    font-weight: 600;
}

.dwb-empty-note {
    padding: 28px 16px;
    text-align: center;
    color: #64748b;
    font-size: 13px;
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
