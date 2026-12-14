<template>
    <div class="editing-overview-tab">
        <el-row type="flex" align="top" v-if="tabEnabled === false">
            <el-col :span="24">
                <el-alert
                    :title="$t('globals.alerts.feature_unavailable_title')"
                    :description="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.alert.function_disabled.description')"
                    type="warning"
                    style="margin-top: 12px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <discovery-smart-guide
            v-if="tabEnabled !== false"
            mode="overview"
            :columns="availableColumns"
            :summary="selectedFileDetails ? selectedFileDetails.summary : null"
            :selected-features="settingsForm.selectedColumns"
            :selected-groups="settingsForm.groupingVariable"
            @toggle-feature="onGuideToggleFeature"
            @toggle-group="onGuideToggleGroup"
            @apply-feature-preset="onGuideApplyPreset"
            @apply-starter="onGuideApplyStarter"
        />
        <el-row v-if="tabEnabled !== false" :gutter="16" class="editing-split-row">
            <el-col :xs="24" :sm="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                    <el-collapse v-model="activeSections" :accordion="false" class="settings-tabpanel-content">
                        <el-collapse-item :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.sections.column_selection')" name="columnSelection">
                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.columns.title") }}</span>
                                    <span class="field-label-actions">
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.columns.description')" />
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.export_column_metadata')">
                                            <el-button
                                                size="mini"
                                                type="success"
                                                plain
                                                circle
                                                icon="el-icon-download"
                                                :aria-label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.export_column_metadata')"
                                                v-waves
                                                @click="downloadTable"
                                            ></el-button>
                                        </help-tooltip>
                                        <help-tooltip
                                            v-if="reverseSelectedColumns.length > 0"
                                            :content="bottomBarOpen ? $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.hide_selected_columns') : $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.inspect_selected_columns')"
                                        >
                                            <el-button
                                                size="mini"
                                                type="info"
                                                plain
                                                round
                                                :icon="bottomBarOpen ? 'el-icon-arrow-down' : 'el-icon-info'"
                                                :aria-label="bottomBarOpen ? $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.hide_selected_columns') : $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.inspect_selected_columns')"
                                                v-waves
                                                @click="toggleBottomBar"
                                            >
                                                {{ reverseSelectedColumns.length }}
                                            </el-button>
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
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.columns.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.grouping_variable.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.grouping_variable.description')" />
                                </div>
                                <column-select
                                    v-model="settingsForm.groupingVariable"
                                    :columns="availableColumns"
                                    :multiple="false"
                                    :emit-object="true"
                                    :collapse-tags="false"
                                    value-key="remapped"
                                    size="small"
                                    :option-disabled-fn="isGroupingOptionDisabled"
                                    :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.grouping_variable.placeholder')"
                                />
                            </el-form-item>

                            <el-form-item>
                                <div class="field-label-row">
                                    <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.first_n_columns.title") }}</span>
                                    <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.first_n_columns.description')" />
                                </div>
                                <el-input-number size="small" v-model="settingsForm.cutOffColumnSize" :step="10" :min="2" :max="50000"></el-input-number>
                            </el-form-item>

                            <el-form-item>
                                <div class="switch-row">
                                    <span class="field-label-text">
                                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.preprocess.title") }}
                                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.preprocess.description')" />
                                    </span>
                                    <el-switch v-model="settingsForm.preProcessedData"></el-switch>
                                </div>
                            </el-form-item>
                        </el-collapse-item>
                    </el-collapse>

                    <div class="pandora-action-buttons">
                        <el-button size="small" plain round icon="el-icon-refresh-left" :disabled="loadingPlot" @click="resetSettings">
                            {{ $t("globals.buttons.reset_defaults") }}
                        </el-button>
                        <el-tooltip v-if="plot_data.saveObjectHash !== false" placement="top">
                            <div slot="content" v-html="safeHtml($t('views.apps.unsupervised_learning.editing.index.button.download_r_data.description'))"></div>
                            <el-button type="danger" size="small" plain round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button v-if="loadingPlot" type="danger" size="small" round icon="el-icon-close" @click="cancelActiveRequest(false)">
                            {{ $t("globals.buttons.cancel") }}
                        </el-button>
                        <el-button v-else type="primary" size="small" round icon="el-icon-data-analysis" @click="redrawImage">
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :sm="24" :md="16" :lg="18" :xl="19" class="data-overview-container">
                <discovery-workbench-shell
                    ref="workbenchShell"
                    :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.workbench.title')"
                    :kpi-cards="overviewKpiCards"
                    :stage-view.sync="stageView"
                    :show-stage-toggle="activeTab !== 'longitudinal_plot'"
                    :interactive-disabled="!hasOverviewInteractive"
                    :allow-split="true"
                    :style-button-label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.workbench.style_button')"
                    :style-drawer-title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.workbench.style_drawer_title')"
                >
                    <div slot="bar-actions" class="dwb-bar-actions-inline">
                        <el-button
                            v-if="hasRenderedPlots() && !hasOverviewInteractive && activeTab !== 'longitudinal_plot'"
                            size="mini"
                            type="warning"
                            plain
                            icon="el-icon-refresh"
                            :loading="loadingPlot"
                            @click="handleForceRerender"
                        >
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.refresh_interactive") }}
                        </el-button>
                        <el-button
                            v-if="activeTab !== 'longitudinal_plot'"
                            size="mini"
                            type="primary"
                            plain
                            icon="el-icon-s-marketing"
                            @click="activeTab = 'longitudinal_plot'"
                        >
                            {{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.longitudinal_delta") }}
                        </el-button>
                    </div>

                    <el-form slot="style-drawer" :model="settingsForm" size="small" label-position="top" class="dwb-drawer-form">
                        <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.theme.title')">
                            <el-select v-model="settingsForm.theme" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.select_placeholder')">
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
                        <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.color.title')">
                            <el-select v-model="settingsForm.colorPalette" size="small" :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.select_placeholder')">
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
                                                <span style="max-width: 150px; display: block">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.colorblind", { value: item.colorblind ? $t("globals.common.yes") : $t("globals.common.no") }) }}</span>
                                            </div>
                                            <span class="el-icon-info"></span>
                                        </el-tooltip>
                                    </span>
                                </el-option>
                            </el-select>
                        </el-form-item>
                        <el-row :gutter="12">
                            <el-col :span="12">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.font_size.title')">
                                    <el-input-number size="small" v-model="settingsForm.fontSize" :step="1" :min="8" :max="24"></el-input-number>
                                </el-form-item>
                            </el-col>
                            <el-col :span="12">
                                <el-form-item :label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.form.ratio.title')">
                                    <el-input-number size="small" v-model="settingsForm.aspect_ratio" :step="0.1" :max="4" :min="1"></el-input-number>
                                </el-form-item>
                            </el-col>
                        </el-row>
                        <div class="dwb-drawer-footer">
                            <el-button type="primary" size="small" icon="el-icon-refresh" :loading="loadingPlot" @click="applyStyleAndRerender">
                                {{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.apply_and_rerender") }}
                            </el-button>
                        </div>
                    </el-form>

                    <template slot-scope="stage">
                        <el-tabs v-model="activeTab" type="border-card" class="tab-container-second">
                            <el-tab-pane
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.TablePlotTab.title')"
                                name="table_plot"
                                :disabled="activeTab !== 'table_plot' && isTabDisabled('table_plot')"
                            >
                                <div v-if="stage.effectiveView === 'split' && hasOverviewInteractive" key="ov-split-table" class="dwb-split-grid">
                                    <div key="ov-split-table-int" class="dwb-split-pane">
                                        <discovery-interactive-charts
                                            key="ov-chart-table-split"
                                            mode="overview"
                                            sub-mode="missingness"
                                            :interactive-data="interactiveData"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.charts.missingness_profile')"
                                            :file-name="getBaseFilename()"
                                            :height="isMobile ? 360 : 480"
                                            :loading="loadingPlot"
                                        />
                                    </div>
                                    <div key="ov-split-table-pub" class="dwb-split-pane">
                                        <plot-viewer
                                            key="ov-pub-table-split"
                                            :src="plot_data.table_plot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.TablePlotTab.title')"
                                            :caption="plot_data.table_plot_url ? $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.TablePlotTab.description') : ''"
                                            :filename="getBaseFilename() + '_overview_table_plot'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.loading')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.table_plot_has_svg)"
                                            :resolve-svg="makeSvgResolver('table_plot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            empty-icon="el-icon-s-data"
                                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.empty_title')"
                                            :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.empty_description')"
                                            :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.empty_hint')"
                                            :show-empty-action="true"
                                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.plot_image')"
                                            @generate="redrawImage"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('table_plot', getBaseFilename() + '_overview_table_plot')"
                                        />
                                    </div>
                                </div>
                                <div v-else-if="stage.effectiveView === 'interactive' && hasOverviewInteractive" key="ov-int-table-wrap">
                                    <discovery-interactive-charts
                                        key="ov-chart-table-int"
                                        mode="overview"
                                        sub-mode="missingness"
                                        :interactive-data="interactiveData"
                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.charts.missingness_profile')"
                                        :file-name="getBaseFilename()"
                                        :height="isMobile ? 380 : 500"
                                        :loading="loadingPlot"
                                    />
                                </div>
                                <div v-else key="ov-pub-table-wrap">
                                    <plot-viewer
                                        key="ov-pub-table-only"
                                        :src="plot_data.table_plot_url"
                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.TablePlotTab.title')"
                                        :caption="plot_data.table_plot_url ? $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.TablePlotTab.description') : ''"
                                        :filename="getBaseFilename() + '_overview_table_plot'"
                                        :loading="loadingPlot"
                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.loading')"
                                        :error-message="plotError"
                                        :show-svg-download="Boolean(plot_data.table_plot_has_svg)"
                                        :resolve-svg="makeSvgResolver('table_plot')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        empty-icon="el-icon-s-data"
                                        :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.empty_title')"
                                        :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.empty_description')"
                                        :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.table_plot.empty_hint')"
                                        :show-empty-action="true"
                                        :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.plot_image')"
                                        @generate="redrawImage"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('table_plot', getBaseFilename() + '_overview_table_plot')"
                                    />
                                </div>
                            </el-tab-pane>
                            <el-tab-pane
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.DistributionPlotTab.title')"
                                name="distribution_plot"
                                :lazy="true"
                                :disabled="activeTab !== 'distribution_plot' && isTabDisabled('distribution_plot')"
                            >
                                <div v-if="stage.effectiveView === 'split' && hasOverviewInteractive" key="ov-split-dist" class="dwb-split-grid">
                                    <div key="ov-split-dist-int" class="dwb-split-pane">
                                        <discovery-interactive-charts
                                            key="ov-chart-dist-split"
                                            mode="overview"
                                            sub-mode="distribution"
                                            :interactive-data="interactiveData"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.charts.distribution_explorer')"
                                            :file-name="getBaseFilename()"
                                            :height="isMobile ? 360 : 480"
                                            :loading="loadingPlot"
                                        />
                                    </div>
                                    <div key="ov-split-dist-pub" class="dwb-split-pane">
                                        <plot-viewer
                                            key="ov-pub-dist-split"
                                            :src="plot_data.distribution_plot_url"
                                            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.DistributionPlotTab.title')"
                                            :caption="plot_data.distribution_plot_url ? $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.DistributionPlotTab.description') : ''"
                                            :filename="getBaseFilename() + '_overview_distribution_plot'"
                                            :loading="loadingPlot"
                                            :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.loading')"
                                            :error-message="plotError"
                                            :show-svg-download="Boolean(plot_data.distribution_plot_has_svg)"
                                            :resolve-svg="makeSvgResolver('distribution_plot')"
                                            :cached="isPlotCached"
                                            :cached-at="plotCachedAt"
                                            empty-icon="el-icon-data-analysis"
                                            :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.empty_title')"
                                            :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.empty_description')"
                                            :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.empty_hint')"
                                            :show-empty-action="true"
                                            :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.plot_image')"
                                            @generate="redrawImage"
                                            @rerender="handleForceRerender"
                                            @cancel="cancelActiveRequest(false)"
                                            @download-svg="downloadSvgKey('distribution_plot', getBaseFilename() + '_overview_distribution_plot')"
                                        />
                                    </div>
                                </div>
                                <div v-else-if="stage.effectiveView === 'interactive' && hasOverviewInteractive" key="ov-int-dist-wrap">
                                    <discovery-interactive-charts
                                        key="ov-chart-dist-int"
                                        mode="overview"
                                        sub-mode="distribution"
                                        :interactive-data="interactiveData"
                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.charts.distribution_explorer')"
                                        :file-name="getBaseFilename()"
                                        :height="isMobile ? 380 : 500"
                                        :loading="loadingPlot"
                                    />
                                </div>
                                <div v-else key="ov-pub-dist-wrap">
                                    <plot-viewer
                                        key="ov-pub-dist-only"
                                        :src="plot_data.distribution_plot_url"
                                        :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.DistributionPlotTab.title')"
                                        :caption="plot_data.distribution_plot_url ? $t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.DistributionPlotTab.description') : ''"
                                        :filename="getBaseFilename() + '_overview_distribution_plot'"
                                        :loading="loadingPlot"
                                        :loading-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.loading')"
                                        :error-message="plotError"
                                        :show-svg-download="Boolean(plot_data.distribution_plot_has_svg)"
                                        :resolve-svg="makeSvgResolver('distribution_plot')"
                                        :cached="isPlotCached"
                                        :cached-at="plotCachedAt"
                                        empty-icon="el-icon-data-analysis"
                                        :empty-title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.empty_title')"
                                        :empty-description="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.empty_description')"
                                        :empty-hint="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.viewer.distribution_plot.empty_hint')"
                                        :show-empty-action="true"
                                        :empty-action-text="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.buttons.plot_image')"
                                        @generate="redrawImage"
                                        @rerender="handleForceRerender"
                                        @cancel="cancelActiveRequest(false)"
                                        @download-svg="downloadSvgKey('distribution_plot', getBaseFilename() + '_overview_distribution_plot')"
                                    />
                                </div>
                            </el-tab-pane>
                            <el-tab-pane
                                :label="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.longitudinal.title')"
                                name="longitudinal_plot"
                                :lazy="true"
                            >
                                <div v-if="activeTab === 'longitudinal_plot' && Number(selectedFileId) > 0" key="ov-longitudinal-wrap">
                                    <longitudinal-delta-workbench
                                        key="ov-longitudinal-workbench"
                                        :file-id="Number(selectedFileId)"
                                        :file-name="getBaseFilename()"
                                        :columns="availableColumns"
                                        :initial-outcome-column="longitudinalInitialOutcome"
                                    />
                                </div>
                                <div v-else key="ov-longitudinal-empty" class="dwb-empty-note">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.tabs.longitudinal.empty_note") }}
                                </div>
                            </el-tab-pane>
                        </el-tabs>
                    </template>
                </discovery-workbench-shell>
            </el-col>
        </el-row>

        <el-drawer
            :title="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.title', { count: reverseSelectedColumns.length })"
            :visible.sync="bottomBarOpen"
            direction="btt"
            size="65%"
            :append-to-body="true"
            custom-class="pandora-column-details-drawer"
        >
            <div v-if="bottomBarOpen" class="drawer-virtual-wrap">
                <div class="drawer-toolbar">
                    <el-input
                        v-model="drawerSearchQuery"
                        size="mini"
                        clearable
                        prefix-icon="el-icon-search"
                        :placeholder="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.search_placeholder')"
                        class="drawer-search-input"
                    ></el-input>
                    <span class="drawer-match-count">
                        {{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.showing_count", { shown: filteredDrawerColumns.length, total: reverseSelectedColumns.length }) }}
                    </span>
                </div>
                <div class="drawer-legend-row">
                    <span class="drawer-legend-item">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.unique_values_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.unique_values_label") }}</span>
                    </span>
                    <span class="drawer-legend-item">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.valid_numeric_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.valid_numeric_label") }}</span>
                    </span>
                    <span class="drawer-legend-item">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.zero_variance_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.zero_variance_label") }}</span>
                    </span>
                    <span class="drawer-legend-item">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.unique_10p_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.unique_10p_label") }}</span>
                    </span>
                    <span class="drawer-legend-item">
                        <help-tooltip :content="$t('views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.na_values_tooltip')" />
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.na_values_label") }}</span>
                    </span>
                </div>
                <div v-if="filteredDrawerColumns.length === 0" class="drawer-empty-state">
                    {{ $t("globals.common.no_results") }}
                </div>
                <virtual-list
                    v-else
                    :items="filteredDrawerColumns"
                    :item-height="84"
                    :overscan="8"
                    max-height="calc(65vh - 156px)"
                    key-field="remapped"
                    class="drawer-virtual-list"
                >
                    <template slot-scope="row">
                        <div class="drawer-col-row">
                            <div class="drawer-col-row__head" :title="row.item.original">
                                <span class="drawer-col-row__name">{{ row.item.original }}</span>
                                <span
                                    v-if="row.item.remapped && row.item.remapped !== row.item.original"
                                    class="drawer-col-row__remapped"
                                >{{ row.item.remapped }}</span>
                            </div>
                            <div class="drawer-col-row__metrics">
                                <span class="drawer-metric-chip">
                                    <span class="drawer-metric-label">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.unique_values_label") }}</span>
                                    <strong>{{ row.item.unique_count }}</strong>
                                </span>
                                <span class="drawer-metric-chip">
                                    <span class="drawer-metric-label">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.valid_numeric_label") }}</span>
                                    <strong>{{ row.item.valid_numeric === 1 ? $t("globals.common.yes") : $t("globals.common.no") }}</strong>
                                </span>
                                <span class="drawer-metric-chip">
                                    <span class="drawer-metric-label">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.zero_variance_label") }}</span>
                                    <strong>{{ row.item.valid_zv === 1 ? $t("globals.common.no") : $t("globals.common.yes") }}</strong>
                                </span>
                                <span class="drawer-metric-chip">
                                    <span class="drawer-metric-label">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.unique_10p_label") }}</span>
                                    <strong>{{ row.item.valid_10p === 1 ? $t("globals.common.yes") : $t("globals.common.no") }}</strong>
                                </span>
                                <span class="drawer-metric-chip">
                                    <span class="drawer-metric-label">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.drawer.na_values_label") }}</span>
                                    <strong>{{ formatNaPercent(row.item.na_percentage) }}</strong>
                                </span>
                            </div>
                        </div>
                    </template>
                </virtual-list>
            </div>
        </el-drawer>
    </div>
</template>
<script>
import axios from "axios";
import { fetchOverViewPlot, downloadSavedObject } from "@/api/plots";
import { sanitizeHtml } from "@/utils/sanitize";
import PlotViewer from "@/components/PlotViewer";
import ColumnSelect from "@/components/ColumnSelect";
import VirtualList from "@/components/VirtualList";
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
import { readSessionState, writeSessionState, removeSessionState, replaceRouteQuery, sanitizeScalarObject } from "@/utils/viewState";

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import waves from "@/directive/waves";
import responsiveMixin from "@/utils/responsiveMixin";

const PLOT_CACHE_ENDPOINT = "/plots/editing/overview/render-plot";
const EDITING_ROUTE_PATH = "/apps/unsupervised-learning/start-exploration";
const PARENT_TAB_KEY = "overviewTab";
const TAB_STATE_KEY = "overview";
const DEFAULT_SUB_TAB = "table_plot";
var ALLOWED_SUB_TABS = ["table_plot", "distribution_plot", "longitudinal_plot"];

function isValidStageView(mode) {
    return mode === "interactive" || mode === "publication" || mode === "split";
}

function isValidSubTab(name) {
    return typeof name === "string" && ALLOWED_SUB_TABS.indexOf(name) !== -1;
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

function createDefaultSettings() {
    return {
        selectedColumns: [],
        cutOffColumnSize: 10,
        groupingVariable: null,
        preProcessedData: true,
        fontSize: 12,
        theme: "theme_bw",
        colorPalette: "Set1",
        aspect_ratio: 1,
    };
}

function createEmptyPlotData() {
    return Object.freeze({
        table_plot_url: "",
        table_plot_has_svg: false,
        distribution_plot_url: "",
        distribution_plot_has_svg: false,
        saveObjectHash: false,
    });
}

export default {
    name: "overviewTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer: PlotViewer,
        ColumnSelect: ColumnSelect,
        VirtualList: VirtualList,
        DiscoverySmartGuide: DiscoverySmartGuide,
        DiscoveryWorkbenchShell: DiscoveryWorkbenchShell,
        DiscoveryInteractiveCharts: DiscoveryInteractiveCharts,
        LongitudinalDeltaWorkbench: function() {
            return import("@/components/LongitudinalDeltaWorkbench");
        }
    },
    directives: {
        waves
    },
    data: function() {
        return {
            activeSections: ["columnSelection"],
            bottomBarOpen: false,
            drawerSearchQuery: "",
            tabEnabled: false,
            loadingPlot: false,
            isPlotCached: false,
            plotCachedAt: 0,
            plotError: "",
            activeTab: "table_plot",
            stageView: "interactive",
            interactiveData: null,
            hasBaseAnalysis: false,

            settingsOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes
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
        // Array of selected files from Workspace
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
        reverseSelectedColumns() {
            return Array.isArray(this.settingsForm.selectedColumns) ? this.settingsForm.selectedColumns.slice().reverse() : [];
        },
        filteredDrawerColumns: function () {
            var list = this.reverseSelectedColumns;
            var q = typeof this.drawerSearchQuery === "string" ? this.drawerSearchQuery.trim().toLowerCase() : "";
            if (!q) {
                return list;
            }
            var out = [];
            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                if (!item) {
                    continue;
                }
                var orig = item.original ? String(item.original).toLowerCase() : "";
                var rem = item.remapped ? String(item.remapped).toLowerCase() : "";
                if (orig.indexOf(q) !== -1 || rem.indexOf(q) !== -1) {
                    out.push(item);
                }
            }
            return out;
        },
        hasOverviewInteractive: function() {
            var d = this.interactiveData;
            if (!d || typeof d !== "object") {
                return false;
            }
            var hasMiss = Array.isArray(d.missingness) && d.missingness.length > 0;
            var hasDist = Array.isArray(d.distributions) && d.distributions.length > 0;
            return hasMiss || hasDist;
        },
        longitudinalInitialOutcome: function() {
            return extractSingleColumnKey(this.settingsForm.groupingVariable) || "";
        },
        overviewKpiCards: function() {
            var summary = this.selectedFileDetails && this.selectedFileDetails.summary ? this.selectedFileDetails.summary : null;
            var idata = this.interactiveData;
            var cols = this.availableColumns || [];

            var rawRows = idata && typeof idata.totalRows !== "undefined" && idata.totalRows !== null
                ? Number(idata.totalRows)
                : (summary && typeof summary.total_rows !== "undefined" ? Number(summary.total_rows) : NaN);
            var rawCols = idata && typeof idata.totalCols !== "undefined" && idata.totalCols !== null
                ? Number(idata.totalCols)
                : (summary && typeof summary.total_cols !== "undefined" ? Number(summary.total_cols) : cols.length);

            var naColCount = 0;
            var naSum = 0;
            for (var i = 0; i < cols.length; i++) {
                var p = cols[i] ? Number(cols[i].na_percentage) : 0;
                if (isFinite(p) && p > 0) {
                    naColCount += 1;
                    naSum += p <= 1 ? p * 100 : p;
                }
            }
            var rawNaPct = summary && typeof summary.overall_na_pct !== "undefined" && isFinite(Number(summary.overall_na_pct))
                ? Number(summary.overall_na_pct)
                : (cols.length > 0 ? naSum / cols.length : NaN);
            var naTone = !isFinite(rawNaPct) ? "slate" : (rawNaPct >= 20 ? "rose" : (rawNaPct >= 5 ? "amber" : "emerald"));

            var completeCard;
            var hasComplete = summary && typeof summary.complete_rows !== "undefined" && isFinite(Number(summary.complete_rows));
            var compPct = summary && typeof summary.complete_rows_pct !== "undefined" && isFinite(Number(summary.complete_rows_pct))
                ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.complete_pct", { pct: Number(summary.complete_rows_pct).toFixed(1) })
                : "";
            if (summary && summary.is_high_dimensional) {
                var ratio = isFinite(Number(summary.sample_feature_ratio)) ? Number(summary.sample_feature_ratio).toFixed(2) : "—";
                completeCard = {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.complete_high_dim_label"),
                    value: hasComplete ? Number(summary.complete_rows).toLocaleString() : this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.high_dim_value"),
                    sub: compPct
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.high_dim_sub_with_complete", { ratio: ratio, complete: compPct })
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.high_dim_sub", { ratio: ratio }),
                    tone: "amber"
                };
            } else {
                completeCard = {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.complete_rows_label"),
                    value: hasComplete ? Number(summary.complete_rows).toLocaleString() : "—",
                    sub: compPct || (isFinite(rawRows) && isFinite(rawCols) && rawCols > 0
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.ratio_sub", { ratio: (rawRows / rawCols).toFixed(2) })
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.summary_unavailable")),
                    tone: hasComplete ? "emerald" : "slate"
                };
            }

            return [
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.total_rows_label"),
                    value: isFinite(rawRows) ? rawRows.toLocaleString() : "—",
                    sub: this.settingsForm.preProcessedData
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.preprocess_enabled")
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.raw_values"),
                    tone: "blue"
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.total_columns_label"),
                    value: isFinite(rawCols) ? rawCols.toLocaleString() : "—",
                    sub: idata && isFinite(Number(idata.shownCols)) && Number(idata.shownCols) > 0
                        ? this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.profiled_interactively", { count: Number(idata.shownCols) })
                        : this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.first_n_cutoff", { count: this.settingsForm.cutOffColumnSize }),
                    tone: ""
                },
                {
                    label: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.overall_missing_label"),
                    value: isFinite(rawNaPct) ? rawNaPct.toFixed(rawNaPct > 0 && rawNaPct < 0.1 ? 2 : 1) + "%" : "—",
                    sub: this.$tc("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.kpi.cols_with_missing", naColCount, { count: naColCount }),
                    tone: naTone
                },
                completeCard
            ];
        }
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
            var cur = this.settingsForm.groupingVariable;
            var curKey = cur && typeof cur === "object" ? cur.remapped : cur;
            var nextKey = col && typeof col === "object" ? col.remapped : col;
            if (curKey && nextKey && curKey === nextKey) {
                this.settingsForm.groupingVariable = null;
            } else {
                this.settingsForm.groupingVariable = col;
                this.settingsForm.selectedColumns = removeColumnsByKeys(this.settingsForm.selectedColumns, col);
            }
        },
        onGuideApplyPreset(preset) {
            if (preset && Array.isArray(preset.items)) {
                this.settingsForm.selectedColumns = removeColumnsByKeys(preset.items.slice(), this.settingsForm.groupingVariable);
                var count = this.settingsForm.selectedColumns.length;
                this.$message.success(this.$tc("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.messages.preset_selected", count, { count: count }));
            }
        },
        onGuideApplyStarter(payload) {
            var s = payload && payload.starter ? payload.starter : null;
            if (!s) {
                return;
            }
            if (Array.isArray(s.columns)) {
                this.settingsForm.selectedColumns = removeColumnsByKeys(s.columns.slice(), s.grouping);
            }
            this.settingsForm.groupingVariable = s.grouping || null;
            if (typeof s.preProcessedData === "boolean") {
                this.settingsForm.preProcessedData = s.preProcessedData;
            }
            this.$message.success(this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.messages.starter_applied", { summary: s.summary }));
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
                activeTab: isValidSubTab(this.activeTab) ? this.activeTab : DEFAULT_SUB_TAB,
                stageView: isValidStageView(this.stageView) ? this.stageView : "interactive",
                settings: sanitizeScalarObject(this.settingsForm, 80),
                selectedColumnKeys: extractColumnKeys(this.settingsForm.selectedColumns, 80),
                groupingVariableKey: extractSingleColumnKey(this.settingsForm.groupingVariable)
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
            var defaults = createDefaultSettings();
            var nextSettings = Object.assign({}, defaults);

            if (saved && typeof saved === "object" && saved.settings && typeof saved.settings === "object") {
                var scalarKeys = Object.keys(defaults);
                for (var i = 0; i < scalarKeys.length; i++) {
                    var k = scalarKeys[i];
                    if (k === "selectedColumns" || k === "groupingVariable") {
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
                if (typeof saved.groupingVariableKey === "string") {
                    nextSettings.groupingVariable = resolveSingleColumnByKey(saved.groupingVariableKey, this.availableColumns);
                }
            }

            var urlSub = this.isOnEditingRoute() && this.$route && this.$route.query ? this.$route.query.sub : null;
            var nextSub = DEFAULT_SUB_TAB;
            if (isValidSubTab(urlSub)) {
                nextSub = urlSub;
            } else if (saved && typeof saved === "object" && isValidSubTab(saved.activeTab)) {
                nextSub = saved.activeTab;
            }

            this._suppressSave = true;
            this.settingsForm = nextSettings;
            this.activeTab = nextSub;
            this.stageView = saved && typeof saved === "object" && isValidStageView(saved.stageView)
                ? saved.stageView
                : "interactive";
            this.$nextTick(() => {
                this._suppressSave = false;
            });
        },
        handleFileIdTransition(newId) {
            if (newId === null || typeof newId === "undefined") {
                // Keep _lastFileId intact across transient null clears during column reload
                this.isTabEnabled();
                return;
            }
            if (this._lastFileId === null) {
                // Initial hydration from null -> fileId: restore saved state instead of wiping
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
                // Genuine dataset switch (e.g., cyclists.csv -> vast.csv): start clean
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
            // overview/api/index.R returns 0..1 fraction (e.g. 0.25 = 25%)
            var pct = num <= 1 ? Math.round(num * 100) : Math.round(num);
            if (pct === 0 && num > 0) {
                return "<1%";
            }
            return pct + "%";
        },
        isGroupingOptionDisabled(item) {
            if (!item) {
                return true;
            }
            var u = Number(item.unique_count);
            return !isFinite(u) || u < 2 || u > 15;
        },
        toggleBottomBar() {
            if (!this.bottomBarOpen && typeof document !== "undefined") {
                if (document.activeElement && typeof document.activeElement.blur === "function") {
                    document.activeElement.blur();
                }
            }
            this.bottomBarOpen = !this.bottomBarOpen;
        },
        downloadTable() {
            const exportData = this.availableColumns;
            if (!exportData.length) {
                return;
            }
            import("@/vendor/Export2Excel")
                .then((excel) => {
                    var tHeader = [
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.export_headers.feature"),
                        this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.export_headers.remapped"),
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
                    this.$message.error(this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.messages.export_table_failed"));
                });
        },
        formatJson(filterVal, jsonData) {
            return jsonData.map((v) => filterVal.map((j) => (v ? v[j] : "")));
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
            if (tabName === "longitudinal_plot") {
                return false;
            }
            if ((this.hasOverviewInteractive || this.hasBaseAnalysis) && (tabName === "table_plot" || tabName === "distribution_plot")) {
                return false;
            }
            if (!this.plot_data || !tabName) {
                return true;
            }
            return !this.plot_data[tabName + "_url"];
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
            if (this.stageView === "interactive" || this.activeTab === "longitudinal_plot") {
                return "interactive";
            }
            if (this.activeTab === "distribution_plot") {
                return "distribution_plot";
            }
            return "table_plot";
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
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.messages.request_canceled"),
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
            return Boolean(
                this.hasBaseAnalysis ||
                this.hasOverviewInteractive ||
                (this.plot_data && (this.plot_data.table_plot_url || this.plot_data.distribution_plot_url))
            );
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
        safeHtml(raw) {
            return sanitizeHtml(raw);
        },
        downloadRawData() {
            if (!this.plot_data.saveObjectHash) {
                return;
            }
            var downloadFilename = this.getBaseFilename() + "_overview";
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
                    self.$message.error(self.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.messages.export_svg_failed"));
                }
            });
        },
        buildQueryParams(silent) {
            if (this.primaryFileId === null) {
                return null;
            }

            // Build clean plain payload without mutating form objects
            const selectedRemapped = Array.isArray(this.settingsForm.selectedColumns)
                ? this.settingsForm.selectedColumns.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean)
                : [];

            var groupingRemapped = [];
            if (Array.isArray(this.settingsForm.groupingVariable)) {
                groupingRemapped = this.settingsForm.groupingVariable.map((x) => (x && x.remapped ? x.remapped : x)).filter(Boolean);
            } else if (this.settingsForm.groupingVariable && typeof this.settingsForm.groupingVariable === "object" && this.settingsForm.groupingVariable.remapped) {
                groupingRemapped = [this.settingsForm.groupingVariable.remapped];
            } else if (typeof this.settingsForm.groupingVariable === "string" && this.settingsForm.groupingVariable) {
                groupingRemapped = [this.settingsForm.groupingVariable];
            }

            const filteredSelected = groupingRemapped.length > 0
                ? selectedRemapped.filter((x) => groupingRemapped.indexOf(x) === -1)
                : selectedRemapped;

            // Check if selected columns are more than 0 but less than 2
            if (filteredSelected.length > 0 && filteredSelected.length < 2) {
                if (!silent) {
                    this.$message({
                        message: this.$t("views.apps.unsupervised_learning.editing.components.tabs.overviewTab.messages.select_min_columns"),
                        type: "error",
                    });
                }
                return null;
            }

            // IMPORTANT: Send BOTH preProcessedData AND preProcessDataset for overview API contract compatibility
            const settingsPayload = {
                selectedColumns: filteredSelected,
                cutOffColumnSize: this.settingsForm.cutOffColumnSize,
                groupingVariable: groupingRemapped,
                preProcessedData: Boolean(this.settingsForm.preProcessedData),
                preProcessDataset: Boolean(this.settingsForm.preProcessedData),
                fontSize: this.settingsForm.fontSize,
                theme: this.settingsForm.theme,
                colorPalette: this.settingsForm.colorPalette,
                aspect_ratio: this.settingsForm.aspect_ratio,
            };

            return {
                selectedFileID: this.primaryFileId,
                settings: settingsPayload,
            };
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
            var rawInteractive = respData.interactiveData && typeof respData.interactiveData === "object"
                ? respData.interactiveData
                : null;
            var hasInteractive = Boolean(
                rawInteractive &&
                ((Array.isArray(rawInteractive.missingness) && rawInteractive.missingness.length > 0) ||
                    (Array.isArray(rawInteractive.distributions) && rawInteractive.distributions.length > 0))
            );
            var epoch = ++this._renderEpoch;
            var nextRegistry = createBlobRegistry();
            var cancelToken = options.cancelToken || undefined;

            return Promise.all([
                resolvePlotMediaSlot(respData.table_plot_png, respData.table_plot, nextRegistry, { cancelToken: cancelToken }),
                resolvePlotMediaSlot(respData.distribution_plot_png, respData.distribution_plot, nextRegistry, { cancelToken: cancelToken }),
            ]).then(function (slots) {
                if (self._isDestroyed || epoch !== self._renderEpoch) {
                    nextRegistry.revokeAll();
                    return false;
                }
                var tableSlot = slots[0];
                var distSlot = slots[1];
                var anyStale404 = Boolean(tableSlot.stale404 || distSlot.stale404);
                if (anyStale404 && cached && signature) {
                    nextRegistry.revokeAll();
                    deleteCachedPlotResponse(signature).catch(function () {});
                    if (!isSilentPeek && !options.retriedStale404) {
                        self.fetchRemoteAnalysis(true, { retriedStale404: true });
                    }
                    return false;
                }

                var tablePngUrl = tableSlot.url || "";
                var distPngUrl = distSlot.url || "";
                if (!tablePngUrl && !distPngUrl && !hasInteractive) {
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

                self.revokeAllPanelRegistries(450);
                if (self._blobRegistry) {
                    self._blobRegistry.revokeAll(450);
                }
                self._blobRegistry = nextRegistry;
                var nextSvgStore = Object.create(null);
                if (tableSlot.hasSvg) {
                    var tableSvgVal = tableSlot.isRef ? tableSlot.svgHash : typeof respData.table_plot === "string" ? respData.table_plot : "";
                    if (tableSvgVal) {
                        nextSvgStore.table_plot = tableSvgVal;
                    }
                }
                if (distSlot.hasSvg) {
                    var distSvgVal = distSlot.isRef ? distSlot.svgHash : typeof respData.distribution_plot === "string" ? respData.distribution_plot : "";
                    if (distSvgVal) {
                        nextSvgStore.distribution_plot = distSvgVal;
                    }
                }
                self._svgStore = nextSvgStore;

                var saveHash = isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string"
                    ? respData.saveObjectHash
                    : false;

                var nextLoaded = Object.create(null);
                nextLoaded.interactive = true;
                if (tablePngUrl) {
                    nextLoaded.table_plot = true;
                }
                if (distPngUrl) {
                    nextLoaded.distribution_plot = true;
                }
                if (options.requestedPanel && options.requestedPanel !== "all") {
                    nextLoaded[options.requestedPanel] = true;
                }
                self._loadedPanels = nextLoaded;
                if (options.baseParams) {
                    self._lastAppliedParams = options.baseParams;
                }
                self.hasBaseAnalysis = true;
                self.interactiveData = rawInteractive ? Object.freeze(rawInteractive) : null;
                self.plot_data = Object.freeze({
                    table_plot_url: tablePngUrl,
                    table_plot_has_svg: Boolean(tableSlot.hasSvg),
                    distribution_plot_url: distPngUrl,
                    distribution_plot_has_svg: Boolean(distSlot.hasSvg),
                    saveObjectHash: saveHash,
                });
                self.isPlotCached = Boolean(cached);
                self.plotCachedAt = typeof cachedAt === "number" && isFinite(cachedAt) ? cachedAt : 0;
                self._activePlotKey = signature || "";
                self.plotError = "";

                // Preserve user's chosen sub-tab (including Longitudinal Trajectories) if valid; otherwise fall back
                var currentHasPlot =
                    self.activeTab === "longitudinal_plot" ||
                    hasInteractive ||
                    (self.activeTab === "table_plot" && Boolean(tablePngUrl)) ||
                    (self.activeTab === "distribution_plot" && Boolean(distPngUrl));
                if (!currentHasPlot) {
                    self.$nextTick(function () {
                        self.activeTab = tablePngUrl ? "table_plot" : "distribution_plot";
                    });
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
            var rawPng = panelName === "distribution_plot" ? respData.distribution_plot_png : respData.table_plot_png;
            var rawSvg = panelName === "distribution_plot" ? respData.distribution_plot : respData.table_plot;
            var panelRegistry = createBlobRegistry();

            return resolvePlotMediaSlot(rawPng, rawSvg, panelRegistry, { cancelToken: options.cancelToken }).then(function (slot) {
                if (self._isDestroyed || baseEpoch !== self._renderEpoch || panelEpoch !== self._panelEpoch) {
                    panelRegistry.revokeAll();
                    return false;
                }
                if (slot.stale404 && cached && cacheKey) {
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
                merged[panelName + "_url"] = slot.url || "";
                merged[panelName + "_has_svg"] = Boolean(slot.hasSvg);
                if (slot.hasSvg) {
                    var svgVal = slot.isRef ? slot.svgHash : typeof rawSvg === "string" ? rawSvg : "";
                    if (svgVal) {
                        self._svgStore[panelName] = svgVal;
                    }
                } else {
                    delete self._svgStore[panelName];
                }
                if (!merged.saveObjectHash && isValidPlotPayload(respData.saveObjectHash) && typeof respData.saveObjectHash === "string") {
                    merged.saveObjectHash = respData.saveObjectHash;
                }

                self._loadedPanels[panelName] = true;
                self.plot_data = Object.freeze(merged);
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
                    return fetchOverViewPlot(effectiveParams, { cancelToken: source.token });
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
                    return fetchOverViewPlot(effectiveParams, { cancelToken: source.token });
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
            this.bottomBarOpen = false;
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
            this.activeTab = DEFAULT_SUB_TAB;
            this.stageView = "interactive";
            this.plotError = "";
            this.settingsForm = createDefaultSettings();
            this.clearPlots();
        },
    },
    watch: {
        bottomBarOpen: function (isOpen) {
            if (!isOpen && this.drawerSearchQuery) {
                this.drawerSearchQuery = "";
            }
        },
        stageView: function() {
            this.scheduleSaveTabState();
            this.ensureActivePanelLoaded();
        },
        activeTab() {
            if (!this._suppressSave && this._lastFileId !== null) {
                this.persistTabStateNow(this._lastFileId);
            }
            this.syncSubTabToUrl();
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

.data-overview-container {
    /deep/ .el-tabs__header {
        padding-left: 12px;
        border-top-left-radius: 5px;
        border-top-right-radius: 5px;
    }
}

.drawer-virtual-wrap {
    padding: 0 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.drawer-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
}

.drawer-search-input {
    max-width: 300px;
}

.drawer-match-count {
    font-size: 12px;
    color: #64748b;
    font-variant-numeric: tabular-nums;
}

.drawer-legend-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    padding: 6px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    font-size: 11.5px;
    color: #475569;
}

.drawer-legend-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

.drawer-empty-state {
    padding: 28px 16px;
    text-align: center;
    color: #909399;
    font-size: 13px;
}

.drawer-virtual-list {
    border: 1px solid #ebeef5;
    border-radius: 6px;
    background: #ffffff;
}

.drawer-col-row {
    padding: 8px 12px;
    border-bottom: 1px solid #f1f5f9;
    box-sizing: border-box;
    min-height: 84px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
}

.drawer-col-row__head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
}

.drawer-col-row__name {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.drawer-col-row__remapped {
    font-size: 11px;
    color: #94a3b8;
    flex-shrink: 0;
}

.drawer-col-row__metrics {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
}

.drawer-metric-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 11.5px;
    color: #334155;
    font-variant-numeric: tabular-nums;
}

.drawer-metric-label {
    color: #64748b;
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

@media only screen and (max-width: 1023px) {
    .data-overview-container {
        /deep/ .el-tabs__header {
            padding-left: 8px;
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
