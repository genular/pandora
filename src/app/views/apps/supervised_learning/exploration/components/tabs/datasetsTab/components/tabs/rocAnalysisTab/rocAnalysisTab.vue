<template>
    <div class="rocAnalysisTab-container">
        <el-row type="flex" align="top" v-if="isTabDisabled === true">
            <el-col :span="24">
                <el-alert
                    :title="$t('views.apps.supervised_learning.exploration.components.tabs.correlationTab.alert.function_disabled.title')"
                    description="Tab is currently disabled. Please try to select another models to get overview."
                    type="warning"
                    style="margin-top: 20px"
                    show-icon
                    :closable="false"
                ></el-alert>
            </el-col>
        </el-row>
        <el-row v-else :gutter="16" class="editing-split-row">
            <el-col :xs="24" :md="8" :lg="6" :xl="5">
                <el-form ref="settingsForm" :model="settingsForm" size="small" class="pandora-settings-form">
                    <el-form-item v-if="resolvedPlotMode === 'classification'" label="Class">
                        <el-select v-model="settingsForm.selectedOutcomeOptionsIDs" collapse-tags multiple placeholder="Outcome class">
                            <el-option v-for="item in selectedOutcomeOptions" :key="item.id" :label="'Outcome: ' + item.class_original" :value="item.id">
                            </el-option>
                        </el-select>
                    </el-form-item>
                    <el-row class="settings-mini-grid">
                        <el-col :span="12">
                            <el-form-item label="Theme">
                                <el-select v-model="settingsForm.theme" placeholder="Select">
                                    <el-option v-for="item in selectedOptions.theme" :key="item.id" :label="item.name" :value="item.id">
                                        <span style="float: left">{{ item.name }}</span>
                                        <span style="float: right; color: #8492a6; font-size: 13px">
                                            <el-tooltip placement="top">
                                                <div slot="content" style="text-align: center">
                                                    <img :src="'/static/images/plot_styles/' + item.id + '_' + settingsForm.colorPalette + '.svg'" style="height: 125px" />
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
                                <el-select v-model="settingsForm.colorPalette" placeholder="Select">
                                    <el-option v-for="item in selectedOptions.colorPalette" :key="item.id" :label="item.value" :value="item.id">
                                        <span style="float: left">{{ item.value }}</span>
                                        <span style="float: right; color: #8492a6; font-size: 13px">
                                            <el-tooltip placement="top">
                                                <div slot="content" style="text-align: center">
                                                    <img :src="'/static/images/plot_styles/' + settingsForm.theme + '_' + item.id + '.svg'" style="height: 125px" />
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
                        <el-col :span="12">
                            <el-form-item label="Font size">
                                <el-input-number size="small" v-model="settingsForm.fontSize" :step="1" :min="8" :max="124"></el-input-number>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Point size">
                                <el-input-number size="small" v-model="settingsForm.pointSize" :step="0.5" :min="0.1" :max="12"></el-input-number>
                            </el-form-item>
                        </el-col>
                        <el-col :span="12">
                            <el-form-item label="Label size">
                                <el-input-number size="small" v-model="settingsForm.labelSize" :step="1" :min="0.1" :max="124"></el-input-number>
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
                        <el-col v-if="resolvedPlotMode === 'classification'" :span="12">
                            <el-form-item label="95% CI Ribbon">
                                <el-switch v-model="settingsForm.showCiRibbon"></el-switch>
                            </el-form-item>
                        </el-col>
                    </el-row>
                    <div class="pandora-action-buttons">
                        <el-tooltip v-if="saveObjectHash" placement="top">
                            <div slot="content">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.description") }}
                            </div>
                            <el-button type="danger" size="small" round @click="downloadRawData">
                                {{ $t("views.apps.unsupervised_learning.editing.index.button.download_r_data.title") }}
                                <i class="el-icon-download el-icon-right"></i>
                            </el-button>
                        </el-tooltip>
                        <el-button type="primary" size="small" round :loading="loadingPlot" @click="redrawImage">
                            {{ $t("views.apps.supervised_learning.exploration.components.tabs.correlationTab.buttons.plot_image") }}
                        </el-button>
                    </div>
                </el-form>
            </el-col>

            <el-col :xs="24" :md="16" :lg="18" :xl="19" class="correlation-svg-container">
                <div class="roc-toolbar">
                    <div class="roc-view-switcher">
                        <span class="toolbar-label">{{ $te("views.apps.supervised_learning.exploration.roc.view_mode") ? $t("views.apps.supervised_learning.exploration.roc.view_mode") : "Evaluation view" }}:</span>
                        <el-radio-group v-model="evalViewMode" size="mini">
                            <el-radio-button label="training">Training</el-radio-button>
                            <el-radio-button label="testing">Testing</el-radio-button>
                            <el-radio-button label="side-by-side">Side-by-Side</el-radio-button>
                        </el-radio-group>
                        <el-radio-group
                            v-if="resolvedPlotMode === 'classification'"
                            v-model="classificationDisplayMode"
                            size="mini"
                            style="margin-left: 8px;"
                        >
                            <el-radio-button label="roc">ROC Curves</el-radio-button>
                            <el-radio-button label="pr">PR Curves</el-radio-button>
                            <el-radio-button label="cutoff">Cutoff Explorer</el-radio-button>
                        </el-radio-group>
                    </div>
                    <div class="roc-toolbar-actions">
                        <el-button size="mini" plain round icon="el-icon-question" @click="showHelpDialog = true">Help</el-button>
                        <el-tooltip
                            :disabled="hasAnyRenderedPlot && !loadingPlot"
                            content="Generate evaluation plots first to request an AI description for the active model."
                            placement="top"
                        >
                            <span>
                                <el-button
                                    size="mini"
                                    type="primary"
                                    plain
                                    round
                                    icon="el-icon-document"
                                    :disabled="!hasAnyRenderedPlot || loadingPlot"
                                    @click="openDescribeDialog"
                                >
                                    Describe
                                </el-button>
                            </span>
                        </el-tooltip>
                    </div>
                </div>

                <!-- Initial / Empty / Loading full-width PlotViewer when no plots are loaded yet -->
                <div v-if="!hasAnyRenderedPlot">
                    <plot-viewer
                        src=""
                        :title="resolvedPlotMode === 'survival' ? 'Survival Analysis' : (resolvedPlotMode === 'regression' ? 'Regression Diagnostics' : 'ROC Curve Analysis')"
                        :loading="loadingPlot"
                        loading-text="Rendering evaluation curves..."
                        :error-message="plotErrorMessage"
                        empty-title="No evaluation plots generated yet"
                        empty-description="Select one or more models and click Plot image to render Training & Testing evaluation charts."
                        :show-empty-action="true"
                        empty-action-text="Plot image"
                        @cancel="cancelPlotRequest"
                        @generate="redrawImage"
                    ></plot-viewer>
                </div>

                <!-- SURVIVAL MODE -->
                <template v-else-if="resolvedPlotMode === 'survival'">
                    <el-card v-if="survivalMetricsRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">Survival Concordance &amp; Cox Summary</div>
                        <el-table :data="survivalMetricsRows" size="mini" border stripe style="width: 100%;">
                            <el-table-column prop="model" label="Model" min-width="110"></el-table-column>
                            <el-table-column prop="engine" label="Engine" width="110"></el-table-column>
                            <el-table-column label="Train C-Index" width="110" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.trainCIndex, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Test C-Index" width="110" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.testCIndex, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Log-rank p" width="105" align="center">
                                <template slot-scope="scope">{{ formatEvalP(scope.row.logRankPValue) }}</template>
                            </el-table-column>
                            <el-table-column label="Hazard Ratio (95% CI)" min-width="160" align="center">
                                <template slot-scope="scope">{{ formatHrCi(scope.row) }}</template>
                            </el-table-column>
                            <el-table-column label="Risk Median (Train)" width="130" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.riskMedianTrain, 3) }}</template>
                            </el-table-column>
                            <el-table-column prop="nActiveFeatures" label="Features" width="85" align="center"></el-table-column>
                        </el-table>
                    </el-card>

                    <el-row :gutter="16" class="roc-eval-row">
                        <el-col v-if="showTrainingPanel" :xs="24" :lg="evalViewMode === 'side-by-side' ? 12 : 24">
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Training Evaluation: Survival Curves</div>
                                <template v-if="trainingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTraining" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in trainingModelKeys" :key="'surv_tr_' + modelKey" :label="modelKey" :name="modelKey">
                                            <plot-viewer
                                                v-if="getPlotUrl('training', 'km_curve', modelKey)"
                                                :src="getPlotUrl('training', 'km_curve', modelKey)"
                                                :title="'Training KM · ' + modelKey"
                                                :filename="'surv_training_km_' + modelKey"
                                                :loading="loadingPlot"
                                                :show-svg-download="hasSvgAsset('training', 'km_curve', modelKey)"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                compact
                                                @rerender="redrawImage(true)"
                                                @download-svg="downloadPlotImage('training', 'km_curve', modelKey)"
                                            ></plot-viewer>
                                            <plot-viewer
                                                v-if="getPlotUrl('training', 'comparison', 'comparison')"
                                                :src="getPlotUrl('training', 'comparison', 'comparison')"
                                                title="Training · Survival Model Comparison"
                                                filename="surv_training_comparison"
                                                :loading="loadingPlot"
                                                :show-svg-download="hasSvgAsset('training', 'comparison', 'comparison')"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                compact
                                                style="margin-top: 10px;"
                                                @rerender="redrawImage(true)"
                                                @download-svg="downloadPlotImage('training', 'comparison', 'comparison')"
                                            ></plot-viewer>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer v-else src="" :loading="loadingPlot" empty-title="No training survival plot available" compact></plot-viewer>
                            </div>
                        </el-col>
                        <el-col v-if="showTestingPanel" :xs="24" :lg="evalViewMode === 'side-by-side' ? 12 : 24">
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Testing Evaluation: KM &amp; Hazard Ratios</div>
                                <template v-if="testingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTesting" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in testingModelKeys" :key="'surv_te_' + modelKey" :label="modelKey" :name="modelKey">
                                            <el-tabs v-model="survivalInnerTab" tab-position="top" class="roc-inner-tabs">
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'km_curve', modelKey)" label="Kaplan-Meier" name="km_curve">
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'km_curve', modelKey)"
                                                        :title="'Testing KM · ' + modelKey"
                                                        :filename="'surv_testing_km_' + modelKey"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('testing', 'km_curve', modelKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'km_curve', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'hr_forest', modelKey)" label="HR Forest Plot" name="hr_forest">
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'hr_forest', modelKey)"
                                                        :title="'Testing HR Forest · ' + modelKey"
                                                        :filename="'surv_testing_hr_' + modelKey"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('testing', 'hr_forest', modelKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'hr_forest', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'comparison', 'comparison') && !getPlotUrl('testing', 'comparison', 'km_curve')" label="Comparison" name="comparison">
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'comparison', 'km_curve') || getPlotUrl('testing', 'comparison', 'comparison')"
                                                        title="Testing · Survival Model Comparison"
                                                        filename="surv_testing_comparison"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('testing', 'comparison', 'km_curve') || hasSvgAsset('testing', 'comparison', 'comparison')"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'comparison', getPlotUrl('testing', 'comparison', 'km_curve') ? 'km_curve' : 'comparison')"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                            </el-tabs>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer v-else src="" :loading="loadingPlot" empty-title="No testing survival plot available" compact></plot-viewer>
                            </div>
                        </el-col>
                    </el-row>
                </template>

                <!-- REGRESSION MODE -->
                <template v-else-if="resolvedPlotMode === 'regression'">
                    <el-card v-if="regressionMetricsRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">Continuous Regression Evaluation Summary</div>
                        <el-table :data="regressionMetricsRows" size="mini" border stripe style="width: 100%;">
                            <el-table-column prop="split" label="Split" width="95"></el-table-column>
                            <el-table-column prop="model" label="Model" min-width="110"></el-table-column>
                            <el-table-column prop="n" label="N" width="75" align="center"></el-table-column>
                            <el-table-column label="RMSE" width="95" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.RMSE, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="MAE" width="95" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.MAE, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="R-squared" width="100" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.Rsquared, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Pearson r" width="100" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.PearsonR, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="Spearman rho" width="110" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.SpearmanRho, 3) }}</template>
                            </el-table-column>
                        </el-table>
                    </el-card>

                    <el-row :gutter="16" class="roc-eval-row">
                        <el-col v-if="showTrainingPanel" :xs="24" :lg="evalViewMode === 'side-by-side' ? 12 : 24">
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Training Evaluation: Observed vs. Predicted &amp; Residuals</div>
                                <template v-if="trainingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTraining" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in trainingModelKeys" :key="'reg_tr_' + modelKey" :label="modelKey" :name="modelKey">
                                            <el-tabs v-model="regressionInnerTab" tab-position="top" class="roc-inner-tabs">
                                                <el-tab-pane :disabled="!getPlotUrl('training', 'obs_pred', modelKey)" label="Obs vs. Pred" name="obs_pred">
                                                    <plot-viewer
                                                        :src="getPlotUrl('training', 'obs_pred', modelKey)"
                                                        :title="'Training Obs vs Pred · ' + modelKey"
                                                        :filename="'reg_training_obspred_' + modelKey"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('training', 'obs_pred', modelKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('training', 'obs_pred', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('training', 'residuals_pred', modelKey)" label="Residuals" name="residuals_pred">
                                                    <plot-viewer
                                                        :src="getPlotUrl('training', 'residuals_pred', modelKey)"
                                                        :title="'Training Residuals · ' + modelKey"
                                                        :filename="'reg_training_residuals_' + modelKey"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('training', 'residuals_pred', modelKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('training', 'residuals_pred', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('training', 'comparison', 'comparison') && !getPlotUrl('training', 'comparison', 'obs_pred')" label="Comparison" name="comparison">
                                                    <plot-viewer
                                                        :src="getPlotUrl('training', 'comparison', 'obs_pred') || getPlotUrl('training', 'comparison', 'comparison')"
                                                        title="Training · Regression Model Comparison"
                                                        filename="reg_training_comparison"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('training', 'comparison', 'obs_pred') || hasSvgAsset('training', 'comparison', 'comparison')"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('training', 'comparison', getPlotUrl('training', 'comparison', 'obs_pred') ? 'obs_pred' : 'comparison')"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                            </el-tabs>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer v-else src="" :loading="loadingPlot" empty-title="No training regression plot available" compact></plot-viewer>
                            </div>
                        </el-col>
                        <el-col v-if="showTestingPanel" :xs="24" :lg="evalViewMode === 'side-by-side' ? 12 : 24">
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Testing Evaluation: Observed vs. Predicted &amp; Residuals</div>
                                <template v-if="testingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTesting" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in testingModelKeys" :key="'reg_te_' + modelKey" :label="modelKey" :name="modelKey">
                                            <el-tabs v-model="regressionInnerTab" tab-position="top" class="roc-inner-tabs">
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'obs_pred', modelKey)" label="Obs vs. Pred" name="obs_pred">
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'obs_pred', modelKey)"
                                                        :title="'Testing Obs vs Pred · ' + modelKey"
                                                        :filename="'reg_testing_obspred_' + modelKey"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('testing', 'obs_pred', modelKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'obs_pred', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'residuals_pred', modelKey)" label="Residuals" name="residuals_pred">
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'residuals_pred', modelKey)"
                                                        :title="'Testing Residuals · ' + modelKey"
                                                        :filename="'reg_testing_residuals_' + modelKey"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('testing', 'residuals_pred', modelKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'residuals_pred', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'comparison', 'comparison') && !getPlotUrl('testing', 'comparison', 'obs_pred')" label="Comparison" name="comparison">
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'comparison', 'obs_pred') || getPlotUrl('testing', 'comparison', 'comparison')"
                                                        title="Testing · Regression Model Comparison"
                                                        filename="reg_testing_comparison"
                                                        :loading="loadingPlot"
                                                        :show-svg-download="hasSvgAsset('testing', 'comparison', 'obs_pred') || hasSvgAsset('testing', 'comparison', 'comparison')"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'comparison', getPlotUrl('testing', 'comparison', 'obs_pred') ? 'obs_pred' : 'comparison')"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                            </el-tabs>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer v-else src="" :loading="loadingPlot" empty-title="No testing regression plot available" compact></plot-viewer>
                            </div>
                        </el-col>
                    </el-row>
                </template>

                <!-- CLASSIFICATION: INTERACTIVE CUTOFF EXPLORER -->
                <template v-else-if="classificationDisplayMode === 'cutoff'">
                    <el-card shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">Interactive Probability Cutoff Explorer</div>
                        <div v-if="cutoffModelOptions.length === 0">
                            <el-empty description="No threshold grid returned by backend for the selected models."></el-empty>
                        </div>
                        <template v-else>
                            <div class="cutoff-controls-row">
                                <el-select v-model="cutoffSplit" size="mini" style="width: 110px;">
                                    <el-option label="Testing" value="testing"></el-option>
                                    <el-option label="Training" value="training"></el-option>
                                </el-select>
                                <el-select v-model="cutoffModel" size="mini" style="width: 160px;">
                                    <el-option v-for="mk in cutoffModelOptions" :key="'cm-' + mk" :label="mk" :value="mk"></el-option>
                                </el-select>
                                <el-select v-if="cutoffClassOptions.length > 0" v-model="cutoffClass" size="mini" style="width: 150px;">
                                    <el-option v-for="ck in cutoffClassOptions" :key="'cc-' + ck" :label="ck" :value="ck"></el-option>
                                </el-select>
                                <div class="cutoff-preset-btns">
                                    <el-button size="mini" plain @click="applyCutoffPreset('default_050')">0.50 Default</el-button>
                                    <el-button size="mini" plain @click="applyCutoffPreset('youden')">Youden J</el-button>
                                    <el-button size="mini" plain @click="applyCutoffPreset('f1')">Max F1</el-button>
                                    <el-button size="mini" plain @click="applyCutoffPreset('sens90')">Sens &gt;= 90%</el-button>
                                    <el-button size="mini" plain @click="applyCutoffPreset('spec90')">Spec &gt;= 90%</el-button>
                                </div>
                            </div>

                            <div class="cutoff-slider-row">
                                <span class="slider-lbl">Decision Threshold: <strong>{{ Number(cutoffThreshold).toFixed(2) }}</strong></span>
                                <el-slider
                                    v-model="cutoffThreshold"
                                    :min="0.01"
                                    :max="0.99"
                                    :step="0.01"
                                    show-input
                                    input-size="mini"
                                    style="flex: 1;"
                                ></el-slider>
                            </div>

                            <div v-if="activeCutoffPoint" class="cutoff-result-layout">
                                <div class="confusion-matrix-2x2">
                                    <div class="cm-cell cm-hdr"></div>
                                    <div class="cm-cell cm-hdr">Actual Pos</div>
                                    <div class="cm-cell cm-hdr">Actual Neg</div>
                                    <div class="cm-cell cm-hdr">Pred Pos</div>
                                    <div class="cm-cell cm-tp">TP: {{ activeCutoffPoint.tp }}</div>
                                    <div class="cm-cell cm-fp">FP: {{ activeCutoffPoint.fp }}</div>
                                    <div class="cm-cell cm-hdr">Pred Neg</div>
                                    <div class="cm-cell cm-fn">FN: {{ activeCutoffPoint.fn }}</div>
                                    <div class="cm-cell cm-tn">TN: {{ activeCutoffPoint.tn }}</div>
                                </div>
                                <div class="cutoff-metric-grid">
                                    <div class="cm-metric-pill"><span>Sensitivity</span><strong>{{ formatEvalPct(activeCutoffPoint.sensitivity) }}</strong></div>
                                    <div class="cm-metric-pill"><span>Specificity</span><strong>{{ formatEvalPct(activeCutoffPoint.specificity) }}</strong></div>
                                    <div class="cm-metric-pill"><span>PPV</span><strong>{{ formatEvalPct(activeCutoffPoint.ppv) }}</strong></div>
                                    <div class="cm-metric-pill"><span>NPV</span><strong>{{ formatEvalPct(activeCutoffPoint.npv) }}</strong></div>
                                    <div class="cm-metric-pill"><span>F1 Score</span><strong>{{ formatEvalNum(activeCutoffPoint.f1, 3) }}</strong></div>
                                    <div class="cm-metric-pill"><span>Accuracy</span><strong>{{ formatEvalPct(activeCutoffPoint.accuracy) }}</strong></div>
                                    <div class="cm-metric-pill"><span>Balanced Acc</span><strong>{{ formatEvalPct(activeCutoffPoint.balancedAccuracy) }}</strong></div>
                                    <div class="cm-metric-pill"><span>Youden's J</span><strong>{{ formatEvalNum(activeCutoffPoint.youdenJ, 3) }}</strong></div>
                                </div>
                            </div>
                        </template>
                    </el-card>
                </template>

                <!-- CLASSIFICATION: PR CURVES MODE -->
                <template v-else-if="classificationDisplayMode === 'pr'">
                    <el-row :gutter="16" class="roc-eval-row">
                        <el-col v-if="showTrainingPanel" :xs="24" :lg="evalViewMode === 'side-by-side' ? 12 : 24">
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Training Evaluation: Precision-Recall Curves</div>
                                <template v-if="trainingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTraining" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in trainingModelKeys" :key="'pr_tr_' + modelKey" :label="modelKey" :name="modelKey">
                                            <plot-viewer
                                                v-if="getPlotUrl('training', 'pr_curves', modelKey)"
                                                :src="getPlotUrl('training', 'pr_curves', modelKey)"
                                                :title="'Training PR · ' + modelKey"
                                                :filename="'pr_training_' + modelKey"
                                                :loading="loadingPlot"
                                                :show-svg-download="hasSvgAsset('training', 'pr_curves', modelKey)"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                compact
                                                @rerender="redrawImage(true)"
                                                @download-svg="downloadPlotImage('training', 'pr_curves', modelKey)"
                                            ></plot-viewer>
                                            <plot-viewer
                                                v-if="getPlotUrl('training', 'pr_comparison', 'comparison')"
                                                :src="getPlotUrl('training', 'pr_comparison', 'comparison')"
                                                title="Training · PR Comparison"
                                                filename="pr_training_comparison"
                                                :loading="loadingPlot"
                                                :show-svg-download="hasSvgAsset('training', 'pr_comparison', 'comparison')"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                compact
                                                style="margin-top: 10px;"
                                                @rerender="redrawImage(true)"
                                                @download-svg="downloadPlotImage('training', 'pr_comparison', 'comparison')"
                                            ></plot-viewer>
                                            <el-empty v-if="!getPlotUrl('training', 'pr_curves', modelKey) && !getPlotUrl('training', 'pr_comparison', 'comparison')" description="No training PR curve available for this model."></el-empty>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer v-else src="" :loading="loadingPlot" empty-title="No training PR plots available" compact></plot-viewer>
                            </div>
                        </el-col>
                        <el-col v-if="showTestingPanel" :xs="24" :lg="evalViewMode === 'side-by-side' ? 12 : 24">
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Testing Evaluation: Precision-Recall Curves</div>
                                <template v-if="testingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTesting" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in testingModelKeys" :key="'pr_te_' + modelKey" :label="modelKey" :name="modelKey">
                                            <plot-viewer
                                                v-if="getPlotUrl('testing', 'pr_curves', modelKey)"
                                                :src="getPlotUrl('testing', 'pr_curves', modelKey)"
                                                :title="'Testing PR · ' + modelKey"
                                                :filename="'pr_testing_' + modelKey"
                                                :loading="loadingPlot"
                                                :show-svg-download="hasSvgAsset('testing', 'pr_curves', modelKey)"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                compact
                                                @rerender="redrawImage(true)"
                                                @download-svg="downloadPlotImage('testing', 'pr_curves', modelKey)"
                                            ></plot-viewer>
                                            <plot-viewer
                                                v-if="getPlotUrl('testing', 'pr_comparison', 'comparison')"
                                                :src="getPlotUrl('testing', 'pr_comparison', 'comparison')"
                                                title="Testing · PR Comparison"
                                                filename="pr_testing_comparison"
                                                :loading="loadingPlot"
                                                :show-svg-download="hasSvgAsset('testing', 'pr_comparison', 'comparison')"
                                                :cached="isPlotCached"
                                                :cached-at="plotCachedAt"
                                                compact
                                                style="margin-top: 10px;"
                                                @rerender="redrawImage(true)"
                                                @download-svg="downloadPlotImage('testing', 'pr_comparison', 'comparison')"
                                            ></plot-viewer>
                                            <el-empty v-if="!getPlotUrl('testing', 'pr_curves', modelKey) && !getPlotUrl('testing', 'pr_comparison', 'comparison')" description="No testing PR curve available for this model."></el-empty>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer v-else src="" :loading="loadingPlot" empty-title="No testing PR plots available" compact></plot-viewer>
                            </div>
                        </el-col>
                    </el-row>
                </template>

                <!-- CLASSIFICATION: ROC CURVES MODE (+ DELONG 95% CI TABLE) -->
                <template v-else>
                    <el-card v-if="delongRows.length > 0" shadow="never" class="mode-metrics-card">
                        <div slot="header" class="mode-metrics-header">DeLong 95% AUC Confidence Intervals</div>
                        <el-table :data="delongRows" size="mini" border stripe max-height="220" style="width: 100%;">
                            <el-table-column prop="split" label="Split" width="90"></el-table-column>
                            <el-table-column prop="model" label="Model" min-width="110"></el-table-column>
                            <el-table-column prop="classLabel" label="Class" min-width="100"></el-table-column>
                            <el-table-column label="AUC" width="85" align="center">
                                <template slot-scope="scope">{{ formatEvalNum(scope.row.auc, 3) }}</template>
                            </el-table-column>
                            <el-table-column label="95% DeLong CI" min-width="150" align="center">
                                <template slot-scope="scope">{{ scope.row.ciRange }}</template>
                            </el-table-column>
                            <el-table-column prop="countsLabel" label="Pos / Neg" width="110" align="center"></el-table-column>
                        </el-table>
                    </el-card>

                    <el-row :gutter="16" class="roc-eval-row">
                        <!-- Training Panel -->
                        <el-col
                            v-if="showTrainingPanel"
                            :xs="24"
                            :lg="evalViewMode === 'side-by-side' ? 12 : 24"
                        >
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Training Evaluation: ROC Curve Analysis</div>
                                <template v-if="trainingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTraining" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in trainingModelKeys" :key="'tr_' + modelKey" :label="modelKey" :name="modelKey">
                                            <el-tabs v-model="trainingTabsInner" tab-position="top" class="roc-inner-tabs">
                                                <el-tab-pane :disabled="!getPlotUrl('training', 'auc_roc', modelKey)" name="single">
                                                    <span slot="label" class="tab-label-inline"><i class="el-icon-data-line"></i> One-vs-All</span>
                                                    <plot-viewer
                                                        :src="getPlotUrl('training', 'auc_roc', modelKey)"
                                                        :title="'Training · ' + modelKey + ' (One-vs-All)'"
                                                        :filename="'roc_training_auc_roc_' + modelKey"
                                                        :loading="loadingPlot"
                                                        loading-text="Updating ROC curves..."
                                                        :show-svg-download="hasSvgAsset('training', 'auc_roc', modelKey)"
                                                        :resolve-svg="getSvgResolver('training', 'auc_roc', modelKey)"
                                                        stage="exploration"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @cancel="cancelPlotRequest"
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('training', 'auc_roc', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="isOneVsOneDisabled('training', modelKey)" name="multi">
                                                    <span slot="label" class="tab-label-inline"><i class="el-icon-share"></i> One-vs-One</span>
                                                    <plot-viewer
                                                        :src="getPlotUrl('training', 'auc_roc_multiclass', modelKey)"
                                                        :title="'Training · ' + modelKey + ' (One-vs-One)'"
                                                        :filename="'roc_training_auc_roc_multiclass_' + modelKey"
                                                        :loading="loadingPlot"
                                                        loading-text="Updating ROC curves..."
                                                        :show-svg-download="hasSvgAsset('training', 'auc_roc_multiclass', modelKey)"
                                                        :resolve-svg="getSvgResolver('training', 'auc_roc_multiclass', modelKey)"
                                                        stage="exploration"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        empty-title="One-vs-One unavailable"
                                                        empty-description="Available for multiclass outcomes with 3 or more classes."
                                                        compact
                                                        @cancel="cancelPlotRequest"
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('training', 'auc_roc_multiclass', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('training', 'comparison', 'comparison')" name="comparison">
                                                    <span slot="label" class="tab-label-inline"><i class="el-icon-s-data"></i> Comparison</span>
                                                    <plot-viewer
                                                        :src="getPlotUrl('training', 'comparison', 'comparison')"
                                                        title="Training · Model Comparison"
                                                        filename="roc_training_comparison"
                                                        :loading="loadingPlot"
                                                        loading-text="Updating ROC curves..."
                                                        :show-svg-download="hasSvgAsset('training', 'comparison', 'comparison')"
                                                        :resolve-svg="getSvgResolver('training', 'comparison', 'comparison')"
                                                        stage="exploration"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @cancel="cancelPlotRequest"
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('training', 'comparison', 'comparison')"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                            </el-tabs>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer
                                    v-else
                                    src=""
                                    :loading="loadingPlot"
                                    loading-text="Rendering training ROC..."
                                    empty-title="No training ROC plot available"
                                    empty-description="Training ROC curve could not be generated for the current selection."
                                    compact
                                    @cancel="cancelPlotRequest"
                                ></plot-viewer>
                            </div>
                        </el-col>

                        <!-- Testing Panel -->
                        <el-col
                            v-if="showTestingPanel"
                            :xs="24"
                            :lg="evalViewMode === 'side-by-side' ? 12 : 24"
                        >
                            <div class="roc-panel-card">
                                <div class="roc-section-title">Testing Evaluation: ROC Curve Analysis</div>
                                <template v-if="testingModelKeys.length > 0">
                                    <el-tabs v-model="activeTabTesting" class="roc-model-tabs">
                                        <el-tab-pane v-for="modelKey in testingModelKeys" :key="'te_' + modelKey" :label="modelKey" :name="modelKey">
                                            <el-tabs v-model="testingTabsInner" tab-position="top" class="roc-inner-tabs">
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'auc_roc', modelKey)" name="single">
                                                    <span slot="label" class="tab-label-inline"><i class="el-icon-data-line"></i> One-vs-All</span>
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'auc_roc', modelKey)"
                                                        :title="'Testing · ' + modelKey + ' (One-vs-All)'"
                                                        :filename="'roc_testing_auc_roc_' + modelKey"
                                                        :loading="loadingPlot"
                                                        loading-text="Updating ROC curves..."
                                                        :show-svg-download="hasSvgAsset('testing', 'auc_roc', modelKey)"
                                                        :resolve-svg="getSvgResolver('testing', 'auc_roc', modelKey)"
                                                        stage="exploration"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @cancel="cancelPlotRequest"
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'auc_roc', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="isOneVsOneDisabled('testing', modelKey)" name="multi">
                                                    <span slot="label" class="tab-label-inline"><i class="el-icon-share"></i> One-vs-One</span>
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'auc_roc_multiclass', modelKey)"
                                                        :title="'Testing · ' + modelKey + ' (One-vs-One)'"
                                                        :filename="'roc_testing_auc_roc_multiclass_' + modelKey"
                                                        :loading="loadingPlot"
                                                        loading-text="Updating ROC curves..."
                                                        :show-svg-download="hasSvgAsset('testing', 'auc_roc_multiclass', modelKey)"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        empty-title="One-vs-One unavailable"
                                                        empty-description="Available for multiclass outcomes with 3 or more classes."
                                                        compact
                                                        @cancel="cancelPlotRequest"
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'auc_roc_multiclass', modelKey)"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                                <el-tab-pane :disabled="!getPlotUrl('testing', 'comparison', 'comparison')" name="comparison">
                                                    <span slot="label" class="tab-label-inline"><i class="el-icon-s-data"></i> Comparison</span>
                                                    <plot-viewer
                                                        :src="getPlotUrl('testing', 'comparison', 'comparison')"
                                                        title="Testing · Model Comparison"
                                                        filename="roc_testing_comparison"
                                                        :loading="loadingPlot"
                                                        loading-text="Updating ROC curves..."
                                                        :show-svg-download="hasSvgAsset('testing', 'comparison', 'comparison')"
                                                        :resolve-svg="getSvgResolver('testing', 'comparison', 'comparison')"
                                                        stage="exploration"
                                                        :cached="isPlotCached"
                                                        :cached-at="plotCachedAt"
                                                        compact
                                                        @cancel="cancelPlotRequest"
                                                        @rerender="redrawImage(true)"
                                                        @download-svg="downloadPlotImage('testing', 'comparison', 'comparison')"
                                                    ></plot-viewer>
                                                </el-tab-pane>
                                            </el-tabs>
                                        </el-tab-pane>
                                    </el-tabs>
                                </template>
                                <plot-viewer
                                    v-else
                                    src=""
                                    :loading="loadingPlot"
                                    loading-text="Rendering testing ROC..."
                                    empty-title="No testing ROC plot available"
                                    empty-description="Testing ROC curve could not be generated for the current selection."
                                    compact
                                    @cancel="cancelPlotRequest"
                                ></plot-viewer>
                            </div>
                        </el-col>
                    </el-row>
                </template>

                <el-dialog title="ROC Curve Analysis" :visible.sync="showHelpDialog" width="600px">
                    <div class="help-dialog-content">
                        <p>
                            Receiver Operating Characteristic (ROC) curves are pivotal in evaluating the performance of binary classification models. By graphically representing the trade-off between the true positive rate (TPR) and the false positive rate (FPR) across various thresholds, ROC curves provide a nuanced understanding of a model's diagnostic ability. This analysis is split into two critical phases: Training and Testing.
                        </p>
                        <p>
                            <strong>Training Phase:</strong> The ROC curve for the training phase highlights the model's ability to correctly classify outcomes within the dataset it was trained on. It's a reflection of how well the model has learned from the training data. A curve closer to the top-left corner indicates a model with a good balance of sensitivity and specificity, suggesting effective learning.
                        </p>
                        <p>
                            <strong>Testing Phase:</strong> Conversely, the ROC curve for the testing phase assesses the model's performance on unseen data. This phase is crucial for understanding the model's generalization capability. An ROC curve maintaining proximity to the top-left corner in this phase confirms that the model not only learned well but also can effectively predict outcomes on new data.
                        </p>
                        <p>
                            <strong>How to Use ROC Curves:</strong> To effectively utilize ROC curves, consider both the Area Under the Curve (AUC) metric and the shape of the curve. The AUC provides a single value summarizing the overall performance of the model, with values closer to 1 indicating higher model accuracy. When comparing models, those with higher AUC values are generally preferred. However, depending on the specific application, you might prioritize sensitivity (TPR) over specificity (1 - FPR), or vice versa, and choose the model whose ROC curve better aligns with your operational requirements.
                        </p>
                        <p>
                            In summary, ROC curve analysis in both training and testing phases offers comprehensive insights into the model's capabilities, guiding the selection of the most suitable model for your needs. By examining these curves, data scientists and analysts can make informed decisions about model adjustments, improvements, and selections for predictive tasks.
                        </p>
                    </div>
                    <span slot="footer" class="dialog-footer">
                        <el-button @click="showHelpDialog = false">Close</el-button>
                    </span>
                </el-dialog>

                <el-dialog
                    :visible.sync="showDescribeDialog"
                    fullscreen
                    modal-append-to-body
                    lock-scroll
                    custom-class="full-dialog roc-full-dialog"
                    @close="cancelDescribeRequest"
                >
                    <template slot="title">
                        <span>Detailed Description (LLM Generated / Can hallucinate)</span>
                    </template>
                    <div
                        class="describe-dialog-body"
                        v-loading="describeLoading"
                        element-loading-text="Generating AI description for the active model..."
                    >
                        <div v-if="describeResult" class="description-content" v-html="renderedDescribeResult"></div>
                        <div v-else-if="describeError" class="loading-message">
                            <el-alert :title="describeError" type="error" show-icon :closable="false"></el-alert>
                        </div>
                        <div v-else class="loading-message">
                            <p>Analyzing active model ROC curves...</p>
                        </div>
                    </div>
                    <span slot="footer" class="dialog-footer">
                        <el-button :disabled="!describeResult" @click="copyToClipboard($event)">Copy</el-button>
                        <el-button @click="showDescribeDialog = false">Close</el-button>
                    </span>
                </el-dialog>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import axios from "axios";
import { fetchGraphModelSummaryMultiClass } from "@/api/plots";
import { openaiApi } from "@/api/backend";

import clipboard from "@/utils/clipboard";
import responsiveMixin from "@/utils/responsiveMixin";
import { debounce, normalizeArray } from "@/utils/helpers";
import { readSessionState, writeSessionState, replaceRouteQuery, parsePositiveInt, sanitizeScalarObject } from "@/utils/viewState";
import PlotViewer from "@/components/PlotViewer";
import { createBlobRegistry, downloadBase64Svg, isValidPlotPayload, stripBase64Prefix } from "@/utils/plotMedia";
import { withPlotCache } from "@/utils/plotCache";

var EXPLORATION_ROUTE_PATH = "/apps/supervised-learning/start-exploration";
var VALID_VIEW_MODES = ["training", "testing", "side-by-side"];
var VALID_INNER_TABS = ["single", "multi", "comparison"];
var DEFAULT_ROC_SETTINGS = {
    theme: "theme_bw",
    colorPalette: "Set1",
    aspect_ratio: 1,
    plot_size: 8,
    fontSize: 15,
    pointSize: 0.5,
    labelSize: 3.88,
    showCiRibbon: true,
    selectedOutcomeOptionsIDs: []
};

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
        .map(function (v) {
            return String(v);
        })
        .join(",");
}

function clampFinite(val, min, max, fallback) {
    if (typeof val !== "number" || !isFinite(val)) {
        return fallback;
    }
    if (val < min) {
        return min;
    }
    if (val > max) {
        return max;
    }
    return val;
}

import plotColorPalettes from "@/assets/plots/color_palettes.json";
import plotThemes from "@/assets/plots/themes.json";

import MarkdownIt from "markdown-it";
import markdownItAnchor from "markdown-it-anchor";

// Module-scope Markdown parser with html: false to prevent XSS injection from LLM output
var MD_PARSER = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: true
}).use(markdownItAnchor, {
    permalink: markdownItAnchor.permalink.headerLink()
});

var EMPTY_PLOT_URLS = Object.freeze({
    training: {},
    testing: {}
});

function buildAssetKey(section, kind, modelKey) {
    return section + "|" + kind + "|" + modelKey;
}

export default {
    name: "rocAnalysisTab",
    mixins: [responsiveMixin],
    components: {
        PlotViewer
    },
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
            default: function () {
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
            loadingPlot: false,
            plotErrorMessage: "",
            isPlotCached: false,
            plotCachedAt: 0,
            evalViewMode: "side-by-side",
            classificationDisplayMode: "roc",
            regressionInnerTab: "obs_pred",
            survivalInnerTab: "km_curve",

            activeTabTraining: "",
            activeTabTesting: "",

            testingTabsInner: "single",
            trainingTabsInner: "single",

            plotUrls: EMPTY_PLOT_URLS,
            svgAvailability: Object.freeze({}),
            trainingModelKeys: [],
            testingModelKeys: [],
            saveObjectHash: "",
            rawResponseData: null,

            cutoffSplit: "testing",
            cutoffModel: "",
            cutoffClass: "",
            cutoffThreshold: 0.5,

            selectedOptions: {
                theme: plotThemes,
                colorPalette: plotColorPalettes
            },
            settingsForm: {
                theme: "theme_bw",
                colorPalette: "Set1",
                aspect_ratio: 1,
                plot_size: 8,
                fontSize: 15,
                pointSize: 0.5,
                labelSize: 3.88,
                showCiRibbon: true,
                selectedOutcomeOptionsIDs: []
            },
            showHelpDialog: false,
            showDescribeDialog: false,
            describeLoading: false,
            describeError: "",
            describeResult: null
        };
    },
    computed: {
        resolvedPlotMode() {
            if (this.rawResponseData && this.rawResponseData.outcomeMode) {
                return String(this.rawResponseData.outcomeMode);
            }
            if (this.outcomeMode === "regression" || this.outcomeMode === "survival") {
                return this.outcomeMode;
            }
            return "classification";
        },
        delongRows() {
            if (!this.rawResponseData || !this.rawResponseData.delongCI || typeof this.rawResponseData.delongCI !== "object") {
                return [];
            }
            var rows = [];
            var ciObj = this.rawResponseData.delongCI;
            var splits = ["testing", "training"];
            for (var s = 0; s < splits.length; s++) {
                var splitName = splits[s];
                var sec = ciObj[splitName];
                if (!sec || typeof sec !== "object") {
                    continue;
                }
                var models = Object.keys(sec);
                for (var m = 0; m < models.length; m++) {
                    var mk = models[m];
                    var entry = sec[mk];
                    if (!entry || typeof entry !== "object") {
                        continue;
                    }
                    if (typeof entry.auc !== "undefined" && entry.auc !== null) {
                        rows.push({
                            split: splitName === "testing" ? "Testing" : "Training",
                            model: mk,
                            classLabel: "Overall",
                            auc: entry.auc,
                            ciRange: this.formatCiBracket(entry.lower95, entry.upper95),
                            countsLabel: entry.nPos != null && entry.nNeg != null ? String(entry.nPos) + " / " + String(entry.nNeg) : "-"
                        });
                    } else {
                        var subKeys = Object.keys(entry);
                        for (var k = 0; k < subKeys.length; k++) {
                            var sub = entry[subKeys[k]];
                            if (sub && typeof sub === "object" && typeof sub.auc !== "undefined") {
                                rows.push({
                                    split: splitName === "testing" ? "Testing" : "Training",
                                    model: mk,
                                    classLabel: subKeys[k],
                                    auc: sub.auc,
                                    ciRange: this.formatCiBracket(sub.lower95, sub.upper95),
                                    countsLabel: sub.nPos != null && sub.nNeg != null ? String(sub.nPos) + " / " + String(sub.nNeg) : "-"
                                });
                            }
                        }
                    }
                }
            }
            return rows;
        },
        regressionMetricsRows() {
            if (!this.rawResponseData || !this.rawResponseData.regressionMetrics || typeof this.rawResponseData.regressionMetrics !== "object") {
                return [];
            }
            var rm = this.rawResponseData.regressionMetrics;
            var rows = [];
            var splits = ["testing", "training"];
            for (var s = 0; s < splits.length; s++) {
                var sp = splits[s];
                var sec = rm[sp];
                if (!sec || typeof sec !== "object") {
                    continue;
                }
                var mKeys = Object.keys(sec);
                for (var i = 0; i < mKeys.length; i++) {
                    var mk = mKeys[i];
                    var entry = sec[mk];
                    if (entry && typeof entry === "object") {
                        rows.push(
                            Object.assign(
                                {
                                    split: sp === "testing" ? "Testing" : "Training",
                                    model: mk
                                },
                                entry
                            )
                        );
                    }
                }
            }
            return rows;
        },
        survivalMetricsRows() {
            if (!this.rawResponseData || !this.rawResponseData.survivalMetrics || typeof this.rawResponseData.survivalMetrics !== "object") {
                return [];
            }
            var sm = this.rawResponseData.survivalMetrics;
            var rows = [];
            var mKeys = Object.keys(sm);
            for (var i = 0; i < mKeys.length; i++) {
                var mk = mKeys[i];
                var entry = sm[mk];
                if (entry && typeof entry === "object") {
                    rows.push(
                        Object.assign(
                            {
                                model: mk
                            },
                            entry
                        )
                    );
                }
            }
            return rows;
        },
        cutoffModelOptions() {
            var te = this.rawResponseData && this.rawResponseData.thresholdExplorer ? this.rawResponseData.thresholdExplorer : null;
            var sec = te && te[this.cutoffSplit] ? te[this.cutoffSplit] : null;
            return sec && typeof sec === "object" ? Object.keys(sec) : [];
        },
        cutoffClassOptions() {
            var te = this.rawResponseData && this.rawResponseData.thresholdExplorer ? this.rawResponseData.thresholdExplorer : null;
            var sec = te && te[this.cutoffSplit] ? te[this.cutoffSplit] : null;
            var modelObj = sec && this.cutoffModel && sec[this.cutoffModel] ? sec[this.cutoffModel] : null;
            if (!modelObj || typeof modelObj !== "object" || modelObj.grid || modelObj.presets) {
                return [];
            }
            return normalizeArray(Object.keys(modelObj));
        },
        activeCutoffConfig() {
            var te = this.rawResponseData && this.rawResponseData.thresholdExplorer ? this.rawResponseData.thresholdExplorer : null;
            var sec = te && te[this.cutoffSplit] ? te[this.cutoffSplit] : null;
            var modelObj = sec && this.cutoffModel && sec[this.cutoffModel] ? sec[this.cutoffModel] : null;
            if (!modelObj) {
                return null;
            }
            if (normalizeArray(modelObj.grid).length > 0) {
                return modelObj;
            }
            var classOpts = normalizeArray(this.cutoffClassOptions);
            var cls = this.cutoffClass && modelObj[this.cutoffClass] ? this.cutoffClass : (classOpts[0] || "");
            return cls ? modelObj[cls] : null;
        },
        activeCutoffPoint() {
            var cfg = this.activeCutoffConfig;
            var grid = cfg ? normalizeArray(cfg.grid) : [];
            if (!cfg || grid.length === 0) {
                return null;
            }
            var target = Number(this.cutoffThreshold || 0.5);
            var best = grid[0];
            var bestDiff = Math.abs(Number(best.threshold) - target);
            for (var i = 1; i < grid.length; i++) {
                var diff = Math.abs(Number(grid[i].threshold) - target);
                if (diff < bestDiff) {
                    best = grid[i];
                    bestDiff = diff;
                }
            }
            return best;
        },
        showTrainingPanel() {
            return this.evalViewMode === "training" || this.evalViewMode === "side-by-side";
        },
        showTestingPanel() {
            return this.evalViewMode === "testing" || this.evalViewMode === "side-by-side";
        },
        hasAnyRenderedPlot() {
            return this.trainingModelKeys.length > 0 || this.testingModelKeys.length > 0;
        },
        renderedDescribeResult() {
            return this.describeResult ? MD_PARSER.render(String(this.describeResult)) : "";
        },
        effectiveQueueId() {
            var qdId = this.jobDetailsData && this.jobDetailsData.queueDetails ? this.jobDetailsData.queueDetails.id : null;
            var routeQid = this.$route && this.$route.query ? firstQueryScalar(this.$route.query.queue) : null;
            return parsePositiveInt(qdId) || parsePositiveInt(routeQid) || parsePositiveInt(this.$store.getters.pandoraExplorationSelectedQueueID) || 0;
        },
        selectedFeatureSetId: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedFeatureSetId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedFeatureSetId", value);
            },
        },
        selectedModelsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedModelId;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedModelId", value);
            },
        },
        selectedOutcomeOptions: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptions;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptions", value);
            },
        },
        selectedOutcomeOptionsIDs: {
            get() {
                return this.$store.getters.pandoraExplorationSelectedOutcomeOptionsIDs;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationSelectedOutcomeOptionsIDs", value);
            },
        },
        displayVariableImportance: {
            get() {
                return this.$store.getters.pandoraExplorationDisplayVariableImportance;
            },
            set(value) {
                this.$store.dispatch("setSimonExplorationDisplayVariableImportance", value);
            },
        },
    },
    created() {
        this._blobRegistry = createBlobRegistry();
        this._svgStore = Object.create(null);
        this._pngStore = Object.create(null);
        this._cancelSource = null;
        this._describeCancelSource = null;
        this._reqSeq = 0;
        this._isViewActive = Boolean(this.isActive);
        this._isDirty = false;
        this._isHydratingRoc = false;
        this._savedActiveTabTraining = "";
        this._savedActiveTabTesting = "";
        this._savedTrainingTabsInner = "single";
        this._savedTestingTabsInner = "single";
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastOutcomeSig = arraySig(this.selectedOutcomeOptionsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        this.evalViewMode = this.isNarrowDesktop ? "testing" : "side-by-side";

        this._debouncedPersist = debounce(() => {
            this.persistRocState();
        }, 150);

        this._debouncedFetch = debounce(() => {
            if (!this._isViewActive || this.isTabDisabled || this.selectedModelsIDs.length === 0) {
                this._isDirty = true;
                return;
            }
            this._isDirty = false;
            this.handleFetchSummaryPlots();
        }, 250);

        this.hydrateRocState(true);
    },
    mounted() {
        this._isViewActive = Boolean(this.isActive);
        this._lastModelsSig = arraySig(this.selectedModelsIDs);
        this._lastOutcomeSig = arraySig(this.selectedOutcomeOptionsIDs);
        this._lastSplitId = Number(this.selectedFeatureSetId) || 0;
        if (this.settingsForm.selectedOutcomeOptionsIDs.length === 0 && this.selectedOutcomeOptionsIDs.length > 0) {
            this._isHydratingRoc = true;
            this.settingsForm.selectedOutcomeOptionsIDs = this.selectedOutcomeOptionsIDs.slice();
            this.$nextTick(() => {
                this._isHydratingRoc = false;
            });
        }
        if (this.isTabDisabled === false && this._isViewActive) {
            this.syncViewRouteQuery();
        }
        if (this.isTabDisabled === false && this.selectedModelsIDs.length > 0) {
            if (this._isViewActive) {
                this.handleFetchSummaryPlots();
            } else {
                this._isDirty = true;
            }
        }
    },
    activated() {
        this._isViewActive = true;
        this.syncViewRouteQuery();
        if (this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length > 0) {
            this._isDirty = false;
            this.handleFetchSummaryPlots();
        }
    },
    deactivated() {
        this._isViewActive = false;
    },
    beforeDestroy() {
        if (this._debouncedPersist && typeof this._debouncedPersist.clear === "function") {
            this._debouncedPersist.clear();
        }
        if (this._debouncedFetch && typeof this._debouncedFetch.clear === "function") {
            this._debouncedFetch.clear();
        }
        this._reqSeq += 1;
        if (this._cancelSource) {
            this._cancelSource.cancel("Component destroyed");
            this._cancelSource = null;
        }
        this.cancelDescribeRequest();
        if (this._blobRegistry) {
            this._blobRegistry.revokeAll();
            this._blobRegistry = null;
        }
        this._svgStore = null;
        this._pngStore = null;
    },
    methods: {
        getStorageScope() {
            var qid = this.effectiveQueueId;
            var sid = parsePositiveInt(this.selectedFeatureSetId);
            if (!qid || !sid) {
                return "";
            }
            return "exp:q" + String(qid) + ":s" + String(sid) + ":roc";
        },
        syncViewRouteQuery() {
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
                    view: this.evalViewMode || "side-by-side",
                },
                {
                    view: "side-by-side",
                }
            );
        },
        hydrateRocState(includeUrlQuery) {
            this._isHydratingRoc = true;
            var scope = this.getStorageScope();
            var saved = scope ? readSessionState(scope, null) : null;
            var hasSaved = saved !== null && typeof saved === "object" && !Array.isArray(saved);

            var rawUrlView = includeUrlQuery && this.$route && this.$route.query ? firstQueryScalar(this.$route.query.view) : undefined;
            if (typeof rawUrlView === "string" && VALID_VIEW_MODES.indexOf(rawUrlView) !== -1) {
                this.evalViewMode = rawUrlView;
            } else if (hasSaved && typeof saved.evalViewMode === "string" && VALID_VIEW_MODES.indexOf(saved.evalViewMode) !== -1) {
                this.evalViewMode = saved.evalViewMode;
            } else {
                this.evalViewMode = this.isNarrowDesktop ? "testing" : "side-by-side";
            }

            var savedTr = hasSaved && typeof saved.activeTabTraining === "string" ? saved.activeTabTraining : "";
            var savedTe = hasSaved && typeof saved.activeTabTesting === "string" ? saved.activeTabTesting : "";
            var savedTrInner =
                hasSaved && typeof saved.trainingTabsInner === "string" && VALID_INNER_TABS.indexOf(saved.trainingTabsInner) !== -1
                    ? saved.trainingTabsInner
                    : "single";
            var savedTeInner =
                hasSaved && typeof saved.testingTabsInner === "string" && VALID_INNER_TABS.indexOf(saved.testingTabsInner) !== -1
                    ? saved.testingTabsInner
                    : "single";

            this._savedActiveTabTraining = savedTr;
            this._savedActiveTabTesting = savedTe;
            this._savedTrainingTabsInner = savedTrInner;
            this._savedTestingTabsInner = savedTeInner;
            this.activeTabTraining = savedTr;
            this.activeTabTesting = savedTe;
            this.trainingTabsInner = savedTrInner;
            this.testingTabsInner = savedTeInner;

            var fallbackOutcomes =
                Array.isArray(this.selectedOutcomeOptionsIDs) && this.selectedOutcomeOptionsIDs.length > 0
                    ? this.selectedOutcomeOptionsIDs.slice()
                    : [];
            var savedForm =
                hasSaved && saved.settingsForm && typeof saved.settingsForm === "object"
                    ? sanitizeScalarObject(saved.settingsForm, 60)
                    : {};
            var nextForm = Object.assign({}, DEFAULT_ROC_SETTINGS, {
                selectedOutcomeOptionsIDs: fallbackOutcomes,
            });
            if (typeof savedForm.theme === "string" && savedForm.theme.length > 0) {
                nextForm.theme = savedForm.theme;
            }
            if (typeof savedForm.colorPalette === "string" && savedForm.colorPalette.length > 0) {
                nextForm.colorPalette = savedForm.colorPalette;
            }
            nextForm.aspect_ratio = clampFinite(savedForm.aspect_ratio, 1, 4, DEFAULT_ROC_SETTINGS.aspect_ratio);
            nextForm.plot_size = clampFinite(savedForm.plot_size, 1, 48, DEFAULT_ROC_SETTINGS.plot_size);
            nextForm.fontSize = clampFinite(savedForm.fontSize, 8, 124, DEFAULT_ROC_SETTINGS.fontSize);
            nextForm.pointSize = clampFinite(savedForm.pointSize, 0.1, 12, DEFAULT_ROC_SETTINGS.pointSize);
            nextForm.labelSize = clampFinite(savedForm.labelSize, 0.1, 124, DEFAULT_ROC_SETTINGS.labelSize);
            nextForm.showCiRibbon = typeof savedForm.showCiRibbon === "boolean" ? savedForm.showCiRibbon : DEFAULT_ROC_SETTINGS.showCiRibbon;

            if (Array.isArray(savedForm.selectedOutcomeOptionsIDs) && savedForm.selectedOutcomeOptionsIDs.length > 0) {
                var validOptMap = Object.create(null);
                var opts = Array.isArray(this.selectedOutcomeOptions) ? this.selectedOutcomeOptions : [];
                for (var o = 0; o < opts.length; o++) {
                    if (opts[o] && typeof opts[o].id !== "undefined") {
                        validOptMap[String(Number(opts[o].id))] = opts[o].id;
                    }
                }
                var hasOpts = Object.keys(validOptMap).length > 0;
                var restoredOut = [];
                var seenOut = Object.create(null);
                for (var i = 0; i < savedForm.selectedOutcomeOptionsIDs.length; i++) {
                    var numId = Number(savedForm.selectedOutcomeOptionsIDs[i]);
                    if (!isFinite(numId) || numId < 0 || Math.floor(numId) !== numId) {
                        continue;
                    }
                    var k = String(numId);
                    if (seenOut[k]) {
                        continue;
                    }
                    if (!hasOpts || Object.prototype.hasOwnProperty.call(validOptMap, k)) {
                        seenOut[k] = true;
                        restoredOut.push(hasOpts ? validOptMap[k] : numId);
                    }
                }
                if (restoredOut.length > 0) {
                    nextForm.selectedOutcomeOptionsIDs = restoredOut;
                }
            }
            this.settingsForm = nextForm;
            this.$nextTick(() => {
                this._isHydratingRoc = false;
            });
        },
        persistRocState() {
            if (this._isHydratingRoc) {
                return;
            }
            var scope = this.getStorageScope();
            if (!scope) {
                return;
            }
            var cleanForm = sanitizeScalarObject(
                {
                    theme: this.settingsForm.theme,
                    colorPalette: this.settingsForm.colorPalette,
                    aspect_ratio: this.settingsForm.aspect_ratio,
                    plot_size: this.settingsForm.plot_size,
                    fontSize: this.settingsForm.fontSize,
                    pointSize: this.settingsForm.pointSize,
                    labelSize: this.settingsForm.labelSize,
                    showCiRibbon: Boolean(this.settingsForm.showCiRibbon),
                    selectedOutcomeOptionsIDs: Array.isArray(this.settingsForm.selectedOutcomeOptionsIDs)
                        ? this.settingsForm.selectedOutcomeOptionsIDs.slice()
                        : []
                },
                60
            );
            writeSessionState(scope, {
                evalViewMode: this.evalViewMode || "side-by-side",
                activeTabTraining: this._savedActiveTabTraining || "",
                activeTabTesting: this._savedActiveTabTesting || "",
                trainingTabsInner: this._savedTrainingTabsInner || "single",
                testingTabsInner: this._savedTestingTabsInner || "single",
                settingsForm: cleanForm
            });
        },
        resolveValidInnerTab(section, modelKey, desiredInner) {
            var candidate = VALID_INNER_TABS.indexOf(desiredInner) !== -1 ? desiredInner : "single";
            if (!modelKey) {
                return "single";
            }
            if (candidate === "multi" && this.isOneVsOneDisabled(section, modelKey)) {
                candidate = "single";
            } else if (candidate === "comparison" && !this.getPlotUrl(section, "comparison", "comparison")) {
                candidate = "single";
            }
            if (candidate === "single" && !this.getPlotUrl(section, "auc_roc", modelKey)) {
                if (this.getPlotUrl(section, "comparison", "comparison")) {
                    candidate = "comparison";
                } else if (!this.isOneVsOneDisabled(section, modelKey)) {
                    candidate = "multi";
                }
            }
            return candidate;
        },
        getPlotUrl(section, kind, modelKey) {
            var secObj = this.plotUrls && this.plotUrls[section];
            var kindObj = secObj && secObj[kind];
            return kindObj && kindObj[modelKey] ? kindObj[modelKey] : "";
        },
        hasSvgAsset(section, kind, modelKey) {
            return Boolean(this.svgAvailability && this.svgAvailability[buildAssetKey(section, kind, modelKey)]);
        },
        /** Aligned One-vs-One disable rule across both Training and Testing panels */
        isOneVsOneDisabled(section, modelKey) {
            // selectedOutcomeOptions includes "Overall" + class entries -> length <= 3 means binary outcome
            return this.selectedOutcomeOptions.length <= 3 || !this.getPlotUrl(section, "auc_roc_multiclass", modelKey);
        },
        clearPlotAssets() {
            if (this._blobRegistry) {
                this._blobRegistry.revokeAll();
            }
            this._svgStore = Object.create(null);
            this._pngStore = Object.create(null);
            this.plotUrls = EMPTY_PLOT_URLS;
            this.svgAvailability = Object.freeze({});
            this.trainingModelKeys = [];
            this.testingModelKeys = [];
            this.saveObjectHash = "";
            this.rawResponseData = null;
            this.isPlotCached = false;
            this.plotCachedAt = 0;
        },
        cancelPlotRequest() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                this._cancelSource.cancel("Cancelled by user");
                this._cancelSource = null;
            }
            this.loadingPlot = false;
            this.$message({
                type: "info",
                message: "Plot request cancelled. Note: the single-threaded R plot server may still finish the active job in the background.",
                duration: 5000,
            });
        },
        cancelDescribeRequest() {
            if (this._describeCancelSource) {
                this._describeCancelSource.cancel("Describe dialog closed");
                this._describeCancelSource = null;
            }
            this.describeLoading = false;
        },
        scheduleDirtyOrRefresh() {
            if (this.isTabDisabled || this.selectedModelsIDs.length === 0) {
                this._isDirty = false;
                this.clearPlotAssets();
                return;
            }
            if (!this._isViewActive) {
                this._isDirty = true;
                this._reqSeq += 1;
                if (this._cancelSource) {
                    this._cancelSource.cancel("Tab inactive");
                    this._cancelSource = null;
                }
                this.loadingPlot = false;
                return;
            }
            this._debouncedFetch();
        },
        copyToClipboard(event) {
            const textToCopy = this.describeResult || "";
            if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard
                    .writeText(textToCopy)
                    .then(() => {
                        this.$message({
                            message: "Description copied to clipboard!",
                            type: "success",
                        });
                    })
                    .catch((error) => {
                        console.error("Copy failed, falling back:", error);
                        clipboard(textToCopy, event);
                    });
            } else {
                clipboard(textToCopy, event);
            }
        },
        openDescribeDialog() {
            if (!this.hasAnyRenderedPlot || this.loadingPlot) {
                return;
            }
            this.describeResult = null;
            this.describeError = "";
            this.showDescribeDialog = true;
            this.describeOpenAI();
        },
        /** Collect ONLY the currently active model's PNG images from off-reactive _pngStore */
        collectActiveModelImages() {
            var images = [];
            var seen = Object.create(null);
            var addIfPresent = (section, kind, modelKey) => {
                if (!modelKey || !this._pngStore) {
                    return;
                }
                var k = buildAssetKey(section, kind, modelKey);
                var raw = this._pngStore[k];
                if (typeof raw === "string" && raw.length > 0 && !seen[k]) {
                    var clean = stripBase64Prefix(raw);
                    if (clean) {
                        seen[k] = true;
                        images.push(clean);
                    }
                }
            };

            var trKey = this.activeTabTraining;
            var teKey = this.activeTabTesting;

            if (trKey) {
                var trKind = this.trainingTabsInner === "multi" ? "auc_roc_multiclass" : this.trainingTabsInner === "comparison" ? "comparison" : "auc_roc";
                addIfPresent("training", trKind, trKind === "comparison" ? "comparison" : trKey);
                if (trKind !== "auc_roc") {
                    addIfPresent("training", "auc_roc", trKey);
                }
            }
            if (teKey) {
                var teKind = this.testingTabsInner === "multi" ? "auc_roc_multiclass" : this.testingTabsInner === "comparison" ? "comparison" : "auc_roc";
                addIfPresent("testing", teKind, teKind === "comparison" ? "comparison" : teKey);
                if (teKind !== "auc_roc") {
                    addIfPresent("testing", "auc_roc", teKey);
                }
            }
            return images;
        },
        describeOpenAI() {
            this.cancelDescribeRequest();
            var images = this.collectActiveModelImages();
            if (images.length === 0) {
                this.describeError = "No active ROC plot images are available to describe.";
                return;
            }

            var modelsList = this.jobDetailsData && Array.isArray(this.jobDetailsData.modelsList) ? this.jobDetailsData.modelsList : [];
            var activeModelName = this.activeTabTesting || this.activeTabTraining || "";
            var selectedModels = modelsList.filter((item) => this.selectedModelsIDs.indexOf(item.modelID) !== -1);
            var activeOnly = selectedModels.filter(function (item) {
                return item && item.modelName === activeModelName;
            });
            var targetModels = activeOnly.length > 0 ? activeOnly : selectedModels;

            var selOpts =
                this.jobDetailsData && this.jobDetailsData.queueDetails && this.jobDetailsData.queueDetails.selectedOptions
                    ? this.jobDetailsData.queueDetails.selectedOptions
                    : {};

            var selectedModelsText = "Model Building Details:\n";
            var preProcess = Array.isArray(selOpts.preProcess) ? selOpts.preProcess.join(", ") : selOpts.preProcess || "N/A";
            selectedModelsText += "- Preprocessing: " + preProcess + "\n";

            var partitionSplit = selOpts.partitionSplit || "N/A";
            selectedModelsText += "- Partition Split (Training/Testing): " + partitionSplit + "%\n";

            var outcome = Array.isArray(selOpts.outcome)
                ? selOpts.outcome
                      .map(function (item) {
                          return item.original;
                      })
                      .join(", ")
                : selOpts.outcome || "N/A";
            selectedModelsText += "- Outcome Column: " + outcome + "\n";
            if (activeModelName) {
                selectedModelsText += "- Active ROC Model Tab: " + activeModelName + "\n";
            }
            selectedModelsText += "\n---\n";

            var varImpList = Array.isArray(this.displayVariableImportance) ? this.displayVariableImportance : [];
            targetModels.forEach(function (model) {
                selectedModelsText += "Model ID: " + model.modelName + "\n";
                selectedModelsText += "Processing Time: " + (model.processing_time || "N/A") + " ms\n";
                selectedModelsText += "Training Time: " + (model.training_time || "N/A") + " ms\n";

                if (model.packageDetails && model.packageDetails.citations) {
                    selectedModelsText += "Citations:\n- " + model.packageDetails.citations + "\n";
                }

                if (model.performance && Object.keys(model.performance).length > 0) {
                    selectedModelsText += "Performance Metrics:\n";
                    Object.keys(model.performance).forEach(function (metricKey) {
                        selectedModelsText += "- " + metricKey + ": " + model.performance[metricKey] + "\n";
                    });
                }

                var topVariables = varImpList
                    .filter(function (variable) {
                        return variable.model_id === model.modelID;
                    })
                    .slice()
                    .sort(function (a, b) {
                        return a.rank - b.rank;
                    })
                    .slice(0, 10);

                if (topVariables.length > 0) {
                    selectedModelsText += "Top 10 Variable Importance for " + model.modelName + ":\n";
                    topVariables.forEach(function (variable) {
                        selectedModelsText += "- Feature: " + variable.original + ", Rank: " + variable.rank + ", Score: " + variable.score_perc + "%\n";
                    });
                }

                selectedModelsText += "\n---\n";
            });

            var source = axios.CancelToken.source();
            this._describeCancelSource = source;
            this.describeLoading = true;
            this.describeError = "";

            openaiApi({ type: "AUCROC", value: selectedModelsText, images: images }, { cancelToken: source.token })
                .then((response) => {
                    this._describeCancelSource = null;
                    this.describeLoading = false;
                    this.describeResult = response && response.data ? response.data.message : "";
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    this._describeCancelSource = null;
                    this.describeLoading = false;
                    this.describeError = this.$t("globals.errors.request_general");
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error",
                    });
                    console.error(error);
                });
        },
        redrawImage(forceRefresh) {
            if (this.isTabDisabled === false) {
                this.handleFetchSummaryPlots(forceRefresh === true);
            }
        },
        downloadRawData() {
            if (!this.saveObjectHash) {
                return;
            }
            const downloadLink =
                this.$store.getters.user_settings_server_address_plots +
                "/plots/general/download-saved-object?objectHash=" +
                encodeURIComponent(this.saveObjectHash);
            window.open(downloadLink, "_blank");
        },
        parseSectionPlots(sectionName, sectionObj, svgAvailMap) {
            var kindUrls = {
                auc_roc: {},
                auc_roc_multiclass: {},
                comparison: {},
                pr_curves: {},
                pr_comparison: {},
                obs_pred: {},
                residuals_pred: {},
                km_curve: {},
                hr_forest: {}
            };
            if (!sectionObj || typeof sectionObj !== "object") {
                return { urls: kindUrls, modelKeys: [] };
            }

            var kindNames = [
                "auc_roc",
                "auc_roc_multiclass",
                "comparison",
                "pr_curves",
                "pr_comparison",
                "obs_pred",
                "residuals_pred",
                "km_curve",
                "hr_forest"
            ];
            for (var k = 0; k < kindNames.length; k++) {
                var baseKind = kindNames[k];
                var svgGroup = sectionObj[baseKind];
                var pngGroup = sectionObj[baseKind + "_png"];

                if (svgGroup && typeof svgGroup === "object") {
                    var svgKeys = Object.keys(svgGroup);
                    for (var s = 0; s < svgKeys.length; s++) {
                        var sk = svgKeys[s];
                        var svgVal = svgGroup[sk];
                        if (typeof svgVal === "string" && isValidPlotPayload(svgVal)) {
                            var aKey = buildAssetKey(sectionName, baseKind, sk);
                            this._svgStore[aKey] = svgVal;
                            svgAvailMap[aKey] = true;
                        }
                    }
                }

                if (pngGroup && typeof pngGroup === "object") {
                    var pngKeys = Object.keys(pngGroup);
                    for (var p = 0; p < pngKeys.length; p++) {
                        var pk = pngKeys[p];
                        var pngVal = pngGroup[pk];
                        if (typeof pngVal === "string" && isValidPlotPayload(pngVal)) {
                            var pKey = buildAssetKey(sectionName, baseKind, pk);
                            this._pngStore[pKey] = pngVal;
                            kindUrls[baseKind][pk] = this._blobRegistry.fromBase64(pngVal, "image/png");
                        }
                    }
                }

                // Fallback to SVG Blob URL if PNG is absent but SVG is valid
                if (svgGroup && typeof svgGroup === "object") {
                    var fallbackKeys = Object.keys(svgGroup);
                    for (var f = 0; f < fallbackKeys.length; f++) {
                        var fk = fallbackKeys[f];
                        if (!kindUrls[baseKind][fk] && this._svgStore[buildAssetKey(sectionName, baseKind, fk)]) {
                            kindUrls[baseKind][fk] = this._blobRegistry.fromBase64(this._svgStore[buildAssetKey(sectionName, baseKind, fk)], "image/svg+xml");
                        }
                    }
                }
            }

            var modelKeySet = Object.create(null);
            var modelKeys = [];
            var pushKeys = function (obj) {
                if (!obj || typeof obj !== "object") {
                    return;
                }
                var ks = Object.keys(obj);
                for (var i = 0; i < ks.length; i++) {
                    if (!modelKeySet[ks[i]]) {
                        modelKeySet[ks[i]] = true;
                        modelKeys.push(ks[i]);
                    }
                }
            };
            pushKeys(kindUrls.auc_roc);
            pushKeys(kindUrls.auc_roc_multiclass);
            pushKeys(kindUrls.pr_curves);
            pushKeys(kindUrls.obs_pred);
            pushKeys(kindUrls.residuals_pred);
            pushKeys(kindUrls.km_curve);
            pushKeys(kindUrls.hr_forest);
            if (modelKeys.length === 0 && (kindUrls.comparison.comparison || kindUrls.comparison.obs_pred || kindUrls.comparison.km_curve || kindUrls.pr_comparison.comparison)) {
                modelKeys.push("comparison");
            }

            return { urls: kindUrls, modelKeys: modelKeys };
        },
        handleFetchSummaryPlots(forceRefresh) {
            if (!this.selectedFeatureSetId || !Array.isArray(this.selectedModelsIDs) || this.selectedModelsIDs.length === 0) {
                return;
            }
            if (this._cancelSource) {
                this._cancelSource.cancel("Superseded ROC plot request");
            }
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqSeq = this._reqSeq + 1;
            this._reqSeq = reqSeq;

            this.loadingPlot = true;
            this.plotErrorMessage = "";

            var shouldForce = forceRefresh === true;
            var query = {
                resampleID: this.selectedFeatureSetId,
                modelsIDs: JSON.stringify(this.selectedModelsIDs),
                settings: Object.assign({}, this.settingsForm, {
                    showCiRibbon: Boolean(this.settingsForm.showCiRibbon),
                    selectedOutcomeOptionsIDs: Array.isArray(this.settingsForm.selectedOutcomeOptionsIDs)
                        ? this.settingsForm.selectedOutcomeOptionsIDs.slice()
                        : []
                })
            };
            var requestQuery = shouldForce
                ? Object.assign({}, query, {
                    forceRefresh: true,
                    settings: Object.assign({}, query.settings, { forceRefresh: true })
                })
                : query;
            var userId = this.$store && this.$store.getters ? this.$store.getters.user_id : undefined;

            withPlotCache(
                "/plots/model-summary/render-plot/multi-class",
                query,
                function() {
                    return fetchGraphModelSummaryMultiClass(requestQuery, { cancelToken: source.token });
                },
                { forceRefresh: shouldForce, userId: userId }
            )
                .then((result) => {
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    var response = result && result.response ? result.response : result;
                    var wasCached = Boolean(result && result.cached);
                    var cachedAt = result && typeof result.cachedAt === "number" ? result.cachedAt : 0;
                    var respData = response && response.data ? response.data.message : null;

                    // Snapshot preferred model & inner sub-tabs BEFORE clearing plot assets
                    var desiredTr = this.activeTabTraining || this._savedActiveTabTraining || "";
                    var desiredTe = this.activeTabTesting || this._savedActiveTabTesting || "";
                    var desiredTrInner = this.trainingTabsInner || this._savedTrainingTabsInner || "single";
                    var desiredTeInner = this.testingTabsInner || this._savedTestingTabsInner || "single";

                    // Clear stale model keys & revoke old Blob URLs before populating new response
                    this.clearPlotAssets();

                    var svgAvailMap = {};
                    if (respData && typeof respData === "object") {
                        this.rawResponseData = respData;
                        var trParsed = this.parseSectionPlots("training", respData.training, svgAvailMap);
                        var teParsed = this.parseSectionPlots("testing", respData.testing, svgAvailMap);

                        this.plotUrls = Object.freeze({
                            training: Object.freeze(trParsed.urls),
                            testing: Object.freeze(teParsed.urls)
                        });
                        this.svgAvailability = Object.freeze(svgAvailMap);
                        this.trainingModelKeys = trParsed.modelKeys;
                        this.testingModelKeys = teParsed.modelKeys;
                        this.saveObjectHash =
                            typeof respData.saveObjectHash === "string" && respData.saveObjectHash.length > 0 ? respData.saveObjectHash : "";
                        this.isPlotCached = wasCached && (trParsed.modelKeys.length > 0 || teParsed.modelKeys.length > 0);
                        this.plotCachedAt = this.isPlotCached ? cachedAt : 0;

                        this.activeTabTraining =
                            desiredTr && trParsed.modelKeys.indexOf(desiredTr) !== -1
                                ? desiredTr
                                : trParsed.modelKeys[0] || "";
                        this.activeTabTesting =
                            desiredTe && teParsed.modelKeys.indexOf(desiredTe) !== -1
                                ? desiredTe
                                : teParsed.modelKeys[0] || "";

                        // Restore active inner sub-tab when valid and never leave it stuck on a disabled pane
                        this.trainingTabsInner = this.resolveValidInnerTab("training", this.activeTabTraining, desiredTrInner);
                        this.testingTabsInner = this.resolveValidInnerTab("testing", this.activeTabTesting, desiredTeInner);
                        if (this.activeTabTraining) {
                            this._savedActiveTabTraining = this.activeTabTraining;
                        }
                        if (this.activeTabTesting) {
                            this._savedActiveTabTesting = this.activeTabTesting;
                        }
                        this._savedTrainingTabsInner = this.trainingTabsInner;
                        this._savedTestingTabsInner = this.testingTabsInner;
                        this.persistRocState();

                        // Initialize interactive cutoff explorer defaults when present
                        this.syncCutoffDefaults();

                        if (trParsed.modelKeys.length === 0 && teParsed.modelKeys.length === 0) {
                            this.plotErrorMessage = "No evaluation plots could be generated for the selected models.";
                        }
                    } else {
                        this.plotErrorMessage = "No evaluation plot data returned by the server.";
                    }

                    this.loadingPlot = false;
                })
                .catch((error) => {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (reqSeq !== this._reqSeq) {
                        return;
                    }
                    this._cancelSource = null;
                    this.plotErrorMessage = this.$t("globals.errors.request_general");
                    this.$message({
                        message: this.$t("globals.errors.request_general"),
                        type: "error"
                    });
                    console.log(error);
                    this.loadingPlot = false;
                });
        },
        getSvgResolver(section, kind, modelKey) {
            var self = this;
            var key = buildAssetKey(section, kind, modelKey);
            if (!this._svgResolvers) {
                this._svgResolvers = Object.create(null);
            }
            if (!this._svgResolvers[key]) {
                this._svgResolvers[key] = function () {
                    return self._svgStore ? self._svgStore[key] || "" : "";
                };
            }
            return this._svgResolvers[key];
        },
        downloadPlotImage(section, kind, modelKey) {
            if (!this._svgStore) {
                return;
            }
            var svgB64 = this._svgStore[buildAssetKey(section, kind, modelKey)];
            if (!svgB64) {
                return;
            }
            var fileName = this.$options.name + "_" + section + "_" + kind + "_" + modelKey + ".svg";
            var ok = downloadBase64Svg(svgB64, fileName);
            if (!ok) {
                this.$message.error("Unable to export SVG file.");
            }
        },
        syncCutoffDefaults() {
            var models = this.cutoffModelOptions;
            if (models.length === 0 && this.cutoffSplit === "testing") {
                this.cutoffSplit = "training";
                models = this.cutoffModelOptions;
            }
            if (models.length > 0 && models.indexOf(this.cutoffModel) === -1) {
                this.cutoffModel = models[0];
            }
            var classes = this.cutoffClassOptions;
            if (classes.length > 0 && classes.indexOf(this.cutoffClass) === -1) {
                this.cutoffClass = classes[0];
            }
        },
        applyCutoffPreset(presetKey) {
            var cfg = this.activeCutoffConfig;
            if (!cfg) {
                return;
            }
            var presets = cfg.presets || {};
            var target = presets[presetKey];
            if (typeof target === "number" && !isNaN(target)) {
                this.cutoffThreshold = Number(target.toFixed(2));
            } else if (target && typeof target === "object" && typeof target.threshold === "number") {
                this.cutoffThreshold = Number(target.threshold.toFixed(2));
            } else if (presetKey === "default_050") {
                this.cutoffThreshold = 0.5;
            }
        },
        formatCiBracket(lo, hi) {
            if (lo === null || typeof lo === "undefined" || hi === null || typeof hi === "undefined") {
                return "-";
            }
            if (isNaN(Number(lo)) || isNaN(Number(hi))) {
                return "-";
            }
            return "[" + Number(lo).toFixed(3) + ", " + Number(hi).toFixed(3) + "]";
        },
        formatEvalNum(val, decimals) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            return Number(val).toFixed(decimals || 3);
        },
        formatEvalPct(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var n = Number(val);
            return (n <= 1 ? n * 100 : n).toFixed(1) + "%";
        },
        formatEvalP(val) {
            if (val === null || typeof val === "undefined" || val === "" || isNaN(Number(val))) {
                return "-";
            }
            var n = Number(val);
            if (n < 0.0001) {
                return n.toExponential(2);
            }
            return n.toFixed(4);
        },
        formatHrCi(row) {
            if (!row || typeof row.hazardRatio !== "number" || isNaN(row.hazardRatio)) {
                return "-";
            }
            var base = row.hazardRatio.toFixed(2);
            if (typeof row.hrLower95 === "number" && typeof row.hrUpper95 === "number" && !isNaN(row.hrLower95) && !isNaN(row.hrUpper95)) {
                return base + " (" + row.hrLower95.toFixed(2) + " - " + row.hrUpper95.toFixed(2) + ")";
            }
            return base;
        }
    },
    watch: {
        isActive(active) {
            this._isViewActive = Boolean(active);
            if (active) {
                this.syncViewRouteQuery();
            }
            if (active && this._isDirty && !this.isTabDisabled && this.selectedModelsIDs.length > 0) {
                this._isDirty = false;
                this.handleFetchSummaryPlots();
            }
        },
        evalViewMode() {
            if (!this._isHydratingRoc) {
                this.persistRocState();
                this.syncViewRouteQuery();
            }
        },
        activeTabTraining(val) {
            if (this._isHydratingRoc) {
                return;
            }
            if (typeof val === "string" && val && this.trainingModelKeys.indexOf(val) !== -1) {
                this._savedActiveTabTraining = val;
                this.persistRocState();
            }
        },
        activeTabTesting(val) {
            if (this._isHydratingRoc) {
                return;
            }
            if (typeof val === "string" && val && this.testingModelKeys.indexOf(val) !== -1) {
                this._savedActiveTabTesting = val;
                this.persistRocState();
            }
        },
        trainingTabsInner(val) {
            if (this._isHydratingRoc) {
                return;
            }
            if (typeof val === "string" && VALID_INNER_TABS.indexOf(val) !== -1) {
                this._savedTrainingTabsInner = val;
                this.persistRocState();
            }
        },
        testingTabsInner(val) {
            if (this._isHydratingRoc) {
                return;
            }
            if (typeof val === "string" && VALID_INNER_TABS.indexOf(val) !== -1) {
                this._savedTestingTabsInner = val;
                this.persistRocState();
            }
        },
        settingsForm: {
            deep: true,
            handler() {
                if (!this._isHydratingRoc && this._debouncedPersist) {
                    this._debouncedPersist();
                }
            }
        },
        cutoffSplit() {
            this.syncCutoffDefaults();
        },
        cutoffModel() {
            this.syncCutoffDefaults();
        },
        /** Watch for model selection change (gated by active-tab dirty flag + 250ms debounce) */
        selectedModelsIDs(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastModelsSig) {
                return;
            }
            this._lastModelsSig = nextSig;
            this.scheduleDirtyOrRefresh();
        },
        selectedFeatureSetId(newVal) {
            var nextSplit = Number(newVal) || 0;
            if (nextSplit === this._lastSplitId) {
                return;
            }
            this._lastSplitId = nextSplit;
            this.hydrateRocState(false);
            this.syncViewRouteQuery();
            this.scheduleDirtyOrRefresh();
        },
        selectedOutcomeOptionsIDs(newVal) {
            var nextSig = arraySig(newVal);
            if (nextSig === this._lastOutcomeSig) {
                return;
            }
            this._lastOutcomeSig = nextSig;
            this.settingsForm.selectedOutcomeOptionsIDs = Array.isArray(newVal) && newVal.length > 0 ? newVal.slice() : [0];
            this.persistRocState();
            this.scheduleDirtyOrRefresh();
        },
        /** Once tab is enabled lets load the data */
        isTabDisabled(newVal) {
            if (newVal === false) {
                this.syncViewRouteQuery();
                this.scheduleDirtyOrRefresh();
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.roc-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    margin-bottom: 12px;
    padding: 8px 10px;
    background-color: #f8fafc;
    border: 1px solid #e6e8f0;
    border-radius: 6px;

    .roc-view-switcher {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .toolbar-label {
        font-size: 12px;
        font-weight: 600;
        color: #475569;
    }

    .roc-toolbar-actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }
}

.roc-eval-row {
    > .el-col {
        margin-bottom: 16px;
    }
}

.roc-panel-card {
    background-color: #ffffff;
    border: 1px solid #e6e8f0;
    border-radius: 6px;
    padding: 10px 12px 12px;
    text-align: left;
}

.roc-section-title {
    padding-bottom: 6px;
    font-size: 13.5px;
    font-weight: 600;
    color: #2c2e3e;
    border-bottom: 1px solid #eef0f6;
    margin-bottom: 6px;
}

.roc-model-tabs {
    /deep/ > .el-tabs__header {
        margin-bottom: 8px;
    }
}

.roc-inner-tabs {
    /deep/ > .el-tabs__header {
        margin-bottom: 10px;
    }
}

.tab-label-inline {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12.5px;
}

.help-dialog-content {
    text-align: left;
    font-size: 15px;
    line-height: 1.55;
    word-break: break-word;
}

.describe-dialog-body {
    min-height: 260px;
}

.loading-message {
    text-align: center;
    padding: 32px 16px;
    font-size: 14px;
    color: #6b7280;
}

.mode-metrics-card {
    margin-bottom: 14px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
}

.mode-metrics-header {
    font-size: 13.5px;
    font-weight: 600;
    color: #1e293b;
}

.cutoff-controls-row,
.cutoff-preset-btns,
.cutoff-slider-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
}

.slider-lbl {
    font-size: 12.5px;
    color: #334155;
    min-width: 175px;
}

.cutoff-result-layout {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 16px;
}

.cutoff-metric-grid {
    flex: 1 1 280px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
    gap: 8px;
}

.cm-metric-pill {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;

    span {
        font-size: 11px;
        color: #64748b;
    }

    strong {
        font-size: 14px;
        color: #0f172a;
    }
}
</style>
<style rel="stylesheet/scss" lang="scss">
.roc-full-dialog {
    color: #000;
    background-color: #fff;
    padding: 16px;

    .description-content {
        text-align: left;
        font-size: 1.05em;
        line-height: 1.6;
        max-height: 78vh;
        overflow-y: auto;
        overflow-x: auto;
        word-break: break-word;
        padding: 12px;
        color: #333;

        pre,
        code,
        table {
            max-width: 100%;
            overflow-x: auto;
        }
    }
}

@media only screen and (max-width: 767px) {
    .roc-full-dialog {
        padding: 8px;

        .description-content {
            font-size: 0.95em;
            padding: 8px;
        }
    }
}
</style>
