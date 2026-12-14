<template>
    <div class="bva-root">
        <div class="bva-card bva-control-card">
            <div class="bva-header">
                <div class="bva-title-block">
                    <h3 class="bva-title">{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.title") }}</h3>
                    <p class="bva-subtitle">
                        {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.subtitle") }}
                    </p>
                </div>
                <el-tag v-if="activePreProcess.length > 0" size="mini" type="info" class="bva-pp-tag">
                    {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.preprocess_tag", { methods: activePreProcess.join(", ") }) }}
                </el-tag>
            </div>

            <el-collapse v-model="helpOpen" class="pandora-help-collapse">
                <el-collapse-item name="guide">
                    <template slot="title">
                        <i class="el-icon-info pandora-help-collapse-icon" aria-hidden="true"></i>
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.help.title") }}</span>
                    </template>
                    <p>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.help.intro") }}</p>
                    <ul>
                        <li>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.help.pvca") }}</li>
                        <li>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.help.permanova") }}</li>
                        <li>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.help.exploratory_caveat") }}</li>
                        <li>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.help.confounding") }}</li>
                    </ul>
                </el-collapse-item>
            </el-collapse>

            <div class="bva-controls-grid">
                <div class="bva-field bva-field-wide">
                    <label class="bva-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.factors_label") }} <span class="bva-req">*</span></span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.factors_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.factors_tooltip')"
                            placement="top"
                        />
                    </label>
                    <el-select
                        v-model="selectedFactors"
                        size="small"
                        multiple
                        :multiple-limit="8"
                        collapse-tags
                        filterable
                        clearable
                        :placeholder="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.factors_placeholder')"
                        class="bva-full-control"
                    >
                        <el-option
                            v-for="col in factorCandidateColumns"
                            :key="'bva-fac-' + col.value"
                            :label="col.label"
                            :value="col.value"
                        >
                            <span class="bva-opt-name">{{ col.label }}</span>
                            <span v-if="col.metaBadge" class="bva-opt-meta">{{ col.metaBadge }}</span>
                        </el-option>
                    </el-select>
                </div>

                <div class="bva-field">
                    <label class="bva-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.batch_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.batch_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.batch_tooltip')"
                            placement="top"
                        />
                    </label>
                    <el-select
                        v-model="batchColumn"
                        size="small"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.batch_placeholder')"
                        class="bva-full-control"
                        @change="handleBatchChange"
                    >
                        <el-option
                            v-for="col in batchCandidateColumns"
                            :key="'bva-bat-' + col.value"
                            :label="col.label"
                            :value="col.value"
                            :disabled="col.value === outcomeColumn"
                        >
                            <span class="bva-opt-name">{{ col.label }}</span>
                            <span v-if="col.metaBadge" class="bva-opt-meta">{{ col.metaBadge }}</span>
                        </el-option>
                    </el-select>
                </div>

                <div class="bva-field">
                    <label class="bva-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.outcome_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.outcome_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.outcome_tooltip')"
                            placement="top"
                        />
                    </label>
                    <el-select
                        v-model="outcomeColumn"
                        size="small"
                        filterable
                        clearable
                        :placeholder="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.outcome_placeholder')"
                        class="bva-full-control"
                        @change="handleOutcomeChange"
                    >
                        <el-option
                            v-for="col in factorCandidateColumns"
                            :key="'bva-out-' + col.value"
                            :label="col.label"
                            :value="col.value"
                            :disabled="col.value === batchColumn"
                        >
                            <span class="bva-opt-name">{{ col.label }}</span>
                            <span v-if="col.metaBadge" class="bva-opt-meta">{{ col.metaBadge }}</span>
                        </el-option>
                    </el-select>
                </div>

                <div class="bva-field">
                    <label class="bva-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.preview_method_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.preview_method_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.preview_method_tooltip')"
                            :max-width="340"
                            placement="top"
                        />
                    </label>
                    <el-select v-model="previewMethod" size="small" class="bva-full-control">
                        <el-option
                            v-for="opt in methodOptions"
                            :key="'bva-meth-' + opt.value"
                            :label="opt.label"
                            :value="opt.value"
                        />
                    </el-select>
                </div>

                <div class="bva-field">
                    <label class="bva-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.permanova_perms_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.permanova_perms_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.permanova_perms_tooltip')"
                            placement="top"
                        />
                    </label>
                    <el-radio-group v-model="permutations" size="mini" class="bva-perm-group">
                        <el-radio-button :label="99">99</el-radio-button>
                        <el-radio-button :label="199">199</el-radio-button>
                        <el-radio-button :label="499">499</el-radio-button>
                    </el-radio-group>
                </div>
            </div>

            <div class="bva-actions-row">
                <el-button
                    type="primary"
                    size="small"
                    icon="el-icon-s-data"
                    :loading="loading"
                    :disabled="!canRunAudit"
                    @click="runAudit"
                >
                    {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.run_audit") }}
                </el-button>
                <el-button
                    v-if="batchColumn"
                    type="success"
                    size="small"
                    plain
                    :disabled="!fileId"
                    @click="openInSimon"
                >
                    {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.open_in_simon") }}
                </el-button>
            </div>

            <pandora-recovery-card
                v-if="errorObj || errorMessage"
                key="bva-error-alert"
                :error="errorObj || errorMessage"
                :context="bvaRecoveryContext"
                :compact="true"
                :dismissible="true"
                class="bva-alert-gap"
                @dismiss="clearAuditError"
                @action="handleRecoveryAction"
            />
        </div>

        <div v-if="!result && !loading" key="bva-empty-state" class="bva-empty-card">
            <i class="el-icon-s-operation bva-empty-icon"></i>
            <div class="bva-empty-title">{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.empty.title") }}</div>
            <div class="bva-empty-text">
                {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.empty.description", { action: $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.run_audit") }) }}
            </div>
        </div>

        <template v-if="result">
            <el-alert
                v-if="result.exploratoryDisclaimer"
                key="bva-disclaimer"
                :title="result.exploratoryDisclaimer"
                type="info"
                show-icon
                :closable="false"
            />

            <el-alert
                v-if="result.batchOutcomeConfounded || result.severeConfounding"
                key="bva-confound-banner"
                :title="confoundingAlertTitle"
                :description="confoundingAlertDescription"
                :type="result.batchOutcomeConfounded ? 'error' : 'warning'"
                show-icon
                :closable="false"
            />

            <div class="bva-kpi-grid">
                <div class="bva-kpi-card">
                    <div class="bva-kpi-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.batch_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.batch_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.batch_tooltip')"
                            placement="top"
                        />
                    </div>
                    <div class="bva-kpi-value">{{ batchKpiValue }}</div>
                    <div class="bva-kpi-sub">{{ batchKpiSub }}</div>
                </div>
                <div class="bva-kpi-card">
                    <div class="bva-kpi-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.outcome_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.outcome_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.outcome_tooltip')"
                            placement="top"
                        />
                    </div>
                    <div class="bva-kpi-value">{{ outcomeKpiValue }}</div>
                    <div class="bva-kpi-sub">{{ outcomeKpiSub }}</div>
                </div>
                <div class="bva-kpi-card">
                    <div class="bva-kpi-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.residual_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.residual_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.residual_tooltip')"
                            placement="top"
                        />
                    </div>
                    <div class="bva-kpi-value">{{ residualKpiValue }}</div>
                    <div class="bva-kpi-sub">{{ residualKpiSub }}</div>
                </div>
                <div class="bva-kpi-card" :class="confoundingKpiClass">
                    <div class="bva-kpi-label bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.confounding_label") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.confounding_label')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.confounding_tooltip')"
                            placement="top"
                        />
                    </div>
                    <div class="bva-kpi-value">{{ confoundingRiskLabel }}</div>
                    <div class="bva-kpi-sub">{{ confoundingKpiSub }}</div>
                </div>
            </div>

            <div class="bva-card">
                <div class="bva-section-toolbar">
                    <div class="bva-section-head">
                        <h4 class="bva-section-title bva-label-with-help">
                            <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.title") }}</span>
                            <help-tooltip
                                :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.title')"
                                :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.tooltip')"
                                placement="top"
                            />
                        </h4>
                        <span class="bva-section-sub">
                            {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.subtitle", { pcs: pvcaBefore.pcsRetained || 0, cumVar: formatNum(pvcaBefore.cumulativeVariancePct, 1), rows: pvcaBefore.nCompleteRows || 0, varianceType: varianceTypeLabel }) }}
                        </span>
                    </div>
                    <div class="bva-toolbar-actions">
                        <el-button size="mini" plain icon="el-icon-download" @click="downloadPvcaSvg">
                            {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.svg") }}
                        </el-button>
                        <el-button
                            size="mini"
                            :type="isPvcaPinned ? 'primary' : 'default'"
                            :plain="!isPvcaPinned"
                            :icon="isPvcaPinned ? 'el-icon-check' : 'el-icon-paperclip'"
                            @click="togglePinPvca"
                        >
                            {{ isPvcaPinned ? $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.pinned") : $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.pin") }}
                        </el-button>
                    </div>
                </div>

                <div key="bva-pvca-chart-wrap" class="bva-pvca-wrap">
                    <div
                        ref="pvcaChart"
                        class="bva-pvca-box"
                        :class="{ 'is-single': !result.pvcaAfter }"
                    ></div>
                </div>
            </div>

            <div v-if="hasPcaComparison" key="bva-pca-compare-card" class="bva-card">
                <div class="bva-section-toolbar">
                    <div class="bva-section-head">
                        <h4 class="bva-section-title">
                            {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.title", { method: activeMethodLabel }) }}
                        </h4>
                        <span class="bva-section-sub">
                            {{ pcaPointsCaption }}
                            <span v-if="result.batchReport && result.batchReport.applied === false">
                                &middot; {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.no_adjustment_applied") }}
                            </span>
                        </span>
                    </div>
                    <div class="bva-toolbar-actions">
                        <el-radio-group
                            v-if="hasOutcomeColors"
                            v-model="pcaColorBy"
                            size="mini"
                            @change="renderPcaCharts"
                        >
                            <el-radio-button :label="'batch'">{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.color_batch") }}</el-radio-button>
                            <el-radio-button :label="'outcome'">{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.color_outcome") }}</el-radio-button>
                        </el-radio-group>
                        <el-button size="mini" plain icon="el-icon-download" @click="downloadPcaSvg">
                            {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.svg") }}
                        </el-button>
                        <el-button
                            size="mini"
                            :type="isPcaPinned ? 'primary' : 'default'"
                            :plain="!isPcaPinned"
                            :icon="isPcaPinned ? 'el-icon-check' : 'el-icon-paperclip'"
                            @click="togglePinPca"
                        >
                            {{ isPcaPinned ? $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.pinned") : $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.actions.pin") }}
                        </el-button>
                    </div>
                </div>

                <div class="bva-pca-grid">
                    <div key="bva-pca-before-pane" class="bva-pca-pane">
                        <div class="bva-pca-pane-title">{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.before_pane") }}</div>
                        <div ref="pcaBeforeChart" class="bva-pca-box"></div>
                    </div>
                    <div key="bva-pca-after-pane" class="bva-pca-pane">
                        <div class="bva-pca-pane-title">{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.after_pane", { method: activeMethodLabel }) }}</div>
                        <div ref="pcaAfterChart" class="bva-pca-box"></div>
                    </div>
                </div>
            </div>

            <div v-else-if="result.pcaBefore" key="bva-pca-hint-card" class="bva-hint-card">
                <i class="el-icon-info"></i>
                <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.hint_select_batch", { field: $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.batch_label") }) }}</span>
            </div>

            <div class="bva-card">
                <div class="bva-section-head bva-mb-10">
                    <h4 class="bva-section-title bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.title") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.title')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.tooltip')"
                            placement="top"
                        />
                    </h4>
                    <span v-if="result.permanova" class="bva-section-sub">
                        {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.subtitle", { perms: result.permanova.permutations, rows: result.permanova.nRows }) }}
                        <span v-if="isPermanovaSubsampled">
                            {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.subsampled_note", { total: result.summary ? result.summary.completeRows : result.permanova.nRows }) }}
                        </span>
                    </span>
                </div>

                <div v-if="permanovaRows.length > 0" class="bva-table-scroll">
                    <el-table :data="permanovaRows" size="mini" border stripe style="width: 100%">
                        <el-table-column prop="factor" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_factor')" min-width="170" show-overflow-tooltip>
                            <template slot-scope="scope">
                                <span :class="{ 'bva-muted-strong': scope.row.isResidual }">{{ scope.row.factor }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="df" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_df')" width="96" align="right">
                            <template slot="header" slot-scope="headerScope">
                                <span class="bva-th-help" :data-col-idx="headerScope.$index">
                                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_df") }}</span>
                                    <help-tooltip
                                        :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_df')"
                                        :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_df_tooltip')"
                                        placement="top"
                                    />
                                </span>
                            </template>
                            <template slot-scope="scope">
                                <span class="bva-num">{{ scope.row.df !== null && typeof scope.row.df !== "undefined" ? scope.row.df : "—" }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="r2Pct" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_r2')" width="122" align="right">
                            <template slot="header" slot-scope="headerScope">
                                <span class="bva-th-help" :data-col-idx="headerScope.$index">
                                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_r2") }}</span>
                                    <help-tooltip
                                        :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_r2')"
                                        :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_r2_tooltip')"
                                        placement="top"
                                    />
                                </span>
                            </template>
                            <template slot-scope="scope">
                                <span class="bva-num">{{ formatNum(scope.row.r2Pct, 2) }}%</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="fStat" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_pseudo_f')" width="128" align="right">
                            <template slot="header" slot-scope="headerScope">
                                <span class="bva-th-help" :data-col-idx="headerScope.$index">
                                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_pseudo_f") }}</span>
                                    <help-tooltip
                                        :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_pseudo_f')"
                                        :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_pseudo_f_tooltip')"
                                        placement="top"
                                    />
                                </span>
                            </template>
                            <template slot-scope="scope">
                                <span class="bva-num">{{ formatNum(scope.row.fStat, 3) }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="pValue" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.col_p_value')" width="110" align="right">
                            <template slot-scope="scope">
                                <span class="bva-num" :class="{ 'bva-sig': isSignificant(scope.row.pValue) }">
                                    {{ formatP(scope.row.pValue) }}
                                </span>
                            </template>
                        </el-table-column>
                    </el-table>
                </div>
                <div v-else class="bva-gentle-note">
                    {{ result.permanovaError || $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.permanova.unavailable") }}
                </div>
            </div>

            <div class="bva-card">
                <div class="bva-section-head bva-mb-10">
                    <h4 class="bva-section-title bva-label-with-help">
                        <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.title") }}</span>
                        <help-tooltip
                            :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.title')"
                            :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.tooltip')"
                            placement="top"
                        />
                    </h4>
                    <span class="bva-section-sub">
                        {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.subtitle") }}
                    </span>
                </div>

                <div v-if="confoundingPairsList.length > 0" class="bva-table-scroll">
                    <el-table :data="confoundingPairsList" size="mini" border stripe style="width: 100%">
                        <el-table-column prop="factorA" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_factor_a')" min-width="145" show-overflow-tooltip>
                            <template slot-scope="scope">
                                <span>{{ scope.row.factorA }}</span>
                                <span v-if="scope.row.isBatchOutcome" class="bva-bo-badge">{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.batch_outcome_badge") }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="factorB" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_factor_b')" min-width="135" show-overflow-tooltip />
                        <el-table-column prop="metric" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_metric')" min-width="136">
                            <template slot="header" slot-scope="headerScope">
                                <span class="bva-th-help" :data-col-idx="headerScope.$index">
                                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_metric") }}</span>
                                    <help-tooltip
                                        :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_metric')"
                                        :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_metric_tooltip')"
                                        :max-width="330"
                                        placement="top"
                                    />
                                </span>
                            </template>
                            <template slot-scope="scope">
                                <span>{{ formatMetricLabel(scope.row.metric) }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="association" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_strength')" min-width="120" align="right">
                            <template slot-scope="scope">
                                <span class="bva-num">{{ formatAssociation(scope.row) }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="pValue" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_p_value')" width="106" align="right">
                            <template slot-scope="scope">
                                <span class="bva-num" :class="{ 'bva-sig': isSignificant(scope.row.pValue) }">
                                    {{ formatP(scope.row.pValue) }}
                                </span>
                            </template>
                        </el-table-column>
                        <el-table-column :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_flags')" min-width="192">
                            <template slot="header" slot-scope="headerScope">
                                <span class="bva-th-help" :data-col-idx="headerScope.$index">
                                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_flags") }}</span>
                                    <help-tooltip
                                        :title="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_flags')"
                                        :content="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_flags_tooltip')"
                                        :max-width="340"
                                        placement="top"
                                    />
                                </span>
                            </template>
                            <template slot-scope="scope">
                                <span v-if="scope.row.hasPureBatch" class="bva-cell-flag is-severe">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.flag_pure_batch") }}<span v-if="scope.row.hasZeroCells"> &middot; {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.flag_zero_cells") }}</span>
                                </span>
                                <span v-else-if="scope.row.hasZeroCells" class="bva-cell-flag is-warn">
                                    {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.flag_zero_cells") }}
                                </span>
                                <span v-else class="bva-muted">{{ $t("globals.common.none") }}</span>
                            </template>
                        </el-table-column>
                        <el-table-column prop="severity" :label="$t('views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.col_severity')" width="104" align="center">
                            <template slot-scope="scope">
                                <span class="bva-sev-pill" :class="'is-' + (scope.row.severity || 'low')">
                                    {{ formatSeverityLabel(scope.row.severity) }}
                                </span>
                            </template>
                        </el-table-column>
                    </el-table>
                </div>
                <div v-else class="bva-gentle-note">
                    {{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding.empty_hint") }}
                </div>
            </div>

            <div v-if="allWarnings.length > 0" class="bva-warnings-box">
                <div class="bva-warnings-title">
                    <i class="el-icon-warning-outline"></i>
                    <span>{{ $t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.heading", { count: allWarnings.length }) }}</span>
                </div>
                <ul class="bva-warnings-list">
                    <li v-for="(msg, idx) in allWarnings" :key="'bva-w-' + idx">{{ msg }}</li>
                </ul>
            </div>
        </template>
    </div>
</template>

<script>
import axios from "axios";
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import {
    isFigurePinned,
    togglePinFigure,
    subscribeFigurePack,
    renderEchartsOptionToSvg
} from "@/utils/figurePack";
import { downloadTextBlob } from "@/utils/plotMedia";
import { fetchBatchVarianceAudit } from "@/api/plots";
import { translateBatchMethod } from "@/utils/i18n";
import { readSessionState, writeSessionState, parsePositiveInt } from "@/utils/viewState";
import { extractStructuredError } from "@/utils/errorRecovery";

var PENDING_OUTCOME_KEY = "pandora:pendingAnalysisOutcome";
var RESIDUAL_COLOR = "#cbd5e1";
var METHOD_CODES = ["eb_combat", "location_only", "ols_residualize", "combat_plus_ols"];

function asArray(val) {
    if (Array.isArray(val)) {
        return val;
    }
    if (val === null || typeof val === "undefined" || typeof val === "object") {
        return [];
    }
    return [val];
}

function toFiniteNumber(val) {
    if (val === null || typeof val === "undefined" || val === "" || typeof val === "boolean") {
        return null;
    }
    var n = Number(val);
    return isFinite(n) ? n : null;
}

function firstFinite() {
    for (var i = 0; i < arguments.length; i++) {
        var n = toFiniteNumber(arguments[i]);
        if (n !== null) {
            return n;
        }
    }
    return null;
}

function escapeHtml(raw) {
    return String(raw === null || typeof raw === "undefined" ? "" : raw)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function sanitizeSlug(raw) {
    var clean = String(raw || "batch_audit")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return clean ? clean.substring(0, 48) : "batch_audit";
}

function extractApiError(err, fallback) {
    if (err && err.response && err.response.data) {
        var d = err.response.data;
        if (typeof d.message === "string" && d.message.trim()) {
            return d.message.trim();
        }
        if (typeof d.error === "string" && d.error.trim()) {
            return d.error.trim();
        }
    }
    if (err && typeof err.message === "string" && err.message.trim()) {
        return err.message.trim();
    }
    return fallback;
}

function formatNumText(val, digits) {
    var n = toFiniteNumber(val);
    if (n === null) {
        return "—";
    }
    return n.toFixed(typeof digits === "number" ? digits : 2);
}

function formatPText(val) {
    var n = toFiniteNumber(val);
    if (n === null) {
        return "—";
    }
    if (n < 0.0001) {
        return n.toExponential(2);
    }
    return n.toFixed(4);
}

function findPvcaPct(pvcaObj, factorName) {
    if (!pvcaObj || !factorName || !Array.isArray(pvcaObj.factors)) {
        return null;
    }
    for (var i = 0; i < pvcaObj.factors.length; i++) {
        var entry = pvcaObj.factors[i];
        if (entry && entry.factor === factorName) {
            return toFiniteNumber(entry.variancePct);
        }
    }
    return null;
}

function normalizeLabelArray(rawArr, expectedLen, missingLabel) {
    if (!Array.isArray(rawArr)) {
        return null;
    }
    var out = [];
    for (var i = 0; i < expectedLen; i++) {
        var v = rawArr[i];
        if (v === null || typeof v === "undefined" || v === "" || v === "NA") {
            out.push(missingLabel);
        } else {
            out.push(String(v));
        }
    }
    return out;
}

export default {
    name: "BatchVarianceAuditPanel",
    props: {
        fileId: {
            type: Number,
            required: true
        },
        fileName: {
            type: String,
            default: ""
        },
        columns: {
            type: Array,
            default: function() {
                return [];
            }
        },
        selectedPreProcess: {
            type: Array,
            default: function() {
                return [];
            }
        }
    },
    data: function() {
        return {
            helpOpen: [],
            selectedFactors: [],
            batchColumn: "",
            outcomeColumn: "",
            previewMethod: "eb_combat",
            permutations: 199,
            pcaColorBy: "batch",

            loading: false,
            errorMessage: "",
            errorObj: null,
            result: null,
            figurePackTick: 0
        };
    },
    computed: {
        methodOptions: function() {
            void (this.$i18n && this.$i18n.locale);
            return METHOD_CODES.map(function(code) {
                return {
                    value: code,
                    label: translateBatchMethod(code)
                };
            });
        },
        activePreProcess: function() {
            if (!Array.isArray(this.selectedPreProcess)) {
                return [];
            }
            return this.selectedPreProcess.filter(function(item) {
                return typeof item === "string" && item.trim().length > 0;
            });
        },
        factorCandidateColumns: function() {
            var list = Array.isArray(this.columns) ? this.columns : [];
            var out = [];
            var seen = Object.create(null);
            for (var i = 0; i < list.length; i++) {
                var raw = list[i];
                if (!raw || typeof raw !== "object") {
                    continue;
                }
                if (raw.is_constant === true) {
                    continue;
                }
                var orig = typeof raw.original === "string" && raw.original.trim() ? raw.original.trim() : "";
                var rem = typeof raw.remapped === "string" && raw.remapped.trim() ? raw.remapped.trim() : "";
                var value = orig || rem;
                if (!value || seen[value]) {
                    continue;
                }
                var dtype = String(raw.data_type || "").toLowerCase();
                var unique = firstFinite(raw.non_na_unique, raw.unique_count);
                if (unique !== null && unique < 2) {
                    continue;
                }
                var validNum = toFiniteNumber(raw.valid_numeric);
                var isNumeric = dtype === "numeric" ||
                    dtype === "integer" ||
                    dtype === "double" ||
                    dtype === "float" ||
                    (validNum !== null && validNum > 0 && dtype !== "categorical" && dtype !== "character" && dtype !== "string" && dtype !== "factor" && dtype !== "boolean");
                if (!isNumeric && unique !== null && unique > 50) {
                    continue;
                }
                seen[value] = true;
                var badge = "";
                if (isNumeric) {
                    badge = unique !== null && unique <= 10
                        ? this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.meta_num_levels", { count: unique })
                        : this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.meta_numeric");
                } else if (unique !== null) {
                    badge = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.fields.meta_levels", { count: unique });
                }
                out.push({
                    value: value,
                    label: orig || rem,
                    unique: unique,
                    isNumeric: isNumeric,
                    metaBadge: badge
                });
            }
            return out;
        },
        batchCandidateColumns: function() {
            return this.factorCandidateColumns.filter(function(c) {
                return c.unique === null || c.unique <= 50;
            });
        },
        canRunAudit: function() {
            return Boolean(this.fileId) && this.selectedFactors.length >= 1 && this.selectedFactors.length <= 8;
        },
        summaryObj: function() {
            return this.result && this.result.summary ? this.result.summary : {};
        },
        pvcaBefore: function() {
            return this.result && this.result.pvcaBefore ? this.result.pvcaBefore : {};
        },
        activeMethodLabel: function() {
            void (this.$i18n && this.$i18n.locale);
            var code = this.summaryObj.previewMethod || this.previewMethod;
            return translateBatchMethod(code);
        },
        varianceTypeLabel: function() {
            var vt = this.pvcaBefore.varianceType;
            return vt === "type1_sequential"
                ? this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.variance_type_1")
                : this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.variance_type_2");
        },
        batchColResolved: function() {
            return this.summaryObj.batchColumn || this.batchColumn || "";
        },
        outcomeColResolved: function() {
            return this.summaryObj.outcomeColumn || this.outcomeColumn || "";
        },
        batchKpiValue: function() {
            if (!this.batchColResolved) {
                return "—";
            }
            var bef = findPvcaPct(this.result.pvcaBefore, this.batchColResolved);
            if (bef === null) {
                return "—";
            }
            var aft = this.result.pvcaAfter ? findPvcaPct(this.result.pvcaAfter, this.batchColResolved) : null;
            if (aft !== null) {
                return formatNumText(bef, 1) + "% → " + formatNumText(aft, 1) + "%";
            }
            return formatNumText(bef, 1) + "%";
        },
        batchKpiSub: function() {
            if (!this.batchColResolved) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.no_batch_selected");
            }
            var bef = findPvcaPct(this.result.pvcaBefore, this.batchColResolved);
            if (bef === null) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.not_in_pvca", { column: this.batchColResolved });
            }
            var aft = this.result.pvcaAfter ? findPvcaPct(this.result.pvcaAfter, this.batchColResolved) : null;
            if (aft !== null) {
                var diff = aft - bef;
                var sign = diff > 0 ? "+" : "";
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.delta_pp", {
                    column: this.batchColResolved,
                    diff: sign + formatNumText(diff, 1)
                });
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.before_only", { column: this.batchColResolved });
        },
        outcomeKpiValue: function() {
            if (!this.outcomeColResolved) {
                return "—";
            }
            var bef = findPvcaPct(this.result.pvcaBefore, this.outcomeColResolved);
            if (bef === null) {
                return "—";
            }
            var aft = this.result.pvcaAfter ? findPvcaPct(this.result.pvcaAfter, this.outcomeColResolved) : null;
            if (aft !== null) {
                return formatNumText(bef, 1) + "% → " + formatNumText(aft, 1) + "%";
            }
            return formatNumText(bef, 1) + "%";
        },
        outcomeKpiSub: function() {
            if (!this.outcomeColResolved) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.no_outcome_selected");
            }
            var bef = findPvcaPct(this.result.pvcaBefore, this.outcomeColResolved);
            if (bef === null) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.not_in_pvca", { column: this.outcomeColResolved });
            }
            var aft = this.result.pvcaAfter ? findPvcaPct(this.result.pvcaAfter, this.outcomeColResolved) : null;
            if (aft !== null) {
                var diff = aft - bef;
                var sign = diff > 0 ? "+" : "";
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.delta_pp", {
                    column: this.outcomeColResolved,
                    diff: sign + formatNumText(diff, 1)
                });
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.before_only", { column: this.outcomeColResolved });
        },
        residualKpiValue: function() {
            var bef = toFiniteNumber(this.pvcaBefore.residualPct);
            if (bef === null) {
                return "—";
            }
            var aft = this.result.pvcaAfter ? toFiniteNumber(this.result.pvcaAfter.residualPct) : null;
            if (aft !== null) {
                return formatNumText(bef, 1) + "% → " + formatNumText(aft, 1) + "%";
            }
            return formatNumText(bef, 1) + "%";
        },
        residualKpiSub: function() {
            var featsUsed = this.summaryObj.featuresUsed || 0;
            var featsTotal = this.summaryObj.featuresTotal || featsUsed;
            if (featsTotal > featsUsed) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.variable_features_of_total", {
                    used: featsUsed,
                    total: featsTotal
                });
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.variable_features", {
                used: featsUsed
            });
        },
        confoundingPairsList: function() {
            if (!this.result || !Array.isArray(this.result.confoundingPairs)) {
                return [];
            }
            var rank = { severe: 0, moderate: 1, mild: 2, low: 3 };
            return this.result.confoundingPairs.slice().sort(function(a, b) {
                if (Boolean(a.isBatchOutcome) !== Boolean(b.isBatchOutcome)) {
                    return a.isBatchOutcome ? -1 : 1;
                }
                var ra = Object.prototype.hasOwnProperty.call(rank, a.severity) ? rank[a.severity] : 4;
                var rb = Object.prototype.hasOwnProperty.call(rank, b.severity) ? rank[b.severity] : 4;
                if (ra !== rb) {
                    return ra - rb;
                }
                var aa = toFiniteNumber(a.association);
                var ab = toFiniteNumber(b.association);
                return (ab === null ? -1 : ab) - (aa === null ? -1 : aa);
            });
        },
        severePairsList: function() {
            return this.confoundingPairsList.filter(function(p) {
                return Boolean(p && p.severe);
            });
        },
        confoundingRiskLevel: function() {
            if (!this.result) {
                return "none";
            }
            if (this.result.batchOutcomeConfounded || this.result.severeConfounding) {
                return "severe";
            }
            var pairs = this.confoundingPairsList;
            if (pairs.length === 0) {
                return "single_factor";
            }
            var hasMod = false;
            var hasMild = false;
            for (var i = 0; i < pairs.length; i++) {
                if (pairs[i].severity === "moderate") {
                    hasMod = true;
                } else if (pairs[i].severity === "mild") {
                    hasMild = true;
                }
            }
            if (hasMod) {
                return "moderate";
            }
            if (hasMild) {
                return "mild";
            }
            return "low";
        },
        confoundingRiskLabel: function() {
            var level = this.confoundingRiskLevel;
            if (level === "none") {
                return "—";
            }
            if (level === "severe") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.severe");
            }
            if (level === "single_factor") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.single_factor");
            }
            if (level === "moderate") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.moderate");
            }
            if (level === "mild") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.mild");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.low");
        },
        confoundingKpiClass: function() {
            if (!this.result) {
                return "";
            }
            if (this.result.batchOutcomeConfounded) {
                return "is-danger";
            }
            if (this.result.severeConfounding || this.confoundingRiskLevel === "moderate") {
                return "is-warn";
            }
            if (this.confoundingRiskLevel === "low") {
                return "is-ok";
            }
            return "";
        },
        confoundingKpiSub: function() {
            if (!this.result) {
                return "";
            }
            if (this.result.batchOutcomeConfounded) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.batch_outcome_confounded");
            }
            var sevN = this.severePairsList.length;
            if (sevN > 0) {
                return this.$tc("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.severe_pairs_flagged", sevN, { count: sevN });
            }
            if (this.confoundingPairsList.length === 0) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.add_two_factors");
            }
            var totalPairs = this.confoundingPairsList.length;
            return this.$tc("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.kpi.pairs_checked", totalPairs, { count: totalPairs });
        },
        confoundingAlertTitle: function() {
            if (this.result && this.result.batchOutcomeConfounded) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding_alert.batch_outcome_title");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding_alert.general_title");
        },
        confoundingAlertDescription: function() {
            var parts = [];
            var list = this.severePairsList;
            for (var i = 0; i < list.length; i++) {
                var p = list[i];
                var metricLbl = p.metric
                    ? this.formatMetricLabel(p.metric)
                    : this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding_alert.metric_fallback");
                var valTxt = formatNumText(p.association, 3);
                var flags = [];
                if (p.hasPureBatch) {
                    flags.push(this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding_alert.flag_pure_batch"));
                }
                if (p.hasZeroCells) {
                    flags.push(this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding_alert.flag_zero_cells"));
                }
                if (flags.length > 0) {
                    parts.push(
                        this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding_alert.pair_item_flagged", {
                            factorA: p.factorA,
                            factorB: p.factorB,
                            metric: metricLbl,
                            value: valTxt,
                            flags: flags.join(", ")
                        })
                    );
                } else {
                    parts.push(
                        this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.confounding_alert.pair_item", {
                            factorA: p.factorA,
                            factorB: p.factorB,
                            metric: metricLbl,
                            value: valTxt
                        })
                    );
                }
            }
            return parts.join("; ");
        },
        hasPcaComparison: function() {
            return Boolean(this.result && this.result.pcaBefore && this.result.pcaAfter);
        },
        hasOutcomeColors: function() {
            return Boolean(
                this.result &&
                this.result.pcaBefore &&
                Array.isArray(this.result.pcaBefore.outcome) &&
                this.result.pcaBefore.outcome.length > 0
            );
        },
        pcaPointsCaption: function() {
            var pb = this.result && this.result.pcaBefore ? this.result.pcaBefore : null;
            if (!pb) {
                return "";
            }
            var colorBy = this.pcaColorBy === "outcome" && this.hasOutcomeColors ? this.outcomeColResolved : this.batchColResolved;
            if (pb.subsampled) {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.caption_subsampled", {
                    displayed: pb.displayedPoints,
                    total: pb.totalPoints,
                    colorBy: colorBy
                });
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.caption_all", {
                displayed: pb.displayedPoints,
                colorBy: colorBy
            });
        },
        isPermanovaSubsampled: function() {
            return Boolean(
                (this.result && this.result.permanovaSubsampled) ||
                (this.result && this.result.permanova && this.result.permanova.subsampled)
            );
        },
        permanovaRows: function() {
            var perm = this.result && this.result.permanova ? this.result.permanova : null;
            if (!perm || !Array.isArray(perm.terms) || perm.terms.length === 0) {
                return [];
            }
            var rows = perm.terms.map(function(t) {
                var r2 = toFiniteNumber(t.r2);
                return {
                    factor: t.factor,
                    df: t.df,
                    r2Pct: r2 !== null ? r2 * 100 : null,
                    fStat: t.fStat,
                    pValue: t.pValue,
                    isResidual: false
                };
            });
            var resR2 = toFiniteNumber(perm.residualR2);
            if (resR2 !== null || perm.residualDf !== null) {
                rows.push({
                    factor: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.labels.residual"),
                    df: perm.residualDf,
                    r2Pct: resR2 !== null ? resR2 * 100 : null,
                    fStat: null,
                    pValue: null,
                    isResidual: true
                });
            }
            return rows;
        },
        allWarnings: function() {
            if (!this.result) {
                return [];
            }
            var out = [];
            var seen = Object.create(null);
            function pushUnique(txt) {
                var s = typeof txt === "string" ? txt.trim() : "";
                if (s && !seen[s]) {
                    seen[s] = true;
                    out.push(s);
                }
            }
            var baseW = asArray(this.result.warnings);
            for (var i = 0; i < baseW.length; i++) {
                pushUnique(baseW[i]);
            }
            if (Array.isArray(this.result.droppedFactors)) {
                for (var d = 0; d < this.result.droppedFactors.length; d++) {
                    var df = this.result.droppedFactors[d];
                    if (df && df.column) {
                        pushUnique(
                            this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.dropped_factor", {
                                column: df.column,
                                reason: df.reason || this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.reason_invalid")
                            })
                        );
                    }
                }
            }
            if (this.result.pvcaBefore && this.result.pvcaBefore.varianceType === "type1_sequential") {
                var pairsB = asArray(this.result.pvcaBefore.aliasedPairs);
                pushUnique(
                    pairsB.length > 0
                        ? this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.pvca_before_type1_aliased", { pairs: pairsB.join(", ") })
                        : this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.pvca_before_type1")
                );
            }
            if (this.result.pvcaAfter && this.result.pvcaAfter.varianceType === "type1_sequential") {
                var pairsA = asArray(this.result.pvcaAfter.aliasedPairs);
                pushUnique(
                    pairsA.length > 0
                        ? this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.pvca_after_type1_aliased", { pairs: pairsA.join(", ") })
                        : this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.pvca_after_type1")
                );
            }
            if (this.result.batchReport) {
                if (this.result.batchReport.fallbackReason) {
                    pushUnique(
                        this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.warnings.preview_fallback", {
                            reason: this.result.batchReport.fallbackReason
                        })
                    );
                }
                var repW = asArray(this.result.batchReport.warnings);
                for (var r = 0; r < repW.length; r++) {
                    pushUnique(repW[r]);
                }
            }
            return out;
        },
        pvcaSignature: function() {
            if (!this.result) {
                return "";
            }
            return [
                "batch_pvca",
                String(this.fileId),
                this.selectedFactors.join(","),
                this.batchColResolved,
                this.summaryObj.previewMethod || this.previewMethod
            ].join("|");
        },
        pcaSignature: function() {
            if (!this.hasPcaComparison) {
                return "";
            }
            return [
                "batch_pca",
                String(this.fileId),
                this.batchColResolved,
                this.summaryObj.previewMethod || this.previewMethod,
                this.pcaColorBy
            ].join("|");
        },
        isPvcaPinned: function() {
            var tick = this.figurePackTick;
            if (tick < 0 || !this.pvcaSignature) {
                return false;
            }
            return isFigurePinned(this.pvcaSignature);
        },
        isPcaPinned: function() {
            var tick = this.figurePackTick;
            if (tick < 0 || !this.pcaSignature) {
                return false;
            }
            return isFigurePinned(this.pcaSignature);
        },
        bvaStateScope: function() {
            var fid = parsePositiveInt(this.fileId);
            return fid !== null ? "disc:bva:f" + String(fid) : "";
        },
        bvaRecoveryContext: function() {
            return {
                view: "discovery_batch_variance_audit",
                fileId: this.fileId,
                fileName: this.fileName || "",
                selectedFactors: this.selectedFactors.slice(),
                batchColumn: this.batchColumn || "",
                outcomeColumn: this.outcomeColumn || "",
                previewMethod: this.previewMethod,
                allowRetry: Boolean(this.canRunAudit)
            };
        }
    },
    watch: {
        "$i18n.locale": function() {
            if (this.result) {
                var self = this;
                this.$nextTick(function() {
                    self.renderPvcaChart();
                    self.renderPcaCharts();
                });
            }
        },
        fileId: function(newVal, oldVal) {
            if (newVal !== oldVal) {
                this.cancelAuditRequest();
                this._isHydratingState = true;
                this.selectedFactors = [];
                this.batchColumn = "";
                this.outcomeColumn = "";
                this.previewMethod = "eb_combat";
                this.permutations = 199;
                this.pcaColorBy = "batch";
                this.result = null;
                this.errorMessage = "";
                this.errorObj = null;
                this.disposeAllCharts();
                this.hydrateAuditState();
            }
        },
        factorCandidateColumns: function(cols) {
            if (!Array.isArray(cols) || cols.length === 0) {
                return;
            }
            this.pruneSelectionsToCandidates(cols);
        },
        selectedFactors: function() {
            this.persistAuditState();
        },
        batchColumn: function() {
            this.persistAuditState();
        },
        outcomeColumn: function() {
            this.persistAuditState();
        },
        previewMethod: function() {
            this.persistAuditState();
        },
        permutations: function() {
            this.persistAuditState();
        },
        pcaColorBy: function() {
            this.persistAuditState();
        }
    },
    created: function() {
        this._pvcaInst = null;
        this._pcaBeforeInst = null;
        this._pcaAfterInst = null;
        this._resizeTimer = null;
        this._cancelSource = null;
        this._reqSeq = 0;
        this._isDestroyed = false;
        this._isHydratingState = false;
        var self = this;
        this._unsubFigurePack = subscribeFigurePack(function() {
            self.figurePackTick += 1;
        });
        this.hydrateAuditState();
    },
    mounted: function() {
        window.addEventListener("resize", this.handleWindowResize);
    },
    deactivated: function() {
        this.cancelAuditRequest();
    },
    beforeDestroy: function() {
        this._isDestroyed = true;
        this.cancelAuditRequest();
        window.removeEventListener("resize", this.handleWindowResize);
        if (this._resizeTimer) {
            clearTimeout(this._resizeTimer);
            this._resizeTimer = null;
        }
        if (typeof this._unsubFigurePack === "function") {
            this._unsubFigurePack();
            this._unsubFigurePack = null;
        }
        this.disposeAllCharts();
    },
    methods: {
        hydrateAuditState: function() {
            this._isHydratingState = true;
            var scope = this.bvaStateScope;
            var saved = scope ? readSessionState(scope, null) : null;
            if (saved && typeof saved === "object" && !Array.isArray(saved)) {
                if (Array.isArray(saved.selectedFactors)) {
                    this.selectedFactors = saved.selectedFactors
                        .filter(function(item) {
                            return typeof item === "string" && item.trim() !== "";
                        })
                        .slice(0, 8);
                }
                if (typeof saved.batchColumn === "string") {
                    this.batchColumn = saved.batchColumn;
                }
                if (typeof saved.outcomeColumn === "string") {
                    this.outcomeColumn = saved.outcomeColumn;
                }
                if (typeof saved.previewMethod === "string" && METHOD_CODES.indexOf(saved.previewMethod) !== -1) {
                    this.previewMethod = saved.previewMethod;
                }
                var savedPerms = toFiniteNumber(saved.permutations);
                if (savedPerms !== null && savedPerms >= 19 && savedPerms <= 999) {
                    this.permutations = Math.round(savedPerms);
                }
                if (saved.pcaColorBy === "batch" || saved.pcaColorBy === "outcome") {
                    this.pcaColorBy = saved.pcaColorBy;
                }
                if (Array.isArray(this.factorCandidateColumns) && this.factorCandidateColumns.length > 0) {
                    this.pruneSelectionsToCandidates(this.factorCandidateColumns);
                }
            }
            var self = this;
            this.$nextTick(function() {
                self._isHydratingState = false;
            });
        },
        pruneSelectionsToCandidates: function(cols) {
            var validSet = Object.create(null);
            for (var i = 0; i < cols.length; i++) {
                if (cols[i] && cols[i].name) {
                    validSet[cols[i].name] = true;
                }
            }
            var filteredFactors = this.selectedFactors.filter(function(f) {
                return Boolean(validSet[f]);
            });
            if (filteredFactors.length !== this.selectedFactors.length) {
                this.selectedFactors = filteredFactors;
            }
            if (this.batchColumn && !validSet[this.batchColumn]) {
                this.batchColumn = "";
            }
            if (this.outcomeColumn && !validSet[this.outcomeColumn]) {
                this.outcomeColumn = "";
            }
        },
        persistAuditState: function() {
            if (this._isHydratingState || !this.bvaStateScope) {
                return;
            }
            writeSessionState(this.bvaStateScope, {
                selectedFactors: this.selectedFactors.slice(0, 8),
                batchColumn: this.batchColumn || "",
                outcomeColumn: this.outcomeColumn || "",
                previewMethod: this.previewMethod,
                permutations: Number(this.permutations) || 199,
                pcaColorBy: this.pcaColorBy === "outcome" ? "outcome" : "batch"
            });
        },
        clearAuditError: function() {
            this.errorMessage = "";
            this.errorObj = null;
        },
        handleRecoveryAction: function(action) {
            if (action && action.id === "retry") {
                this.runAudit();
            }
        },
        ensureFactorIncluded: function(colName) {
            if (!colName) {
                return;
            }
            if (this.selectedFactors.indexOf(colName) === -1 && this.selectedFactors.length < 8) {
                this.selectedFactors = this.selectedFactors.concat([colName]);
            }
        },
        handleBatchChange: function(val) {
            this.ensureFactorIncluded(val);
        },
        handleOutcomeChange: function(val) {
            this.ensureFactorIncluded(val);
        },
        cancelAuditRequest: function() {
            this._reqSeq += 1;
            if (this._cancelSource) {
                try {
                    this._cancelSource.cancel("BATCH_AUDIT_CANCELED");
                } catch (e) {
                    // Ignore cancellation cleanup errors
                }
                this._cancelSource = null;
            }
            this.loading = false;
        },
        runAudit: function() {
            if (!this.canRunAudit) {
                return;
            }
            this.cancelAuditRequest();
            var self = this;
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            var reqId = this._reqSeq;
            this.loading = true;
            this.errorMessage = "";
            this.errorObj = null;

            var payload = {
                selectedFileID: this.fileId,
                factorColumns: this.selectedFactors.slice(0, 8),
                batchColumn: this.batchColumn || null,
                outcomeColumn: this.outcomeColumn || null,
                preProcess: this.activePreProcess.slice(),
                previewMethod: this.previewMethod,
                permutations: this.permutations,
                includePreview: Boolean(this.batchColumn)
            };

            fetchBatchVarianceAudit(payload, { silentError: true, cancelToken: source.token })
                .then(function(resp) {
                    if (self._isDestroyed || reqId !== self._reqSeq) {
                        return;
                    }
                    self._cancelSource = null;
                    self.loading = false;
                    var body = resp && resp.data ? resp.data : null;
                    if (!body || body.success !== true || !body.message) {
                        self.errorMessage = body && typeof body.message === "string"
                            ? body.message
                            : self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.compute_failed");
                        self.errorObj = extractStructuredError(
                            { response: resp, message: self.errorMessage },
                            self.bvaRecoveryContext
                        );
                        return;
                    }
                    self.errorObj = null;
                    self.result = body.message;
                    if (!self.hasOutcomeColors) {
                        self.pcaColorBy = "batch";
                    }
                    self.disposeAllCharts();
                    self.$nextTick(function() {
                        self.renderPvcaChart();
                        self.renderPcaCharts();
                    });
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || self._isDestroyed || reqId !== self._reqSeq) {
                        return;
                    }
                    self._cancelSource = null;
                    self.loading = false;
                    self.errorMessage = extractApiError(err, self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.compute_error"));
                    self.errorObj = extractStructuredError(err, self.bvaRecoveryContext);
                });
        },
        openInSimon: function() {
            if (!this.fileId || !this.batchColumn) {
                return;
            }
            var pending = {
                fileId: this.fileId,
                outcome: this.outcomeColumn || "",
                batchColumn: this.batchColumn,
                batchAdjustMethod: this.previewMethod,
                source: "batch_variance_audit",
                ts: Date.now()
            };
            try {
                window.sessionStorage.setItem(PENDING_OUTCOME_KEY, JSON.stringify(pending));
            } catch (e) {
                // Ignore sessionStorage restrictions
            }
            this.$emit("open-in-simon", pending);
            if (this.$router && typeof this.$router.push === "function") {
                this.$router.push({
                    path: "/apps/supervised-learning/start-analysis",
                    query: { file: String(this.fileId) }
                });
            }
        },
        buildPvcaOption: function(isForExport) {
            var before = this.result ? this.result.pvcaBefore : null;
            var after = this.result ? this.result.pvcaAfter : null;
            var beforeFactors = before && Array.isArray(before.factors) ? before.factors : [];
            var afterFactors = after && Array.isArray(after.factors) ? after.factors : [];

            var factorNames = [];
            var seen = Object.create(null);
            var hasResidual = false;
            var i;
            for (i = 0; i < beforeFactors.length; i++) {
                var bf = beforeFactors[i];
                if (!bf || !bf.factor) {
                    continue;
                }
                if (bf.type === "residual" || bf.factor === "Residual") {
                    hasResidual = true;
                } else if (!seen[bf.factor]) {
                    seen[bf.factor] = true;
                    factorNames.push(bf.factor);
                }
            }
            for (i = 0; i < afterFactors.length; i++) {
                var af = afterFactors[i];
                if (!af || !af.factor) {
                    continue;
                }
                if (af.type === "residual" || af.factor === "Residual") {
                    hasResidual = true;
                } else if (!seen[af.factor]) {
                    seen[af.factor] = true;
                    factorNames.push(af.factor);
                }
            }
            if (hasResidual) {
                factorNames.push("Residual");
            }

            var hasAfter = Boolean(after);
            var residualLabel = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.labels.residual");
            var beforeBarLabel = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.before_bar");
            var afterBarLabel = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.after_bar", { method: this.activeMethodLabel });
            var categories = hasAfter ? [afterBarLabel, beforeBarLabel] : [beforeBarLabel];
            var isCompact = !isForExport && typeof window !== "undefined" && window.innerWidth < 640;

            var legendNames = [];
            var series = [];
            for (var f = 0; f < factorNames.length; f++) {
                var fname = factorNames[f];
                var isRes = fname === "Residual";
                var displayName = isRes ? residualLabel : fname;
                legendNames.push(displayName);
                var color = isRes ? RESIDUAL_COLOR : PANDORA_PALETTE[f % PANDORA_PALETTE.length];
                var pctBefore = findPvcaPct(before, fname);
                var valBefore = pctBefore !== null ? pctBefore : 0;
                var dataVals;
                if (hasAfter) {
                    var pctAfter = findPvcaPct(after, fname);
                    dataVals = [pctAfter !== null ? pctAfter : 0, valBefore];
                } else {
                    dataVals = [valBefore];
                }
                series.push({
                    name: displayName,
                    type: "bar",
                    stack: "pvca",
                    barMaxWidth: 38,
                    data: dataVals,
                    itemStyle: { color: color },
                    label: {
                        show: true,
                        position: "inside",
                        color: isRes ? "#334155" : "#ffffff",
                        fontSize: 11,
                        fontWeight: 600,
                        formatter: function(p) {
                            var v = toFiniteNumber(p.value);
                            return v !== null && v >= 7 ? v.toFixed(1) + "%" : "";
                        }
                    }
                });
            }

            var option = {
                backgroundColor: "#ffffff",
                animation: !isForExport,
                animationDuration: 300,
                grid: {
                    top: isForExport ? 44 : 16,
                    right: 24,
                    bottom: 58,
                    left: isCompact ? 112 : 170
                },
                tooltip: {
                    trigger: "axis",
                    axisPointer: { type: "shadow" },
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(items) {
                        if (!Array.isArray(items) || items.length === 0) {
                            return "";
                        }
                        var lines = ['<div style="font-weight:600;margin-bottom:4px;">' + escapeHtml(items[0].axisValueLabel) + "</div>"];
                        for (var k = 0; k < items.length; k++) {
                            var it = items[k];
                            var dot = '<span style="display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:' +
                                escapeHtml(it.color) + ';"></span>';
                            lines.push(
                                '<div style="display:flex;justify-content:space-between;gap:14px;"><span>' +
                                dot + escapeHtml(it.seriesName) +
                                '</span><span style="font-variant-numeric:tabular-nums;">' +
                                escapeHtml(formatNumText(it.value, 2)) + "%</span></div>"
                            );
                        }
                        return lines.join("");
                    }
                },
                legend: {
                    bottom: 6,
                    type: "scroll",
                    data: legendNames,
                    textStyle: { color: "#334155", fontSize: 12 }
                },
                xAxis: {
                    type: "value",
                    min: 0,
                    max: 100,
                    axisLabel: {
                        color: "#475569",
                        fontSize: 11,
                        formatter: "{value}%"
                    },
                    splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" }}
                },
                yAxis: {
                    type: "category",
                    data: categories,
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    axisLabel: {
                        color: "#1e293b",
                        fontSize: isCompact ? 10.5 : 12,
                        fontWeight: 600,
                        width: isCompact ? 98 : 154,
                        overflow: "truncate"
                    }
                },
                series: series
            };

            if (isForExport) {
                var exportSub = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.export_subtext", {
                    pcs: this.pvcaBefore.pcsRetained || 0,
                    cumVar: formatNumText(this.pvcaBefore.cumulativeVariancePct, 1)
                });
                option.title = {
                    text: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.title"),
                    subtext: (this.fileName ? this.fileName + " · " : "") + exportSub,
                    left: "center",
                    top: 4,
                    textStyle: { fontSize: 14, fontWeight: 600, color: "#0f172a" },
                    subtextStyle: { fontSize: 11, color: "#64748b" }
                };
            }
            return option;
        },
        collectPcaGroups: function() {
            var pb = this.result.pcaBefore;
            var pa = this.result.pcaAfter;
            var key = this.pcaColorBy === "outcome" && this.hasOutcomeColors ? "outcome" : "batch";
            var lenB = Array.isArray(pb.x) ? pb.x.length : 0;
            var lenA = Array.isArray(pa.x) ? pa.x.length : 0;
            var missingLabel = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.labels.missing");
            var allLabel = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.labels.all");
            var labelsB = normalizeLabelArray(pb[key], lenB, missingLabel) || normalizeLabelArray(pb.batch, lenB, missingLabel);
            var labelsA = normalizeLabelArray(pa[key], lenA, missingLabel) || normalizeLabelArray(pa.batch, lenA, missingLabel);
            var seen = Object.create(null);
            var groups = [];
            function scan(arr) {
                if (!arr) {
                    return;
                }
                for (var i = 0; i < arr.length; i++) {
                    if (!seen[arr[i]]) {
                        seen[arr[i]] = true;
                        groups.push(arr[i]);
                    }
                }
            }
            scan(labelsB);
            scan(labelsA);
            groups.sort();
            if (groups.length === 0) {
                groups.push(allLabel);
            }
            var colorMap = Object.create(null);
            for (var g = 0; g < groups.length; g++) {
                colorMap[groups[g]] = groups[g] === missingLabel ? "#94a3b8" : PANDORA_PALETTE[g % PANDORA_PALETTE.length];
            }
            return {
                key: key,
                groups: groups,
                colorMap: colorMap,
                labelsB: labelsB,
                labelsA: labelsA
            };
        },
        buildSinglePcaSeries: function(pcaObj, labels, groups, colorMap, xAxisIndex, yAxisIndex) {
            var xs = Array.isArray(pcaObj.x) ? pcaObj.x : [];
            var ys = Array.isArray(pcaObj.y) ? pcaObj.y : [];
            var sampleLabels = Array.isArray(pcaObj.sampleLabels) ? pcaObj.sampleLabels : [];
            var allLabel = this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.labels.all");
            var buckets = Object.create(null);
            for (var g = 0; g < groups.length; g++) {
                buckets[groups[g]] = [];
            }
            for (var i = 0; i < xs.length; i++) {
                var xv = toFiniteNumber(xs[i]);
                var yv = toFiniteNumber(ys[i]);
                if (xv === null || yv === null) {
                    continue;
                }
                var grp = labels ? labels[i] : allLabel;
                if (!buckets[grp]) {
                    buckets[grp] = [];
                }
                var rowLbl = sampleLabels[i] || this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.labels.row_fallback", { index: i + 1 });
                buckets[grp].push([xv, yv, rowLbl, grp]);
            }
            var ptSize = xs.length > 800 ? 4.5 : (xs.length > 250 ? 5.5 : 7);
            var series = [];
            for (var j = 0; j < groups.length; j++) {
                var gn = groups[j];
                var item = {
                    name: gn,
                    type: "scatter",
                    data: buckets[gn],
                    symbolSize: ptSize,
                    itemStyle: {
                        color: colorMap[gn],
                        opacity: 0.78
                    }
                };
                if (typeof xAxisIndex === "number") {
                    item.xAxisIndex = xAxisIndex;
                    item.yAxisIndex = yAxisIndex;
                }
                series.push(item);
            }
            return series;
        },
        buildSinglePcaOption: function(pcaObj, labels, groups, colorMap) {
            var self = this;
            var series = this.buildSinglePcaSeries(pcaObj, labels, groups, colorMap);
            return {
                backgroundColor: "#ffffff",
                animation: (Array.isArray(pcaObj.x) ? pcaObj.x.length : 0) <= 500,
                animationDuration: 260,
                grid: {
                    top: 16,
                    right: 18,
                    bottom: 62,
                    left: 56
                },
                legend: {
                    bottom: 4,
                    type: "scroll",
                    data: groups,
                    textStyle: { color: "#334155", fontSize: 11 }
                },
                tooltip: {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderColor: "#334155",
                    borderWidth: 1,
                    textStyle: { color: "#f8fafc", fontSize: 12 },
                    formatter: function(p) {
                        var v = p && Array.isArray(p.value) ? p.value : [];
                        var dot = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:' +
                            escapeHtml(p.color) + ';"></span>';
                        var coords = self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.tooltip_coords", {
                            pc1: formatNumText(v[0], 3),
                            pc2: formatNumText(v[1], 3)
                        });
                        return '<div style="font-weight:600;margin-bottom:2px;">' + dot + escapeHtml(v[2]) + "</div>" +
                            '<div style="color:#cbd5e1;font-size:11px;margin-bottom:3px;">' + escapeHtml(v[3]) + "</div>" +
                            '<div style="font-variant-numeric:tabular-nums;">' + escapeHtml(coords) + "</div>";
                    }
                },
                xAxis: {
                    type: "value",
                    scale: true,
                    name: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.axis_pc1", { pct: formatNumText(pcaObj.pc1Pct, 1) }),
                    nameLocation: "middle",
                    nameGap: 24,
                    nameTextStyle: { color: "#334155", fontSize: 11.5, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#f1f5f9" }},
                    axisLabel: { color: "#475569", fontSize: 10.5 }
                },
                yAxis: {
                    type: "value",
                    scale: true,
                    name: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.axis_pc2", { pct: formatNumText(pcaObj.pc2Pct, 1) }),
                    nameLocation: "middle",
                    nameGap: 40,
                    nameTextStyle: { color: "#334155", fontSize: 11.5, fontWeight: 600 },
                    axisLine: { lineStyle: { color: "#cbd5e1" }},
                    splitLine: { lineStyle: { color: "#f1f5f9" }},
                    axisLabel: { color: "#475569", fontSize: 10.5 }
                },
                series: series
            };
        },
        buildCombinedPcaExportOption: function() {
            var info = this.collectPcaGroups();
            var pb = this.result.pcaBefore;
            var pa = this.result.pcaAfter;
            var sBefore = this.buildSinglePcaSeries(pb, info.labelsB, info.groups, info.colorMap, 0, 0);
            var sAfter = this.buildSinglePcaSeries(pa, info.labelsA, info.groups, info.colorMap, 1, 1);
            return {
                backgroundColor: "#ffffff",
                animation: false,
                title: [
                    {
                        text: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.before_pane"),
                        left: "26%",
                        top: 10,
                        textAlign: "center",
                        textStyle: { fontSize: 13, fontWeight: 600, color: "#0f172a" }
                    },
                    {
                        text: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.after_pane", { method: this.activeMethodLabel }),
                        left: "76%",
                        top: 10,
                        textAlign: "center",
                        textStyle: { fontSize: 13, fontWeight: 600, color: "#0f172a" }
                    }
                ],
                grid: [
                    { top: 44, left: 60, right: "54%", bottom: 72 },
                    { top: 44, left: "56%", right: 26, bottom: 72 }
                ],
                legend: {
                    bottom: 10,
                    type: "plain",
                    data: info.groups,
                    textStyle: { color: "#334155", fontSize: 11 }
                },
                xAxis: [
                    {
                        type: "value",
                        gridIndex: 0,
                        scale: true,
                        name: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.axis_pc1", { pct: formatNumText(pb.pc1Pct, 1) }),
                        nameLocation: "middle",
                        nameGap: 26,
                        nameTextStyle: { color: "#334155", fontSize: 11.5, fontWeight: 600 },
                        axisLine: { lineStyle: { color: "#cbd5e1" }},
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    {
                        type: "value",
                        gridIndex: 1,
                        scale: true,
                        name: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.axis_pc1", { pct: formatNumText(pa.pc1Pct, 1) }),
                        nameLocation: "middle",
                        nameGap: 26,
                        nameTextStyle: { color: "#334155", fontSize: 11.5, fontWeight: 600 },
                        axisLine: { lineStyle: { color: "#cbd5e1" }},
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    }
                ],
                yAxis: [
                    {
                        type: "value",
                        gridIndex: 0,
                        scale: true,
                        name: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.axis_pc2", { pct: formatNumText(pb.pc2Pct, 1) }),
                        nameLocation: "middle",
                        nameGap: 40,
                        nameTextStyle: { color: "#334155", fontSize: 11.5, fontWeight: 600 },
                        axisLine: { lineStyle: { color: "#cbd5e1" }},
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    },
                    {
                        type: "value",
                        gridIndex: 1,
                        scale: true,
                        name: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.axis_pc2", { pct: formatNumText(pa.pc2Pct, 1) }),
                        nameLocation: "middle",
                        nameGap: 40,
                        nameTextStyle: { color: "#334155", fontSize: 11.5, fontWeight: 600 },
                        axisLine: { lineStyle: { color: "#cbd5e1" }},
                        splitLine: { lineStyle: { color: "#f1f5f9" }}
                    }
                ],
                series: sBefore.concat(sAfter)
            };
        },
        renderPvcaChart: function() {
            if (this._isDestroyed || !this.result || !this.$refs.pvcaChart) {
                return;
            }
            if (!this._pvcaInst || (typeof this._pvcaInst.isDisposed === "function" && this._pvcaInst.isDisposed())) {
                this._pvcaInst = echarts.init(this.$refs.pvcaChart);
            }
            this._pvcaInst.setOption(this.buildPvcaOption(false), true);
            this._pvcaInst.resize();
        },
        renderPcaCharts: function() {
            if (this._isDestroyed || !this.hasPcaComparison) {
                return;
            }
            var elB = this.$refs.pcaBeforeChart;
            var elA = this.$refs.pcaAfterChart;
            if (!elB || !elA) {
                return;
            }
            var info = this.collectPcaGroups();
            if (!this._pcaBeforeInst || (typeof this._pcaBeforeInst.isDisposed === "function" && this._pcaBeforeInst.isDisposed())) {
                this._pcaBeforeInst = echarts.init(elB);
            }
            if (!this._pcaAfterInst || (typeof this._pcaAfterInst.isDisposed === "function" && this._pcaAfterInst.isDisposed())) {
                this._pcaAfterInst = echarts.init(elA);
            }
            this._pcaBeforeInst.setOption(this.buildSinglePcaOption(this.result.pcaBefore, info.labelsB, info.groups, info.colorMap), true);
            this._pcaAfterInst.setOption(this.buildSinglePcaOption(this.result.pcaAfter, info.labelsA, info.groups, info.colorMap), true);
            this._pcaBeforeInst.resize();
            this._pcaAfterInst.resize();
        },
        disposeInstance: function(inst) {
            if (!inst) {
                return;
            }
            try {
                if (typeof inst.isDisposed !== "function" || !inst.isDisposed()) {
                    inst.dispose();
                }
            } catch (e) {
                // Ignore dispose errors
            }
        },
        disposeAllCharts: function() {
            this.disposeInstance(this._pvcaInst);
            this.disposeInstance(this._pcaBeforeInst);
            this.disposeInstance(this._pcaAfterInst);
            this._pvcaInst = null;
            this._pcaBeforeInst = null;
            this._pcaAfterInst = null;
        },
        resizeCharts: function() {
            if (this.result && this._pvcaInst && (typeof this._pvcaInst.isDisposed !== "function" || !this._pvcaInst.isDisposed())) {
                this._pvcaInst.setOption(this.buildPvcaOption(false), false);
                this._pvcaInst.resize();
            }
            if (this._pcaBeforeInst && (typeof this._pcaBeforeInst.isDisposed !== "function" || !this._pcaBeforeInst.isDisposed())) {
                this._pcaBeforeInst.resize();
            }
            if (this._pcaAfterInst && (typeof this._pcaAfterInst.isDisposed !== "function" || !this._pcaAfterInst.isDisposed())) {
                this._pcaAfterInst.resize();
            }
        },
        handleWindowResize: function() {
            var self = this;
            if (this._resizeTimer) {
                clearTimeout(this._resizeTimer);
            }
            this._resizeTimer = setTimeout(function() {
                self.resizeCharts();
            }, 120);
        },
        downloadPvcaSvg: function() {
            if (!this.result) {
                return;
            }
            var h = this.result.pvcaAfter ? 300 : 230;
            var svg = renderEchartsOptionToSvg(echarts, this.buildPvcaOption(true), 960, h);
            if (!svg) {
                this.$message.warning(this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.pvca_svg_failed"));
                return;
            }
            downloadTextBlob(svg, "pvca_variance_partitioning_" + sanitizeSlug(this.fileName || this.fileId) + ".svg", "image/svg+xml;charset=utf-8");
        },
        togglePinPvca: function() {
            if (!this.result) {
                return;
            }
            var self = this;
            var h = this.result.pvcaAfter ? 300 : 230;
            var item = {
                signature: this.pvcaSignature,
                stage: "discovery",
                title: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.title"),
                subtitle: (this.fileName ? this.fileName + " · " : "") + this.selectedFactors.join(", "),
                slug: "pvca_variance_audit",
                caption: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pvca.pin_caption", {
                    pcs: this.pvcaBefore.pcsRetained || 0,
                    cumVar: formatNumText(this.pvcaBefore.cumulativeVariancePct, 1)
                })
            };
            if (!this.isPvcaPinned) {
                item.svgText = renderEchartsOptionToSvg(echarts, this.buildPvcaOption(true), 960, h);
            }
            togglePinFigure(item)
                .then(function(res) {
                    self.figurePackTick += 1;
                    if (res && res.pinned) {
                        self.$message.success(self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.pvca_pinned"));
                    } else {
                        self.$message.info(self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.pvca_unpinned"));
                    }
                })
                .catch(function(err) {
                    self.$message.error(extractApiError(err, self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.figure_pack_error")));
                });
        },
        downloadPcaSvg: function() {
            if (!this.hasPcaComparison) {
                return;
            }
            var svg = renderEchartsOptionToSvg(echarts, this.buildCombinedPcaExportOption(), 1100, 480);
            if (!svg) {
                this.$message.warning(this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.pca_svg_failed"));
                return;
            }
            downloadTextBlob(svg, "pca_batch_before_after_" + sanitizeSlug(this.batchColResolved) + ".svg", "image/svg+xml;charset=utf-8");
        },
        togglePinPca: function() {
            if (!this.hasPcaComparison) {
                return;
            }
            var self = this;
            var colorCol = this.pcaColorBy === "outcome" && this.hasOutcomeColors ? this.outcomeColResolved : this.batchColResolved;
            var item = {
                signature: this.pcaSignature,
                stage: "discovery",
                title: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.pin_title", { method: this.activeMethodLabel }),
                subtitle: (this.fileName ? this.fileName + " · " : "") + this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.pin_subtitle_color", { colorBy: colorCol }),
                slug: "pca_batch_before_after_" + sanitizeSlug(this.batchColResolved),
                caption: this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.pca.pin_caption", {
                    method: this.activeMethodLabel,
                    colorBy: colorCol
                })
            };
            if (!this.isPcaPinned) {
                item.svgText = renderEchartsOptionToSvg(echarts, this.buildCombinedPcaExportOption(), 1100, 480);
            }
            togglePinFigure(item)
                .then(function(res) {
                    self.figurePackTick += 1;
                    if (res && res.pinned) {
                        self.$message.success(self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.pca_pinned"));
                    } else {
                        self.$message.info(self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.pca_unpinned"));
                    }
                })
                .catch(function(err) {
                    self.$message.error(extractApiError(err, self.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.messages.figure_pack_error")));
                });
        },
        formatNum: function(val, digits) {
            return formatNumText(val, digits);
        },
        formatP: function(val) {
            return formatPText(val);
        },
        isSignificant: function(val) {
            var n = toFiniteNumber(val);
            return n !== null && n < 0.05;
        },
        formatMetricLabel: function(metric) {
            if (!metric) {
                return "—";
            }
            if (metric === "cramers_v") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.metrics.cramers_v");
            }
            if (metric === "kruskal_epsilon2") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.metrics.kruskal_epsilon2");
            }
            if (metric === "anova_eta2") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.metrics.anova_eta2");
            }
            if (metric === "spearman_rho") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.metrics.spearman_rho");
            }
            return metric;
        },
        formatAssociation: function(row) {
            var assoc = toFiniteNumber(row ? row.association : null);
            if (assoc === null) {
                return "—";
            }
            var signed = toFiniteNumber(row ? row.signedEstimate : null);
            if (row && row.metric === "spearman_rho" && signed !== null) {
                return (signed > 0 ? "+" : "") + signed.toFixed(3);
            }
            return assoc.toFixed(3);
        },
        formatSeverityLabel: function(sev) {
            if (sev === "severe") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.severe");
            }
            if (sev === "moderate") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.moderate");
            }
            if (sev === "mild") {
                return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.mild");
            }
            return this.$t("views.apps.unsupervised_learning.editing.components.BatchVarianceAuditPanel.severity.low");
        }
    }
};
</script>

<style scoped>
.bva-root,
.bva-root * {
    box-sizing: border-box;
}

.bva-root {
    width: 100%;
    max-width: 100%;
    overflow-x: hidden;
    display: flex;
    flex-direction: column;
    gap: 14px;
    color: #0f172a;
}

.bva-card {
    width: 100%;
    min-width: 0;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 16px;
}

.bva-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
    margin-bottom: 14px;
}

.bva-title-block {
    min-width: 0;
    flex: 1 1 280px;
}

.bva-title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: #0f172a;
    line-height: 1.3;
}

.bva-subtitle {
    margin: 3px 0 0;
    font-size: 12.5px;
    color: #64748b;
    line-height: 1.4;
}

.bva-pp-tag {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
}

.bva-controls-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
}

.bva-field {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.bva-field-wide {
    grid-column: span 2;
}

.bva-label {
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    line-height: 1.3;
}

.bva-label-with-help {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex-wrap: wrap;
}

.bva-th-help {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
}

.bva-req {
    color: #dc2626;
}

.bva-full-control {
    width: 100%;
    max-width: 100%;
}

.bva-opt-name {
    float: left;
    max-width: 72%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.bva-opt-meta {
    float: right;
    color: #94a3b8;
    font-size: 11px;
}

.bva-perm-group {
    display: inline-flex;
    flex-wrap: wrap;
    padding-top: 2px;
}

.bva-actions-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
}

.bva-actions-row >>> .el-button + .el-button {
    margin-left: 0;
}

.bva-alert-gap {
    margin-top: 10px;
}

.bva-empty-card {
    background: #f8fafc;
    border: 1px dashed #cbd5e1;
    border-radius: 10px;
    padding: 28px 16px;
    text-align: center;
}

.bva-empty-icon {
    font-size: 28px;
    color: #64748b;
    margin-bottom: 8px;
}

.bva-empty-title {
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
}

.bva-empty-text {
    margin: 4px auto 0;
    font-size: 12.5px;
    color: #64748b;
    max-width: 520px;
}

.bva-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
    min-width: 0;
}

.bva-kpi-card {
    min-width: 0;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
}

.bva-kpi-card.is-danger {
    border-color: #fecaca;
    background: #fef2f2;
}

.bva-kpi-card.is-warn {
    border-color: #fde68a;
    background: #fffbeb;
}

.bva-kpi-card.is-ok {
    border-color: #bbf7d0;
    background: #f0fdf4;
}

.bva-kpi-label {
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.02em;
}

.bva-kpi-value {
    margin-top: 4px;
    font-size: 19px;
    font-weight: 700;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
    line-height: 1.25;
    word-break: break-word;
}

.bva-kpi-card.is-danger .bva-kpi-value {
    color: #b91c1c;
}

.bva-kpi-card.is-warn .bva-kpi-value {
    color: #b45309;
}

.bva-kpi-card.is-ok .bva-kpi-value {
    color: #15803d;
}

.bva-kpi-sub {
    margin-top: 3px;
    font-size: 11.5px;
    color: #64748b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.bva-section-toolbar {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
    margin-bottom: 10px;
}

.bva-section-head {
    min-width: 0;
    flex: 1 1 260px;
}

.bva-section-title {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: #0f172a;
}

.bva-section-sub {
    display: block;
    margin-top: 2px;
    font-size: 12px;
    color: #64748b;
    line-height: 1.35;
}

.bva-mb-10 {
    margin-bottom: 10px;
}

.bva-toolbar-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.bva-toolbar-actions >>> .el-button + .el-button {
    margin-left: 0;
}

.bva-pvca-wrap {
    width: 100%;
    min-width: 0;
}

.bva-pvca-box {
    width: 100%;
    height: 220px;
    min-width: 0;
}

.bva-pvca-box.is-single {
    height: 165px;
}

.bva-pca-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    width: 100%;
    min-width: 0;
}

.bva-pca-pane {
    min-width: 0;
    border: 1px solid #f1f5f9;
    border-radius: 8px;
    padding: 10px 8px 4px;
    background: #fcfdff;
}

.bva-pca-pane-title {
    font-size: 12.5px;
    font-weight: 600;
    color: #1e293b;
    text-align: center;
    margin-bottom: 2px;
}

.bva-pca-box {
    width: 100%;
    height: 310px;
    min-width: 0;
}

.bva-hint-card {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-size: 12.5px;
    color: #475569;
}

.bva-table-scroll {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

.bva-num {
    font-variant-numeric: tabular-nums;
}

.bva-sig {
    color: #1d4ed8;
    font-weight: 700;
}

.bva-muted {
    color: #94a3b8;
}

.bva-muted-strong {
    color: #475569;
    font-weight: 600;
}

.bva-bo-badge {
    display: inline-block;
    margin-left: 6px;
    padding: 1px 6px;
    border-radius: 4px;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    color: #1d4ed8;
    font-size: 10.5px;
    font-weight: 600;
    vertical-align: middle;
}

.bva-cell-flag {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
}

.bva-cell-flag.is-severe {
    background: #fee2e2;
    color: #b91c1c;
}

.bva-cell-flag.is-warn {
    background: #fef3c7;
    color: #92400e;
}

.bva-sev-pill {
    display: inline-block;
    min-width: 68px;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    text-align: center;
}

.bva-sev-pill.is-severe {
    background: #fee2e2;
    color: #991b1b;
}

.bva-sev-pill.is-moderate {
    background: #fef3c7;
    color: #92400e;
}

.bva-sev-pill.is-mild {
    background: #e0f2fe;
    color: #075985;
}

.bva-sev-pill.is-low {
    background: #dcfce7;
    color: #166534;
}

.bva-gentle-note {
    padding: 12px 14px;
    border-radius: 6px;
    background: #f8fafc;
    color: #475569;
    font-size: 12.5px;
}

.bva-warnings-box {
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 10px;
    padding: 12px 14px;
    color: #78350f;
}

.bva-warnings-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    margin-bottom: 6px;
}

.bva-warnings-list {
    margin: 0;
    padding-left: 18px;
    font-size: 12px;
    line-height: 1.5;
}

@media only screen and (max-width: 960px) {
    .bva-controls-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .bva-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .bva-pca-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}

@media only screen and (max-width: 640px) {
    .bva-card {
        padding: 12px;
    }

    .bva-controls-grid,
    .bva-kpi-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .bva-field-wide {
        grid-column: span 1;
    }

    .bva-actions-row >>> .el-button {
        width: 100%;
    }

    .bva-pca-box {
        height: 270px;
    }
}
</style>
