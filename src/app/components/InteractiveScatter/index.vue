<template>
    <div class="pandora-interactive-scatter" :class="{ 'is-loading': loading }">
        <!-- Top Control Strip -->
        <div class="scatter-toolbar">
            <div class="toolbar-group toolbar-left">
                <div v-if="displayTitle" class="scatter-title-badge" :title="displayTitle">
                    <span class="scatter-mode-dot" aria-hidden="true"></span>
                    <span class="scatter-title-text">{{ displayTitle }}</span>
                    <span v-if="pointCount > 0" class="scatter-count-chip tabular-num">{{ $t("components.InteractiveScatter.toolbar.points_short", { count: formatCount(pointCount) }) }}</span>
                </div>

                <div v-if="hasValidData" class="control-inline">
                    <span class="control-label">{{ $t("components.InteractiveScatter.toolbar.color_by") }}</span>
                    <el-select
                        v-model="activeColorBy"
                        size="mini"
                        class="color-by-select"
                        :placeholder="$t('components.InteractiveScatter.toolbar.color_by')"
                        @change="handleColorByChange"
                    >
                        <el-option :label="$t('components.InteractiveScatter.toolbar.color_none')" value="__none__"></el-option>
                        <el-option v-if="hasClusters" :label="$t('components.InteractiveScatter.toolbar.color_cluster')" value="__cluster__">
                            <span class="opt-row">
                                <i class="el-icon-connection opt-icon is-indigo" aria-hidden="true"></i>
                                <span>{{ $t("components.InteractiveScatter.toolbar.color_cluster") }}</span>
                                <span class="opt-meta tabular-num">{{ clusterCount }}</span>
                            </span>
                        </el-option>
                        <el-option v-if="hasMultiSplit" :label="$t('components.InteractiveScatter.toolbar.color_split')" value="__split__">
                            <span class="opt-row">
                                <i class="el-icon-s-operation opt-icon is-emerald" aria-hidden="true"></i>
                                <span>{{ $t("components.InteractiveScatter.toolbar.color_split") }}</span>
                            </span>
                        </el-option>
                        <el-option-group v-if="groupKeys.length > 0" :label="$t('components.InteractiveScatter.toolbar.group_columns')">
                            <el-option
                                v-for="gKey in groupKeys"
                                :key="'g_' + gKey"
                                :label="gKey"
                                :value="'group:' + gKey"
                            >
                                <span class="opt-row">
                                    <i class="el-icon-collection-tag opt-icon is-blue" aria-hidden="true"></i>
                                    <span class="opt-label-text">{{ gKey }}</span>
                                </span>
                            </el-option>
                        </el-option-group>
                        <el-option-group v-if="colorVarKeys.length > 0" :label="$t('components.InteractiveScatter.toolbar.continuous_variables')">
                            <el-option
                                v-for="cKey in colorVarKeys"
                                :key="'c_' + cKey"
                                :label="cKey"
                                :value="'cont:' + cKey"
                            >
                                <span class="opt-row">
                                    <i class="el-icon-odometer opt-icon is-amber" aria-hidden="true"></i>
                                    <span class="opt-label-text">{{ cKey }}</span>
                                </span>
                            </el-option>
                        </el-option-group>
                    </el-select>
                </div>

                <div v-if="hasValidData && normalizedLoadings.length > 0" class="control-inline loadings-switch-wrap">
                    <el-switch
                        v-model="showLoadings"
                        active-color="#4f46e5"
                        inactive-color="#cbd5e1"
                        :active-text="$t('components.InteractiveScatter.toolbar.show_loadings')"
                        @change="handleColorByChange"
                    ></el-switch>
                </div>
            </div>

            <div v-if="hasValidData" class="toolbar-group toolbar-right">
                <el-button-group class="lasso-btn-group">
                    <el-tooltip :content="$t('components.InteractiveScatter.toolbar.pan_hover_tooltip')" placement="top" :open-delay="200">
                        <el-button
                            size="mini"
                            :type="lassoMode === 'none' ? 'primary' : 'default'"
                            icon="el-icon-rank"
                            @click="setLassoMode('none')"
                        >
                            <span class="btn-text">{{ $t("components.InteractiveScatter.toolbar.pan_hover") }}</span>
                        </el-button>
                    </el-tooltip>
                    <el-tooltip :content="$t('components.InteractiveScatter.toolbar.box_lasso_tooltip')" placement="top" :open-delay="200">
                        <el-button
                            size="mini"
                            :type="lassoMode === 'rect' ? 'primary' : 'default'"
                            icon="el-icon-crop"
                            @click="setLassoMode('rect')"
                        >
                            <span class="btn-text">{{ $t("components.InteractiveScatter.toolbar.box_lasso") }}</span>
                        </el-button>
                    </el-tooltip>
                    <el-tooltip :content="$t('components.InteractiveScatter.toolbar.polygon_lasso_tooltip')" placement="top" :open-delay="200">
                        <el-button
                            size="mini"
                            :type="lassoMode === 'polygon' ? 'primary' : 'default'"
                            icon="el-icon-edit-outline"
                            @click="setLassoMode('polygon')"
                        >
                            <span class="btn-text">{{ $t("components.InteractiveScatter.toolbar.polygon_lasso") }}</span>
                        </el-button>
                    </el-tooltip>
                </el-button-group>

                <el-button
                    v-if="selectedPointIndices.length > 0 || secondaryPointIndices.length > 0"
                    size="mini"
                    type="danger"
                    plain
                    icon="el-icon-close"
                    @click="clearSelection"
                >
                    {{ $t("globals.common.clear") }}
                </el-button>

                <el-tooltip :content="$t('components.InteractiveScatter.toolbar.reset_zoom_tooltip')" placement="top" :open-delay="200">
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-refresh-left"
                        @click="resetZoom"
                    >
                        <span class="btn-text-lg">{{ $t("components.InteractiveScatter.toolbar.reset_zoom") }}</span>
                    </el-button>
                </el-tooltip>

                <el-tooltip :content="$t('components.InteractiveScatter.toolbar.export_png_tooltip')" placement="top" :open-delay="200">
                    <el-button
                        size="mini"
                        plain
                        icon="el-icon-picture-outline"
                        @click="exportPng"
                    >
                        <span class="btn-text-lg">{{ $t("components.InteractiveScatter.toolbar.export_png") }}</span>
                    </el-button>
                </el-tooltip>

                <el-tooltip :content="$t('components.InteractiveScatter.toolbar.export_svg_tooltip')" placement="top" :open-delay="200">
                    <el-button
                        size="mini"
                        plain
                        class="btn-export-svg"
                        icon="el-icon-document"
                        @click="exportSvg"
                    >
                        <span>{{ $t("components.InteractiveScatter.toolbar.svg") }}</span>
                    </el-button>
                </el-tooltip>

                <el-tooltip :content="isPinned ? $t('components.InteractiveScatter.toolbar.pin_tooltip_remove') : $t('components.InteractiveScatter.toolbar.pin_tooltip_add')" placement="top" :open-delay="200">
                    <el-button
                        size="mini"
                        :type="isPinned ? 'success' : 'default'"
                        :plain="!isPinned"
                        class="btn-pin-figure"
                        :icon="isPinned ? 'el-icon-check' : 'el-icon-paperclip'"
                        :loading="pinning"
                        @click="handleTogglePin"
                    >
                        <span>{{ isPinned ? $t("components.InteractiveScatter.toolbar.pinned") : $t("components.InteractiveScatter.toolbar.pin") }}</span>
                    </el-button>
                </el-tooltip>
            </div>
        </div>

        <!-- Subtle interaction hint when lasso active -->
        <div
            v-if="hasValidData && lassoMode !== 'none' && activeBrushTarget === 'B' && !hasCohortB"
            class="lasso-hint-strip is-cohort-b"
        >
            <i class="el-icon-aim" aria-hidden="true"></i>
            <span v-if="lassoMode === 'rect'">
                {{ $t("components.InteractiveScatter.lasso_hint.cohort_b_rect", { labelA: cohortALabel, count: formatCount(selectedRowIndices.length), labelB: cohortBLabel }) }}
            </span>
            <span v-else>
                {{ $t("components.InteractiveScatter.lasso_hint.cohort_b_polygon", { labelA: cohortALabel, count: formatCount(selectedRowIndices.length), labelB: cohortBLabel }) }}
            </span>
            <button type="button" class="hint-cancel-btn" @click="cancelCohortBMode">{{ $t("globals.buttons.cancel") }}</button>
        </div>
        <div v-else-if="hasValidData && lassoMode !== 'none' && selectedPointIndices.length === 0" class="lasso-hint-strip">
            <i class="el-icon-info" aria-hidden="true"></i>
            <span v-if="lassoMode === 'rect'">{{ $t("components.InteractiveScatter.lasso_hint.rect_prompt") }}</span>
            <span v-else>{{ $t("components.InteractiveScatter.lasso_hint.polygon_prompt") }}</span>
        </div>

        <!-- Chart Canvas Stage -->
        <div ref="stageEl" class="scatter-stage" :style="{ height: resolvedHeight }">
            <div
                v-if="loading"
                class="scatter-loading-overlay"
                :class="{ 'is-refresh': hasValidData }"
                role="status"
                aria-live="polite"
            >
                <span class="pandora-refresh-pill">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>{{ $t("components.InteractiveScatter.stage.loading") }}</span>
                </span>
            </div>

            <pandora-skeleton
                v-if="loading && !hasValidData"
                variant="scatter"
                :min-height="resolvedHeight"
                class="scatter-skeleton"
                :aria-label="$t('components.InteractiveScatter.stage.loading')"
            />

            <div v-else-if="!hasValidData && !loading" class="scatter-empty">
                <i class="el-icon-data-analysis scatter-empty-icon" aria-hidden="true"></i>
                <div class="scatter-empty-title">{{ $t("components.InteractiveScatter.stage.empty_title") }}</div>
                <div class="scatter-empty-desc">{{ $t("components.InteractiveScatter.stage.empty_desc") }}</div>
            </div>

            <div
                v-show="hasValidData"
                ref="chartCanvas"
                class="scatter-canvas"
                :class="['mode-' + lassoMode, { 'pandora-stage-refreshing': loading && hasValidData }]"
            ></div>
        </div>

        <!-- Floating Cohort Action Bar (slides up when samples are selected) -->
        <transition name="cohort-bar-slide">
            <div v-if="hasValidData && selectedRowIndices.length > 0" class="cohort-action-bar" role="region" :aria-label="$t('components.InteractiveScatter.cohort_bar.region_aria')">
                <div class="cohort-summary">
                    <div class="cohort-dual-pills">
                        <!-- Cohort A editable chip -->
                        <div
                            class="cohort-pill is-cohort-a"
                            :class="{ 'is-target': activeBrushTarget === 'A' && (hasCohortB || lassoMode !== 'none') }"
                            :title="$t('components.InteractiveScatter.cohort_bar.cohort_a_title')"
                            @click="setBrushTarget('A')"
                        >
                            <span class="cohort-badge-dot is-a" aria-hidden="true"></span>
                            <span class="cohort-tag-prefix">{{ $t("components.InteractiveScatter.cohort_bar.cohort_a_prefix") }}</span>
                            <input
                                v-if="editingCohort === 'A'"
                                ref="cohortAInput"
                                v-model="cohortADraft"
                                type="text"
                                maxlength="48"
                                class="cohort-label-input"
                                :aria-label="$t('components.InteractiveScatter.cohort_bar.cohort_a_input_aria')"
                                @click.stop
                                @keydown.enter.prevent="commitCohortLabel('A')"
                                @keydown.esc.prevent="cancelEditCohortLabel"
                                @blur="commitCohortLabel('A')"
                            />
                            <button
                                v-else
                                type="button"
                                class="cohort-label-btn"
                                :title="$t('components.InteractiveScatter.cohort_bar.cohort_a_rename_title')"
                                @click.stop="startEditCohortLabel('A')"
                            >
                                <span class="cohort-label-name">{{ cohortALabel }}</span>
                                <i class="el-icon-edit" aria-hidden="true"></i>
                            </button>
                            <strong class="cohort-count-text tabular-num">
                                ({{ formatCount(selectedRowIndices.length) }}<template v-if="!hasCohortB"> / {{ formatCount(pointCount) }} &middot; {{ selectedPctText }}</template>)
                            </strong>
                        </div>

                        <span class="cohort-vs-sep">{{ $t("components.InteractiveScatter.cohort_bar.vs") }}</span>

                        <!-- Cohort B chip or + Compare Cohort B toggle -->
                        <div
                            v-if="hasCohortB"
                            class="cohort-pill is-cohort-b"
                            :class="{ 'is-target': activeBrushTarget === 'B' }"
                            :title="$t('components.InteractiveScatter.cohort_bar.cohort_b_title')"
                            @click="setBrushTarget('B')"
                        >
                            <span class="cohort-badge-dot is-b" aria-hidden="true"></span>
                            <span class="cohort-tag-prefix">{{ $t("components.InteractiveScatter.cohort_bar.cohort_b_prefix") }}</span>
                            <input
                                v-if="editingCohort === 'B'"
                                ref="cohortBInput"
                                v-model="cohortBDraft"
                                type="text"
                                maxlength="48"
                                class="cohort-label-input"
                                :aria-label="$t('components.InteractiveScatter.cohort_bar.cohort_b_input_aria')"
                                @click.stop
                                @keydown.enter.prevent="commitCohortLabel('B')"
                                @keydown.esc.prevent="cancelEditCohortLabel"
                                @blur="commitCohortLabel('B')"
                            />
                            <button
                                v-else
                                type="button"
                                class="cohort-label-btn"
                                :title="$t('components.InteractiveScatter.cohort_bar.cohort_b_rename_title')"
                                @click.stop="startEditCohortLabel('B')"
                            >
                                <span class="cohort-label-name">{{ cohortBLabel }}</span>
                                <i class="el-icon-edit" aria-hidden="true"></i>
                            </button>
                            <strong class="cohort-count-text tabular-num">({{ formatCount(secondaryRowIndices.length) }})</strong>
                            <button
                                type="button"
                                class="cohort-clear-b-btn"
                                :title="$t('components.InteractiveScatter.cohort_bar.cohort_b_clear_title')"
                                :aria-label="$t('components.InteractiveScatter.cohort_bar.cohort_b_clear_aria')"
                                @click.stop="clearCohortB"
                            >
                                &times;
                            </button>
                        </div>

                        <span v-else-if="activeBrushTarget === 'B'" class="cohort-b-pending-pill">
                            <span class="pending-pulse" aria-hidden="true"></span>
                            <span>{{ $t("components.InteractiveScatter.cohort_bar.cohort_b_pending") }}</span>
                            <button type="button" class="pending-cancel-btn" @click="cancelCohortBMode">&times;</button>
                        </span>

                        <template v-else>
                            <span class="cohort-rest-text tabular-num">{{ $t("components.InteractiveScatter.cohort_bar.rest_with_count", { count: formatCount(unselectedCount) }) }}</span>
                            <el-button
                                size="mini"
                                plain
                                round
                                class="btn-compare-cohort-b"
                                icon="el-icon-plus"
                                @click="startCohortBSelection"
                            >
                                {{ $t("components.InteractiveScatter.cohort_bar.compare_cohort_b") }}
                            </el-button>
                        </template>

                        <span v-if="hasCohortB && dualExcludedCount > 0" class="cohort-excluded-note tabular-num">
                            {{ $t("components.InteractiveScatter.cohort_bar.outside_ab", { count: formatCount(dualExcludedCount) }) }}
                        </span>
                    </div>

                    <div v-if="!hasCohortB && selectedCompositionPills.length > 0" class="cohort-comp-pills">
                        <span
                            v-for="(pill, pIdx) in selectedCompositionPills"
                            :key="'comp_' + pIdx"
                            class="comp-pill"
                            :title="$t('components.InteractiveScatter.cohort_bar.composition_title', { label: pill.label, count: pill.count, pct: pill.pct })"
                        >
                            <span class="comp-dot" :style="{ backgroundColor: pill.color }"></span>
                            <span class="comp-label">{{ pill.label }}</span>
                            <span class="comp-val tabular-num">{{ pill.count }} ({{ pill.pct }}%)</span>
                        </span>
                    </div>
                </div>

                <div class="cohort-buttons">
                    <label
                        class="cohort-ann-col-wrap"
                        :title="$t('components.InteractiveScatter.cohort_bar.ann_col_title')"
                    >
                        <span class="cohort-ann-col-label">{{ $t("components.InteractiveScatter.cohort_bar.ann_col_label") }}</span>
                        <input
                            v-model="annotationColumn"
                            type="text"
                            maxlength="64"
                            class="cohort-ann-col-input"
                            :placeholder="defaultAnnotationColumn"
                            :aria-label="$t('components.InteractiveScatter.cohort_bar.ann_col_aria')"
                        />
                    </label>

                    <el-button
                        size="mini"
                        plain
                        round
                        icon="el-icon-download"
                        :loading="actionLoading.download"
                        :disabled="anyActionLoading && !actionLoading.download"
                        @click="handleDownloadCsv"
                    >
                        {{ hasCohortB ? $t("components.InteractiveScatter.cohort_bar.download_ab_csv") : $t("components.InteractiveScatter.cohort_bar.download_csv") }}
                    </el-button>

                    <el-dropdown
                        trigger="click"
                        placement="top-end"
                        @command="handleSaveWorkspaceCommand"
                    >
                        <el-button
                            size="mini"
                            type="success"
                            plain
                            round
                            icon="el-icon-folder-add"
                            :loading="actionLoading.save"
                            :disabled="anyActionLoading && !actionLoading.save"
                        >
                            {{ $t("components.InteractiveScatter.cohort_bar.save_to_workspace") }}
                            <i class="el-icon-arrow-down el-icon--right" aria-hidden="true"></i>
                        </el-button>
                        <el-dropdown-menu slot="dropdown">
                            <el-dropdown-item command="subset" icon="el-icon-document">
                                {{ $t("components.InteractiveScatter.cohort_bar.save_subset_item", { count: formatCount(selectedRowIndices.length) }) }}
                            </el-dropdown-item>
                            <el-dropdown-item
                                command="annotated"
                                icon="el-icon-collection-tag"
                                :disabled="!hasCohortB && unselectedCount < 1"
                            >
                                {{ hasCohortB ? $t("components.InteractiveScatter.cohort_bar.save_annotated_ab_item", { column: resolvedAnnotationColumn }) : $t("components.InteractiveScatter.cohort_bar.save_annotated_item", { column: resolvedAnnotationColumn }) }}
                            </el-dropdown-item>
                        </el-dropdown-menu>
                    </el-dropdown>

                    <el-tooltip
                        :disabled="canTrainVsRest"
                        :content="trainVsRestDisabledReason"
                        placement="top"
                    >
                        <span class="train-btn-tooltip-wrap">
                            <el-button
                                size="mini"
                                type="primary"
                                plain
                                round
                                icon="el-icon-right"
                                :loading="actionLoading.simon"
                                :disabled="!canTrainVsRest || (anyActionLoading && !actionLoading.simon)"
                                @click="handleSaveAndSendToSimon"
                            >
                                {{ $t("components.InteractiveScatter.cohort_bar.save_and_send_simon") }}
                            </el-button>
                        </span>
                    </el-tooltip>

                    <el-tooltip
                        :disabled="canTrainVsRest"
                        :content="trainVsRestDisabledReason"
                        placement="top"
                    >
                        <span class="train-btn-tooltip-wrap">
                            <el-button
                                size="mini"
                                type="primary"
                                round
                                class="btn-train-cohort"
                                icon="el-icon-cpu"
                                :loading="actionLoading.train"
                                :disabled="!canTrainVsRest || (anyActionLoading && !actionLoading.train)"
                                @click="handleTrainVsRest"
                            >
                                {{ hasCohortB ? $t("components.InteractiveScatter.cohort_bar.train_ml_ab") : $t("components.InteractiveScatter.cohort_bar.train_ml_vs_rest") }}
                            </el-button>
                        </span>
                    </el-tooltip>
                </div>

                <div v-if="lastSavedFile" class="cohort-saved-notice">
                    <i class="el-icon-circle-check" aria-hidden="true"></i>
                    <span v-if="lastSavedAnnotationColumn">
                        {{ $t("components.InteractiveScatter.cohort_bar.saved_notice_with_col", { filename: lastSavedFile.basename, column: lastSavedAnnotationColumn }) }}
                    </span>
                    <span v-else>
                        {{ $t("components.InteractiveScatter.cohort_bar.saved_notice", { filename: lastSavedFile.basename }) }}
                    </span>
                    <el-button type="text" size="mini" class="saved-open-link" @click="openFileInDiscovery(lastSavedFile)">
                        {{ $t("components.InteractiveScatter.cohort_bar.open_in_discovery") }}
                    </el-button>
                    <span class="saved-action-sep" aria-hidden="true">&middot;</span>
                    <el-button type="text" size="mini" class="saved-open-link" @click="sendFileToSimon(lastSavedFile, lastSavedAnnotationColumn)">
                        {{ $t("components.InteractiveScatter.cohort_bar.send_to_simon") }}
                    </el-button>
                </div>
            </div>
        </transition>

        <!-- Collapsible Live Lasso Bio-Inspector Strip -->
        <transition name="cohort-bar-slide">
            <div
                v-if="hasValidData && selectedRowIndices.length >= 1"
                class="bio-inspector-strip"
                role="region"
                :aria-label="$t('components.InteractiveScatter.bio_inspector.region_aria')"
            >
                <button
                    type="button"
                    class="bio-inspector-header"
                    :aria-expanded="bioInspectorOpen ? 'true' : 'false'"
                    @click="bioInspectorOpen = !bioInspectorOpen"
                >
                    <span class="bio-head-left">
                        <i class="el-icon-data-line bio-head-icon" aria-hidden="true"></i>
                        <strong class="bio-head-title">{{ $t("components.InteractiveScatter.bio_inspector.title") }}</strong>
                        <span class="bio-head-scope tabular-num">
                            {{ bioScopeLabel }}
                        </span>
                        <span v-if="inspectLoading" class="bio-status-chip is-loading">
                            <i class="el-icon-loading" aria-hidden="true"></i> {{ $t("components.InteractiveScatter.bio_inspector.computing") }}
                        </span>
                    </span>
                    <span class="bio-head-right">
                        <span
                            v-if="leakageDetectedCount > 0"
                            class="bio-shield-pill tabular-num"
                            :title="$t('components.InteractiveScatter.bio_inspector.leakage_shield_title')"
                        >
                            <i class="el-icon-lock" aria-hidden="true"></i>
                            {{ $tc("components.InteractiveScatter.bio_inspector.leakage_shield_pill", leakageDetectedCount, { count: leakageDetectedCount }) }}
                        </span>
                        <i :class="bioInspectorOpen ? 'el-icon-arrow-up' : 'el-icon-arrow-down'" class="bio-chevron" aria-hidden="true"></i>
                    </span>
                </button>

                <div v-show="bioInspectorOpen" class="bio-inspector-body">
                    <!-- Underpowered selection info banner -->
                    <div v-if="isInspectUnderpowered" class="bio-underpowered-banner" role="status">
                        <i class="el-icon-info" aria-hidden="true"></i>
                        <span>{{ underpoweredBannerText }}</span>
                    </div>

                    <!-- Instant 0ms client-side metadata purity & PCA direction hints -->
                    <div v-if="visibleInstantPurityChips.length > 0 || pcaLoadingHints.length > 0" class="bio-instant-row">
                        <div v-if="visibleInstantPurityChips.length > 0" class="bio-chip-group">
                            <span class="bio-sub-label">{{ $t("components.InteractiveScatter.bio_inspector.metadata_purity") }}</span>
                            <span
                                v-for="chip in visibleInstantPurityChips"
                                :key="'pur_' + chip.column"
                                class="bio-purity-chip"
                                :title="$t('components.InteractiveScatter.bio_inspector.purity_title', { column: chip.column, dominant: chip.dominantA, pctA: chip.pctA, labelA: cohortALabel, pctB: chip.pctB })"
                            >
                                <span class="pur-col">{{ chip.column }}:</span>
                                <strong class="pur-val">{{ chip.dominantA }}</strong>
                                <span class="pur-pct tabular-num">{{ chip.pctA }}%</span>
                                <span class="pur-vs tabular-num">{{ $t("components.InteractiveScatter.bio_inspector.vs_pct", { pct: chip.pctB }) }}</span>
                            </span>
                        </div>
                        <div v-if="pcaLoadingHints.length > 0" class="bio-chip-group">
                            <span class="bio-sub-label">{{ $t("components.InteractiveScatter.bio_inspector.pca_axis_direction") }}</span>
                            <span
                                v-for="hint in pcaLoadingHints"
                                :key="'pca_h_' + hint.name"
                                class="bio-loading-chip"
                                :class="hint.aligned >= 0 ? 'is-up' : 'is-down'"
                            >
                                {{ hint.aligned >= 0 ? "\u2191" : "\u2193" }} {{ hint.name }}
                            </span>
                        </div>
                    </div>

                    <!-- Categorical breakdown with chi-square / Fisher's exact + Cramer's V -->
                    <div v-if="inspectCategoricalItems.length > 0" class="bio-cat-section">
                        <span class="bio-sub-label">{{ $t("components.InteractiveScatter.bio_inspector.categorical_enrichment") }}</span>
                        <div class="bio-cat-grid">
                            <div
                                v-for="cat in inspectCategoricalItems"
                                :key="'cat_' + (cat.remapped || cat.column)"
                                class="bio-cat-card"
                                :title="$t('components.InteractiveScatter.bio_inspector.cat_card_title', { column: cat.column, dominant: cat.dominantA, countA: cat.countA, labelA: cohortALabel, pctA: cat.pctA, countB: cat.countB, pctB: cat.pctB })"
                            >
                                <span class="pur-col">{{ cat.column }}:</span>
                                <strong class="pur-val">{{ cat.dominantA }}</strong>
                                <span class="pur-pct tabular-num">{{ cat.pctA }}%</span>
                                <span class="pur-vs tabular-num">{{ $t("components.InteractiveScatter.bio_inspector.vs_pct", { pct: cat.pctB }) }}</span>
                                <template v-if="cat.hasTest">
                                    <span class="bio-cat-badge is-test">{{ cat.testLabel }}</span>
                                    <span class="bio-cat-badge tabular-num">p {{ cat.pText }}</span>
                                    <span
                                        v-if="cat.hasQ"
                                        class="bio-cat-badge tabular-num"
                                        :class="{ 'is-sig': cat.isSig }"
                                    >
                                        q {{ cat.qText }}
                                    </span>
                                    <span v-if="cat.hasV" class="bio-cat-badge is-v tabular-num">V = {{ cat.vText }}</span>
                                </template>
                            </div>
                        </div>
                    </div>

                    <!-- Async top numeric biomarker shifts -->
                    <div v-if="!isInspectUnderpowered && allInspectShifts.length > 0" class="bio-shifts-section">
                        <div class="bio-shifts-header">
                            <span class="bio-sub-label">
                                {{ $t("components.InteractiveScatter.bio_inspector.numeric_shifts") }}
                                <span class="bio-shifts-count tabular-num">
                                    {{ $t("components.InteractiveScatter.bio_inspector.numeric_shifts_count", { shown: inspectShifts.length, returned: allInspectShifts.length, tested: formatCount(inspectData.numericFeaturesTested || allInspectShifts.length) }) }}
                                </span>
                            </span>
                            <div class="bio-seg-toggle" role="group" :aria-label="$t('components.InteractiveScatter.bio_inspector.shift_test_aria')">
                                <button
                                    type="button"
                                    class="bio-seg-btn"
                                    :class="{ 'is-active': shiftTestMode === 'wilcoxon' }"
                                    :aria-pressed="shiftTestMode === 'wilcoxon' ? 'true' : 'false'"
                                    @click="setShiftTestMode('wilcoxon')"
                                >
                                    {{ $t("components.InteractiveScatter.bio_inspector.test_wilcoxon") }}
                                </button>
                                <button
                                    type="button"
                                    class="bio-seg-btn"
                                    :class="{ 'is-active': shiftTestMode === 'welch' }"
                                    :aria-pressed="shiftTestMode === 'welch' ? 'true' : 'false'"
                                    @click="setShiftTestMode('welch')"
                                >
                                    {{ $t("components.InteractiveScatter.bio_inspector.test_welch") }}
                                </button>
                            </div>
                        </div>

                        <!-- Compact ECharts Effect-Size Bar / Mini Volcano Preview -->
                        <div class="bio-chart-panel">
                            <div class="bio-chart-header">
                                <div class="bio-chart-header-left">
                                    <span class="bio-sub-label">{{ $t("components.InteractiveScatter.bio_inspector.preview_label") }}</span>
                                    <div class="bio-seg-toggle" role="group" :aria-label="$t('components.InteractiveScatter.bio_inspector.chart_mode_aria')">
                                        <button
                                            type="button"
                                            class="bio-seg-btn"
                                            :class="{ 'is-active': bioChartMode === 'hidden' }"
                                            :aria-pressed="bioChartMode === 'hidden' ? 'true' : 'false'"
                                            @click="setBioChartMode('hidden')"
                                        >
                                            {{ $t("components.InteractiveScatter.bio_inspector.mode_hidden") }}
                                        </button>
                                        <button
                                            type="button"
                                            class="bio-seg-btn"
                                            :class="{ 'is-active': bioChartMode === 'bars' }"
                                            :aria-pressed="bioChartMode === 'bars' ? 'true' : 'false'"
                                            @click="setBioChartMode('bars')"
                                        >
                                            {{ $t("components.InteractiveScatter.bio_inspector.mode_bars") }}
                                        </button>
                                        <button
                                            type="button"
                                            class="bio-seg-btn"
                                            :class="{ 'is-active': bioChartMode === 'volcano' }"
                                            :aria-pressed="bioChartMode === 'volcano' ? 'true' : 'false'"
                                            @click="setBioChartMode('volcano')"
                                        >
                                            {{ $t("components.InteractiveScatter.bio_inspector.mode_volcano") }}
                                        </button>
                                    </div>
                                </div>
                                <div v-if="bioChartMode !== 'hidden'" class="bio-chart-actions">
                                    <el-tooltip :content="$t('components.InteractiveScatter.bio_inspector.export_mini_svg_tooltip')" placement="top" :open-delay="200">
                                        <button
                                            type="button"
                                            class="bio-mini-icon-btn"
                                            :disabled="bioChartMode === 'volcano' && !hasVolcanoPoints"
                                            @click="exportBioChartSvg"
                                        >
                                            <i class="el-icon-document" aria-hidden="true"></i>
                                            <span>{{ $t("components.InteractiveScatter.toolbar.svg") }}</span>
                                        </button>
                                    </el-tooltip>
                                    <el-tooltip
                                        :content="isBioChartPinned ? $t('components.InteractiveScatter.bio_inspector.pin_mini_tooltip_remove') : $t('components.InteractiveScatter.bio_inspector.pin_mini_tooltip_add')"
                                        placement="top"
                                        :open-delay="200"
                                    >
                                        <button
                                            type="button"
                                            class="bio-mini-icon-btn"
                                            :class="{ 'is-pinned': isBioChartPinned }"
                                            :disabled="bioChartPinning || (bioChartMode === 'volcano' && !hasVolcanoPoints)"
                                            @click="handleTogglePinBioChart"
                                        >
                                            <i :class="isBioChartPinned ? 'el-icon-check' : 'el-icon-paperclip'" aria-hidden="true"></i>
                                            <span>{{ isBioChartPinned ? $t("components.InteractiveScatter.toolbar.pinned") : $t("components.InteractiveScatter.toolbar.pin") }}</span>
                                        </button>
                                    </el-tooltip>
                                </div>
                            </div>
                            <div v-if="bioChartMode !== 'hidden'" class="bio-chart-body">
                                <div v-if="bioChartMode === 'volcano' && !hasVolcanoPoints" class="bio-empty-inline bio-chart-empty">
                                    <span>{{ $t("components.InteractiveScatter.bio_inspector.no_volcano_points") }}</span>
                                </div>
                                <div
                                    v-else
                                    ref="bioInspectorChart"
                                    :key="'bio-chart-' + bioChartMode + '-' + shiftTestMode"
                                    class="bio-inspector-chart-canvas"
                                ></div>
                            </div>
                        </div>

                        <div class="bio-shifts-grid">
                            <div
                                v-for="feat in inspectShifts"
                                :key="'shift_' + shiftTestMode + '_' + (feat.remapped || feat.original)"
                                class="bio-shift-card"
                                :class="feat.isUp ? 'is-up' : 'is-down'"
                                :title="formatShiftTooltip(feat)"
                            >
                                <div class="shift-card-top">
                                    <span class="shift-dir-badge" :class="feat.isUp ? 'is-up' : 'is-down'" aria-hidden="true">
                                        {{ feat.isUp ? "\u2191" : "\u2193" }}
                                    </span>
                                    <span class="shift-feat-name">{{ feat.original }}</span>
                                    <span
                                        v-if="shiftTestMode === 'welch' && feat.hasLog2Fc"
                                        class="shift-lfc-badge tabular-num"
                                    >
                                        {{ $t("components.InteractiveScatter.bio_inspector.log2fc_badge", { value: feat.log2FcText }) }}
                                    </span>
                                </div>
                                <div class="shift-card-metrics tabular-num">
                                    <span class="shift-d">d = {{ feat.dText }}</span>
                                    <span class="shift-p">p {{ feat.pText }}</span>
                                    <span class="shift-fdr" :class="{ 'is-sig': feat.isSig }">q {{ feat.qText }}</span>
                                </div>
                                <div class="shift-card-detail tabular-num">
                                    <template v-if="shiftTestMode === 'welch'">
                                        {{ $t("components.InteractiveScatter.bio_inspector.mean_detail", { meanA: feat.meanAText, meanB: feat.meanBText, diff: feat.meanDiffText }) }}
                                    </template>
                                    <template v-else>
                                        {{ $t("components.InteractiveScatter.bio_inspector.median_detail", { medianA: feat.medianAText, medianB: feat.medianBText }) }}
                                    </template>
                                </div>
                            </div>
                        </div>
                        <div class="bio-shifts-foot">
                            <span class="bio-shifts-foot-left tabular-num">
                                <span v-if="shiftTestMode === 'welch'">
                                    {{ $t("components.InteractiveScatter.bio_inspector.foot_summary_welch", { returned: allInspectShifts.length, tested: formatCount(inspectData.numericFeaturesTested || allInspectShifts.length) }) }}
                                </span>
                                <span v-else>
                                    {{ $t("components.InteractiveScatter.bio_inspector.foot_summary_wilcoxon", { returned: allInspectShifts.length, tested: formatCount(inspectData.numericFeaturesTested || allInspectShifts.length) }) }}
                                </span>
                                <button
                                    v-if="allInspectShifts.length > 6"
                                    type="button"
                                    class="bio-toggle-more-btn"
                                    @click="showAllShifts = !showAllShifts"
                                >
                                    {{ showAllShifts ? $t("components.InteractiveScatter.bio_inspector.show_top_6") : $t("components.InteractiveScatter.bio_inspector.show_all", { count: allInspectShifts.length }) }}
                                </button>
                            </span>
                            <span class="bio-artifact-badge">
                                <i class="el-icon-document-checked" aria-hidden="true"></i>
                                {{ $t("components.InteractiveScatter.bio_inspector.artifact_ready", { filename: "cohort_bio_shifts.csv" }) }}
                            </span>
                        </div>
                    </div>
                    <div v-else-if="inspectLoading" class="bio-empty-inline">
                        <i class="el-icon-loading" aria-hidden="true"></i>
                        <span>{{ $t("components.InteractiveScatter.bio_inspector.loading_screen") }}</span>
                    </div>
                    <div v-else-if="inspectError" class="bio-empty-inline is-warn">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        <span>{{ inspectError }}</span>
                        <button type="button" class="bio-retry-btn" @click="triggerBioInspectNow">{{ $t("globals.common.retry") }}</button>
                    </div>
                    <div v-else-if="!isInspectUnderpowered && inspectData" class="bio-empty-inline">
                        <span>{{ $t("components.InteractiveScatter.bio_inspector.no_shifts") }}</span>
                    </div>
                </div>
            </div>
        </transition>

        <!-- 1-Click Express AutoML & Leakage Shield Modal -->
        <express-auto-ml-dialog
            :visible.sync="expressDialogVisible"
            :file-id="fileId"
            :file-name="fileName"
            :method-label="methodLabel"
            :mode="hasCohortB ? 'dual' : 'vs_rest'"
            :cohort-a-row-indices="selectedRowIndices"
            :cohort-b-row-indices="secondaryRowIndices"
            :all-row-indices="allRowIndices"
            :initial-label-a="cohortALabel"
            :initial-label-b="hasCohortB ? cohortBLabel : 'Other'"
            :inspect-data="inspectData"
            :inspect-loading="inspectLoading"
            :active-group-columns="activeGroupColumns"
            @saved-to-workspace="onExpressSavedToWorkspace"
            @launched="onExpressLaunched"
        />
    </div>
</template>

<script>
import axios from "axios";
import echarts, { PANDORA_PALETTE } from "@/utils/echartsCore";
import { exportCohortCsv, getDatasetTempPath, inspectCohortSelection, downloadSavedObject, resolveTempArtifactToken } from "@/api/plots";
import { uploadTempToWorkspace } from "@/api/backend";
import { updateDiscoveryStage } from "@/utils/closedLoopSession";
import { publishAssistantContext } from "@/utils/assistantBus";
import {
    togglePinFigure,
    isFigurePinned,
    subscribeFigurePack,
    setSessionArtifact,
    renderEchartsOptionToSvg,
} from "@/utils/figurePack";
import ExpressAutoMLDialog from "@/components/ExpressAutoMLDialog";

var FALLBACK_PALETTE = [
    "#4f46e5",
    "#059669",
    "#d97706",
    "#dc2626",
    "#2563eb",
    "#7c3aed",
    "#0891b2",
    "#db2777",
    "#65a30d",
    "#ea580c",
    "#0d9488",
    "#6366f1",
];

var VIRIDIS_STOPS = ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"];

function sanitizeCohortLabel(raw, fallback) {
    var text = String(raw === null || typeof raw === "undefined" ? "" : raw).trim();
    text = text.replace(/\s+/g, "_").replace(/[^A-Za-z0-9_.-]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "");
    return text ? text.slice(0, 48) : fallback;
}

var DEFAULT_ANNOTATION_COLUMN = "Cluster_Selection";
var PENDING_OUTCOME_STORAGE_KEY = "pandora:pendingAnalysisOutcome";

function toFiniteNumber(val) {
    if (val === null || typeof val === "undefined" || val === "" || typeof val === "boolean" || typeof val === "object") {
        return NaN;
    }
    var n = Number(val);
    return isFinite(n) ? n : NaN;
}

function formatPVal(val) {
    var n = toFiniteNumber(val);
    if (!isFinite(n)) {
        return "NA";
    }
    return formatFdr(n);
}

function formatStatNum(val) {
    var n = toFiniteNumber(val);
    if (!isFinite(n)) {
        return "NA";
    }
    var abs = Math.abs(n);
    if (abs > 0 && (abs >= 10000 || abs < 0.001)) {
        return n.toExponential(2);
    }
    if (abs >= 100) {
        return n.toFixed(1);
    }
    return n.toFixed(2);
}

function formatSignedNum(val) {
    var n = toFiniteNumber(val);
    if (!isFinite(n)) {
        return "NA";
    }
    return (n > 0 ? "+" : "") + formatStatNum(n);
}

function formatCramersV(val) {
    var n = toFiniteNumber(val);
    if (!isFinite(n)) {
        return "NA";
    }
    return n.toFixed(2);
}

function truncateAxisLabel(text, maxLen) {
    var s = String(text === null || typeof text === "undefined" ? "" : text);
    if (s.length <= maxLen) {
        return s;
    }
    return s.slice(0, Math.max(1, maxLen - 1)) + "\u2026";
}

function resolveWilcoxonQ(item) {
    if (!item || typeof item !== "object") {
        return NaN;
    }
    var primary = toFiniteNumber(item.qValue);
    if (isFinite(primary)) {
        return primary;
    }
    return toFiniteNumber(item.fdr);
}

function formatCohensD(val) {
    var n = toFiniteNumber(val);
    if (!isFinite(n)) {
        return "NA";
    }
    return (n > 0 ? "+" : "") + n.toFixed(2);
}

function formatFdr(val) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "NA";
    }
    if (n < 0.0001) {
        return "<1e-4";
    }
    if (n < 0.01) {
        return n.toFixed(4);
    }
    if (n < 0.1) {
        return n.toFixed(3);
    }
    return n.toFixed(2);
}

function csvEscape(val) {
    if (val === null || typeof val === "undefined") {
        return "";
    }
    var s = String(val);
    if (s.indexOf(",") !== -1 || s.indexOf('"') !== -1 || s.indexOf("\n") !== -1 || s.indexOf("\r") !== -1) {
        return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
}

function buildBioShiftsCsv(inspectData, meta) {
    var rows = [];
    rows.push(
        [
            "feature_original",
            "feature_remapped",
            "mode",
            "cohort_a_label",
            "cohort_b_label",
            "direction",
            "cohens_d",
            "mean_a",
            "mean_b",
            "mean_diff",
            "log2_fold_change",
            "median_a",
            "median_b",
            "median_diff",
            "p_value",
            "fdr",
            "q_value",
            "t_stat",
            "t_p_value",
            "t_q_value",
            "n_a",
            "n_b"
        ].join(",")
    );
    var shifts = inspectData && Array.isArray(inspectData.topNumericShifts) ? inspectData.topNumericShifts : [];
    for (var i = 0; i < shifts.length; i++) {
        var s = shifts[i];
        if (!s || typeof s !== "object") {
            continue;
        }
        rows.push(
            [
                csvEscape(s.original),
                csvEscape(s.remapped),
                csvEscape(meta.mode),
                csvEscape(meta.labelA),
                csvEscape(meta.labelB),
                csvEscape(s.direction || (Number(s.cohensD) >= 0 ? "up" : "down")),
                csvEscape(s.cohensD),
                csvEscape(s.meanA),
                csvEscape(s.meanB),
                csvEscape(s.meanDiff),
                csvEscape(s.log2FoldChange),
                csvEscape(s.medianA),
                csvEscape(s.medianB),
                csvEscape(s.medianDiff),
                csvEscape(s.pValue),
                csvEscape(s.fdr),
                csvEscape(s.qValue !== null && typeof s.qValue !== "undefined" ? s.qValue : s.fdr),
                csvEscape(s.tStat),
                csvEscape(s.tPValue),
                csvEscape(s.tQValue),
                csvEscape(s.nA),
                csvEscape(s.nB)
            ].join(",")
        );
    }
    return rows.join("\n") + "\n";
}

function summarizeIndicesDigest(arr) {
    if (!Array.isArray(arr) || arr.length === 0) {
        return "0";
    }
    var sum = 0;
    for (var i = 0; i < arr.length; i++) {
        sum = (sum * 31 + Number(arr[i] || 0)) % 1000000007;
    }
    return arr.length + ":" + arr[0] + ":" + arr[arr.length - 1] + ":" + sum;
}

function toArr(v) {
    if (Array.isArray(v)) {
        return v;
    }
    if (v !== null && typeof v !== "undefined") {
        return [v];
    }
    return [];
}

function escapeHtml(val) {
    return String(val === null || typeof val === "undefined" ? "" : val)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function sanitizeFilenameBase(name, fallback) {
    var raw = String(name || fallback || "cohort").replace(/\.csv$/i, "");
    var cleaned = raw.replace(/[^A-Za-z0-9_.-]/g, "_").replace(/^_+|_+$/g, "");
    return cleaned || fallback || "cohort";
}

function formatTimestampTag() {
    var d = new Date();
    var pad = function (n) {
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

function formatCoord(val) {
    var n = Number(val);
    if (!isFinite(n)) {
        return "NA";
    }
    var abs = Math.abs(n);
    if (abs > 0 && (abs >= 10000 || abs < 0.001)) {
        return n.toExponential(2);
    }
    return n.toFixed(3);
}

function percentile(sortedArr, p) {
    if (!sortedArr || sortedArr.length === 0) {
        return 0;
    }
    if (sortedArr.length === 1) {
        return sortedArr[0];
    }
    var idx = Math.max(0, Math.min(sortedArr.length - 1, (sortedArr.length - 1) * p));
    var lo = Math.floor(idx);
    var hi = Math.ceil(idx);
    if (lo === hi) {
        return sortedArr[lo];
    }
    return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * (idx - lo);
}

function normalizeLabelVal(v) {
    if (v === null || typeof v === "undefined" || v === "" || v === "NA") {
        return "NA";
    }
    return String(v);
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
        item_type: parseInt(raw.item_type, 10) || 1,
    };
}

export default {
    name: "InteractiveScatter",
    components: {
        "express-auto-ml-dialog": ExpressAutoMLDialog,
        ExpressAutoMLDialog: ExpressAutoMLDialog,
    },
    props: {
        interactiveData: {
            type: Object,
            default: null,
        },
        fileId: {
            type: [Number, String],
            default: null,
        },
        fileName: {
            type: String,
            default: "dataset",
        },
        height: {
            type: String,
            default: "520px",
        },
        defaultColorBy: {
            type: String,
            default: "",
        },
        loading: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        return {
            activeColorBy: "__none__",
            showLoadings: false,
            lassoMode: "none",
            activeBrushTarget: "A",
            selectedPointIndices: [],
            secondaryPointIndices: [],
            cohortALabel: "Selected",
            cohortBLabel: "Cohort_B",
            editingCohort: "",
            cohortADraft: "",
            cohortBDraft: "",
            bioInspectorOpen: true,
            shiftTestMode: "wilcoxon",
            bioChartMode: "bars",
            showAllShifts: false,
            bioChartPinning: false,
            inspectLoading: false,
            inspectData: null,
            inspectError: "",
            annotationColumn: DEFAULT_ANNOTATION_COLUMN,
            expressDialogVisible: false,
            pinning: false,
            figurePackVersion: 0,
            lastSavedFile: null,
            lastSavedAnnotationColumn: "",
            actionLoading: {
                download: false,
                save: false,
                simon: false,
                train: false
            }
        };
    },
    created() {
        this._chart = null;
        this._bioChart = null;
        this._bioChartEl = null;
        this._bioChartModeTouched = false;
        this._resizeObserver = null;
        this._windowResizeHandler = null;
        this._resizeTimer = null;
        this._brushTimer = null;
        this._inspectTimer = null;
        this._inspectSeq = 0;
        this._inspectCancelSource = null;
        this._unsubscribeFigurePack = null;
        this._seriesPointMaps = [];
        this._colorMap = {};
        this._actionCancelSource = null;
        this._suppressNextEmptyBrush = false;
        this._hasPersistentHalo = false;
        this._isUpdatingChart = false;
    },
    mounted() {
        this.syncDefaultColorBy();
        var self = this;
        if (typeof subscribeFigurePack === "function") {
            this._unsubscribeFigurePack = subscribeFigurePack(function () {
                self.figurePackVersion += 1;
            });
        }
        this.$nextTick(function () {
            if (self.hasValidData) {
                self.ensureChart();
                self.renderChart();
                self.syncDiscoverySession();
            }
            self.bindResizeObserver();
        });
    },
    beforeDestroy() {
        if (this._resizeTimer) {
            clearTimeout(this._resizeTimer);
            this._resizeTimer = null;
        }
        if (this._brushTimer) {
            clearTimeout(this._brushTimer);
            this._brushTimer = null;
        }
        if (this._inspectTimer) {
            clearTimeout(this._inspectTimer);
            this._inspectTimer = null;
        }
        if (this._inspectCancelSource) {
            this._inspectCancelSource.cancel("Component destroyed");
            this._inspectCancelSource = null;
        }
        if (this._actionCancelSource) {
            this._actionCancelSource.cancel("Component destroyed");
            this._actionCancelSource = null;
        }
        if (typeof this._unsubscribeFigurePack === "function") {
            this._unsubscribeFigurePack();
            this._unsubscribeFigurePack = null;
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        if (this._windowResizeHandler) {
            window.removeEventListener("resize", this._windowResizeHandler);
            this._windowResizeHandler = null;
        }
        this.disposeBioInspectorChart();
        if (this._chart) {
            this._chart.dispose();
            this._chart = null;
        }
    },
    computed: {
        palette() {
            return Array.isArray(PANDORA_PALETTE) && PANDORA_PALETTE.length > 0 ? PANDORA_PALETTE : FALLBACK_PALETTE;
        },
        resolvedHeight() {
            return this.height || "520px";
        },
        normalized() {
            var d = this.interactiveData;
            if (!d || typeof d !== "object") {
                return {
                    mode: "",
                    title: "",
                    xLabel: this.$t("components.InteractiveScatter.chart.dim_1"),
                    yLabel: this.$t("components.InteractiveScatter.chart.dim_2"),
                    x: [],
                    y: [],
                    rowIndices: [],
                    sampleLabels: [],
                    split: [],
                    clusters: [],
                    groups: {},
                    colorVars: {},
                    topLoadings: [],
                    count: 0,
                };
            }
            var rawX = toArr(d.x);
            var rawY = toArr(d.y);
            var n = Math.min(rawX.length, rawY.length);
            var x = [];
            var y = [];
            for (var i = 0; i < n; i++) {
                var xv = Number(rawX[i]);
                var yv = Number(rawY[i]);
                x.push(isFinite(xv) ? xv : NaN);
                y.push(isFinite(yv) ? yv : NaN);
            }

            var rawRows = toArr(d.rowIndices);
            var rowIndices = [];
            for (var r = 0; r < n; r++) {
                var rv = r < rawRows.length ? parseInt(rawRows[r], 10) : r + 1;
                rowIndices.push(isFinite(rv) ? rv : r + 1);
            }

            var rawLabels = toArr(d.sampleLabels);
            var sampleLabels = [];
            for (var s = 0; s < n; s++) {
                var lv = s < rawLabels.length && rawLabels[s] !== null && typeof rawLabels[s] !== "undefined"
                    ? String(rawLabels[s])
                    : this.$t("components.InteractiveScatter.chart.row_label", { row: rowIndices[s] });
                sampleLabels.push(lv);
            }

            var rawSplit = toArr(d.split);
            var split = rawSplit.length === n ? rawSplit.map(normalizeLabelVal) : [];

            var rawClusters = toArr(d.clusters);
            var clusters = rawClusters.length === n ? rawClusters.map(normalizeLabelVal) : [];

            var groups = {};
            if (d.groups && typeof d.groups === "object" && !Array.isArray(d.groups)) {
                var gKeys = Object.keys(d.groups);
                for (var g = 0; g < gKeys.length; g++) {
                    var gk = gKeys[g];
                    var gv = toArr(d.groups[gk]);
                    if (gv.length === n) {
                        groups[gk] = gv.map(normalizeLabelVal);
                    }
                }
            }

            var colorVars = {};
            if (d.colorVars && typeof d.colorVars === "object" && !Array.isArray(d.colorVars)) {
                var cKeys = Object.keys(d.colorVars);
                for (var c = 0; c < cKeys.length; c++) {
                    var ck = cKeys[c];
                    var cv = toArr(d.colorVars[ck]);
                    if (cv.length === n) {
                        colorVars[ck] = cv.map(function (val) {
                            if (val === null || typeof val === "undefined" || val === "" || val === "NA") {
                                return NaN;
                            }
                            var num = Number(val);
                            return isFinite(num) ? num : NaN;
                        });
                    }
                }
            }

            var rawLoadings = toArr(d.topLoadings);
            var topLoadings = [];
            for (var l = 0; l < rawLoadings.length; l++) {
                var ld = rawLoadings[l];
                if (!ld || typeof ld !== "object") {
                    continue;
                }
                var lx = Number(typeof ld.x !== "undefined" ? ld.x : (typeof ld.dx !== "undefined" ? ld.dx : ld.pc1));
                var ly = Number(typeof ld.y !== "undefined" ? ld.y : (typeof ld.dy !== "undefined" ? ld.dy : ld.pc2));
                var lName = ld.feature || ld.label || ld.name || ld.variable || "";
                if (isFinite(lx) && isFinite(ly) && lName) {
                    topLoadings.push({
                        name: String(lName),
                        x: lx,
                        y: ly,
                    });
                }
            }

            return {
                mode: d.mode ? String(d.mode) : "",
                title: d.title ? String(d.title) : "",
                xLabel: d.xLabel ? String(d.xLabel) : this.$t("components.InteractiveScatter.chart.dim_1"),
                yLabel: d.yLabel ? String(d.yLabel) : this.$t("components.InteractiveScatter.chart.dim_2"),
                x: x,
                y: y,
                rowIndices: rowIndices,
                sampleLabels: sampleLabels,
                split: split,
                clusters: clusters,
                groups: groups,
                colorVars: colorVars,
                topLoadings: topLoadings,
                count: n,
            };
        },
        pointCount() {
            return this.normalized.count;
        },
        hasValidData() {
            return this.pointCount > 0;
        },
        displayTitle() {
            if (this.normalized.title) {
                return this.normalized.title;
            }
            if (this.normalized.mode) {
                return this.$t("components.InteractiveScatter.chart.embedding_suffix", { mode: this.normalized.mode.toUpperCase() });
            }
            return "";
        },
        bioScopeLabel() {
            return this.$t("components.InteractiveScatter.bio_inspector.scope", {
                labelA: this.cohortALabel,
                countA: this.formatCount(this.selectedRowIndices.length),
                labelB: this.hasCohortB ? this.cohortBLabel : this.$t("components.InteractiveScatter.cohort_bar.rest"),
                countB: this.formatCount(this.hasCohortB ? this.secondaryRowIndices.length : this.unselectedCount),
            });
        },
        hasClusters() {
            if (this.normalized.clusters.length !== this.pointCount || this.pointCount === 0) {
                return false;
            }
            return this.normalized.clusters.some(function (v) {
                return v !== "NA";
            });
        },
        clusterCount() {
            if (!this.hasClusters) {
                return 0;
            }
            var seen = Object.create(null);
            var cnt = 0;
            for (var i = 0; i < this.normalized.clusters.length; i++) {
                var val = this.normalized.clusters[i];
                if (!seen[val]) {
                    seen[val] = true;
                    cnt += 1;
                }
            }
            return cnt;
        },
        hasMultiSplit() {
            if (this.normalized.split.length !== this.pointCount || this.pointCount === 0) {
                return false;
            }
            var seen = Object.create(null);
            var cnt = 0;
            for (var i = 0; i < this.normalized.split.length; i++) {
                var val = this.normalized.split[i];
                if (val !== "NA" && !seen[val]) {
                    seen[val] = true;
                    cnt += 1;
                }
            }
            return cnt > 1;
        },
        groupKeys() {
            return Object.keys(this.normalized.groups);
        },
        colorVarKeys() {
            return Object.keys(this.normalized.colorVars);
        },
        normalizedLoadings() {
            return this.normalized.topLoadings;
        },
        allRowIndices() {
            return this.normalized.rowIndices.slice();
        },
        selectedRowIndices() {
            var rows = this.normalized.rowIndices;
            var out = [];
            for (var i = 0; i < this.selectedPointIndices.length; i++) {
                var idx = this.selectedPointIndices[i];
                if (idx >= 0 && idx < rows.length) {
                    out.push(rows[idx]);
                }
            }
            return out;
        },
        secondaryRowIndices() {
            var rows = this.normalized.rowIndices;
            var out = [];
            for (var i = 0; i < this.secondaryPointIndices.length; i++) {
                var idx = this.secondaryPointIndices[i];
                if (idx >= 0 && idx < rows.length) {
                    out.push(rows[idx]);
                }
            }
            return out;
        },
        hasCohortB() {
            return this.secondaryPointIndices.length > 0;
        },
        unselectedCount() {
            return Math.max(0, this.pointCount - this.selectedRowIndices.length);
        },
        dualExcludedCount() {
            if (!this.hasCohortB) {
                return 0;
            }
            return Math.max(0, this.pointCount - this.selectedRowIndices.length - this.secondaryRowIndices.length);
        },
        selectedPctText() {
            if (this.pointCount <= 0) {
                return "0%";
            }
            var pct = (this.selectedRowIndices.length / this.pointCount) * 100;
            if (pct > 0 && pct < 0.1) {
                return "<0.1%";
            }
            return pct.toFixed(1) + "%";
        },
        methodLabel() {
            var m = String(this.normalized.mode || "").toLowerCase();
            if (m === "pca") {
                return "PCA";
            }
            if (m === "mca") {
                return "MCA";
            }
            if (m === "tsne" || m === "t-sne") {
                return "t-SNE";
            }
            if (m === "umap") {
                return "UMAP";
            }
            return this.normalized.mode ? this.normalized.mode.toUpperCase() : this.$t("components.InteractiveScatter.chart.embedding_generic");
        },
        activeColorLabel() {
            if (!this.activeColorBy || this.activeColorBy === "__none__") {
                return this.$t("components.InteractiveScatter.toolbar.color_uniform");
            }
            if (this.activeColorBy === "__cluster__") {
                return this.$t("components.InteractiveScatter.toolbar.color_cluster");
            }
            if (this.activeColorBy === "__split__") {
                return this.$t("components.InteractiveScatter.toolbar.color_split");
            }
            if (this.activeColorBy.indexOf("group:") === 0) {
                return this.activeColorBy.slice(6);
            }
            if (this.activeColorBy.indexOf("cont:") === 0) {
                return this.activeColorBy.slice(5);
            }
            return this.activeColorBy;
        },
        activeGroupColumns() {
            return this.groupKeys.slice();
        },
        figureSignature() {
            var d = this.normalized;
            return [
                "discovery_scatter",
                String(this.fileId || this.fileName || "ds"),
                String(d.mode || "emb"),
                String(d.xLabel || ""),
                String(d.yLabel || ""),
                String(this.activeColorBy || "__none__"),
                this.showLoadings ? "L1" : "L0",
                "A:" + this.cohortALabel + ":" + summarizeIndicesDigest(this.selectedRowIndices),
                this.hasCohortB
                    ? "B:" + this.cohortBLabel + ":" + summarizeIndicesDigest(this.secondaryRowIndices)
                    : "B:rest",
            ].join("|");
        },
        isPinned() {
            // Read reactive counter bumped by subscribeFigurePack
            var v = this.figurePackVersion;
            if (v < 0 || !this.hasValidData) {
                return false;
            }
            return typeof isFigurePinned === "function" ? Boolean(isFigurePinned(this.figureSignature)) : false;
        },
        bioChartFigureSignature() {
            return [
                "discovery_cohort_bio_chart",
                String(this.fileId || this.fileName || "ds"),
                String(this.bioChartMode || "bars"),
                String(this.shiftTestMode || "wilcoxon"),
                "A:" + this.cohortALabel + ":" + summarizeIndicesDigest(this.selectedRowIndices),
                this.hasCohortB
                    ? "B:" + this.cohortBLabel + ":" + summarizeIndicesDigest(this.secondaryRowIndices)
                    : "B:rest"
            ].join("|");
        },
        isBioChartPinned() {
            var v = this.figurePackVersion;
            if (v < 0 || !this.canShowBioChart || this.bioChartMode === "hidden") {
                return false;
            }
            return typeof isFigurePinned === "function" ? Boolean(isFigurePinned(this.bioChartFigureSignature)) : false;
        },
        defaultAnnotationColumn() {
            return DEFAULT_ANNOTATION_COLUMN;
        },
        resolvedAnnotationColumn() {
            return sanitizeCohortLabel(this.annotationColumn, DEFAULT_ANNOTATION_COLUMN);
        },
        canTrainVsRest() {
            if (this.hasCohortB) {
                return this.selectedRowIndices.length >= 2 && this.secondaryRowIndices.length >= 2;
            }
            return this.selectedRowIndices.length >= 2 && this.unselectedCount >= 2;
        },
        trainVsRestDisabledReason() {
            if (this.selectedRowIndices.length < 2) {
                return this.$t("components.InteractiveScatter.cohort_bar.disabled_need_a");
            }
            if (this.hasCohortB && this.secondaryRowIndices.length < 2) {
                return this.$t("components.InteractiveScatter.cohort_bar.disabled_need_b");
            }
            if (!this.hasCohortB && this.unselectedCount < 2) {
                return this.$t("components.InteractiveScatter.cohort_bar.disabled_need_rest");
            }
            return "";
        },
        anyActionLoading() {
            return Boolean(
                this.actionLoading.download ||
                this.actionLoading.save ||
                this.actionLoading.simon ||
                this.actionLoading.train
            );
        },
        cohortASet() {
            var map = Object.create(null);
            for (var i = 0; i < this.selectedPointIndices.length; i++) {
                map[this.selectedPointIndices[i]] = true;
            }
            return map;
        },
        cohortBSet() {
            var map = Object.create(null);
            for (var i = 0; i < this.secondaryPointIndices.length; i++) {
                map[this.secondaryPointIndices[i]] = true;
            }
            return map;
        },
        instantPurityChips() {
            var nA = this.selectedPointIndices.length;
            if (nA < 2) {
                return [];
            }
            var d = this.normalized;
            var sources = [];
            for (var g = 0; g < this.groupKeys.length; g++) {
                var gk = this.groupKeys[g];
                sources.push({ column: gk, values: d.groups[gk] });
            }
            if (this.hasClusters) {
                sources.push({ column: this.$t("components.InteractiveScatter.toolbar.color_cluster"), values: d.clusters });
            }
            if (sources.length === 0) {
                return [];
            }
            var aSet = this.cohortASet;
            var useDual = this.hasCohortB;
            var compIndices = [];
            if (useDual) {
                compIndices = this.secondaryPointIndices;
            } else {
                for (var idx = 0; idx < d.count; idx++) {
                    if (!aSet[idx]) {
                        compIndices.push(idx);
                    }
                }
            }
            var nB = compIndices.length;
            var chips = [];
            for (var s = 0; s < sources.length; s++) {
                var vals = sources[s].values;
                if (!Array.isArray(vals) || vals.length !== d.count) {
                    continue;
                }
                var countsA = Object.create(null);
                var bestLvl = "";
                var bestCnt = 0;
                for (var i = 0; i < nA; i++) {
                    var lv = vals[this.selectedPointIndices[i]] || "NA";
                    countsA[lv] = (countsA[lv] || 0) + 1;
                    if (countsA[lv] > bestCnt) {
                        bestCnt = countsA[lv];
                        bestLvl = lv;
                    }
                }
                var cntB = 0;
                for (var j = 0; j < nB; j++) {
                    if ((vals[compIndices[j]] || "NA") === bestLvl) {
                        cntB += 1;
                    }
                }
                chips.push({
                    column: sources[s].column,
                    dominantA: bestLvl,
                    pctA: Math.round((bestCnt / nA) * 100),
                    pctB: nB > 0 ? Math.round((cntB / nB) * 100) : 0,
                });
                if (chips.length >= 4) {
                    break;
                }
            }
            return chips;
        },
        pcaLoadingHints() {
            var loadings = this.normalizedLoadings;
            var nA = this.selectedPointIndices.length;
            if (loadings.length === 0 || nA < 2) {
                return [];
            }
            var d = this.normalized;
            var aSet = this.cohortASet;
            var sumAx = 0;
            var sumAy = 0;
            var cntA = 0;
            for (var i = 0; i < nA; i++) {
                var ai = this.selectedPointIndices[i];
                if (isFinite(d.x[ai]) && isFinite(d.y[ai])) {
                    sumAx += d.x[ai];
                    sumAy += d.y[ai];
                    cntA += 1;
                }
            }
            var compIndices = this.hasCohortB ? this.secondaryPointIndices : null;
            var sumBx = 0;
            var sumBy = 0;
            var cntB = 0;
            if (compIndices) {
                for (var b = 0; b < compIndices.length; b++) {
                    var bi = compIndices[b];
                    if (isFinite(d.x[bi]) && isFinite(d.y[bi])) {
                        sumBx += d.x[bi];
                        sumBy += d.y[bi];
                        cntB += 1;
                    }
                }
            } else {
                for (var r = 0; r < d.count; r++) {
                    if (!aSet[r] && isFinite(d.x[r]) && isFinite(d.y[r])) {
                        sumBx += d.x[r];
                        sumBy += d.y[r];
                        cntB += 1;
                    }
                }
            }
            if (cntA === 0 || cntB === 0) {
                return [];
            }
            var dx = sumAx / cntA - sumBx / cntB;
            var dy = sumAy / cntA - sumBy / cntB;
            var norm = Math.sqrt(dx * dx + dy * dy);
            if (!isFinite(norm) || norm <= 1e-9) {
                return [];
            }
            var ux = dx / norm;
            var uy = dy / norm;
            var scored = loadings.map(function (ld) {
                return {
                    name: ld.name,
                    aligned: ld.x * ux + ld.y * uy,
                };
            });
            scored.sort(function (a, b) {
                return Math.abs(b.aligned) - Math.abs(a.aligned);
            });
            return scored.slice(0, 3);
        },
        isInspectUnderpowered() {
            return Boolean(this.inspectData && this.inspectData.underpowered === true);
        },
        underpoweredBannerText() {
            if (
                this.inspectData &&
                typeof this.inspectData.underpoweredMessage === "string" &&
                this.inspectData.underpoweredMessage.trim()
            ) {
                return this.inspectData.underpoweredMessage;
            }
            return this.$t("components.InteractiveScatter.bio_inspector.underpowered_default");
        },
        inspectCategoricalItems() {
            if (!this.inspectData || !Array.isArray(this.inspectData.categoricalBreakdown)) {
                return [];
            }
            var out = [];
            for (var i = 0; i < this.inspectData.categoricalBreakdown.length; i++) {
                var item = this.inspectData.categoricalBreakdown[i];
                if (!item || typeof item !== "object") {
                    continue;
                }
                var colName = typeof item.column === "string" && item.column ? item.column : (item.original || item.remapped || "");
                if (!colName) {
                    continue;
                }
                var levels = Array.isArray(item.levels) ? item.levels : [];
                var topLevel = levels.length > 0 ? levels[0] : null;
                var pVal = toFiniteNumber(item.pValue);
                var qVal = toFiniteNumber(item.qValue);
                var vVal = toFiniteNumber(item.cramersV);
                var purityVal = toFiniteNumber(item.purityA);
                var topPctA = topLevel ? toFiniteNumber(topLevel.pctA) : NaN;
                var topPctB = topLevel ? toFiniteNumber(topLevel.pctB) : NaN;
                var topCntA = topLevel ? toFiniteNumber(topLevel.countA) : NaN;
                var topCntB = topLevel ? toFiniteNumber(topLevel.countB) : NaN;
                var testRaw = typeof item.testUsed === "string" ? item.testUsed.toLowerCase() : "";
                var domLabel = typeof item.dominantA === "string" && item.dominantA
                    ? item.dominantA
                    : (topLevel && topLevel.level !== null && typeof topLevel.level !== "undefined" ? String(topLevel.level) : "NA");
                out.push({
                    column: colName,
                    remapped: item.remapped || colName,
                    dominantA: domLabel,
                    pctA: isFinite(topPctA) ? topPctA : (isFinite(purityVal) ? Math.round(purityVal * 1000) / 10 : 0),
                    pctB: isFinite(topPctB) ? topPctB : 0,
                    countA: isFinite(topCntA) ? topCntA : 0,
                    countB: isFinite(topCntB) ? topCntB : 0,
                    hasTest: isFinite(pVal),
                    testLabel: testRaw === "fisher" ? this.$t("components.InteractiveScatter.bio_inspector.test_fisher") : this.$t("components.InteractiveScatter.bio_inspector.test_chisq"),
                    pText: formatPVal(pVal),
                    hasQ: isFinite(qVal),
                    qText: formatPVal(qVal),
                    isSig: isFinite(qVal) && qVal < 0.05,
                    hasV: isFinite(vVal),
                    vText: formatCramersV(vVal)
                });
            }
            return out;
        },
        visibleInstantPurityChips() {
            var chips = this.instantPurityChips;
            if (chips.length === 0 || this.inspectCategoricalItems.length === 0) {
                return chips;
            }
            var seen = Object.create(null);
            for (var i = 0; i < this.inspectCategoricalItems.length; i++) {
                var cat = this.inspectCategoricalItems[i];
                if (cat.column) {
                    seen[String(cat.column).toLowerCase()] = true;
                }
                if (cat.remapped) {
                    seen[String(cat.remapped).toLowerCase()] = true;
                }
            }
            return chips.filter(function(chip) {
                return !seen[String(chip.column || "").toLowerCase()];
            });
        },
        allInspectShifts() {
            if (!this.inspectData || this.isInspectUnderpowered || !Array.isArray(this.inspectData.topNumericShifts)) {
                return [];
            }
            var isWelch = this.shiftTestMode === "welch";
            var mapped = [];
            for (var i = 0; i < this.inspectData.topNumericShifts.length; i++) {
                var item = this.inspectData.topNumericShifts[i];
                if (!item || typeof item !== "object") {
                    continue;
                }
                var dVal = toFiniteNumber(item.cohensD);
                var wilcoxP = toFiniteNumber(item.pValue);
                var wilcoxQ = resolveWilcoxonQ(item);
                var welchP = toFiniteNumber(item.tPValue);
                var welchQ = toFiniteNumber(item.tQValue);
                var activeP = isWelch ? welchP : wilcoxP;
                var activeQ = isWelch ? welchQ : wilcoxQ;
                var log2FcVal = toFiniteNumber(item.log2FoldChange);
                var hasLog2Fc = isFinite(log2FcVal);
                var isUp = item.direction ? String(item.direction).toLowerCase() === "up" : (!isFinite(dVal) || dVal >= 0);
                mapped.push(
                    Object.assign({}, item, {
                        isUp: isUp,
                        _sortQ: isFinite(activeQ) ? activeQ : Infinity,
                        _sortAbsD: isFinite(dVal) ? Math.abs(dVal) : -1,
                        dText: formatCohensD(dVal),
                        pText: formatPVal(activeP),
                        qText: formatPVal(activeQ),
                        fdrText: formatPVal(wilcoxQ),
                        isSig: isFinite(activeQ) && activeQ < 0.05,
                        meanAText: formatStatNum(item.meanA),
                        meanBText: formatStatNum(item.meanB),
                        meanDiffText: formatSignedNum(item.meanDiff),
                        medianAText: formatStatNum(item.medianA),
                        medianBText: formatStatNum(item.medianB),
                        hasLog2Fc: hasLog2Fc,
                        log2FcText: hasLog2Fc ? formatSignedNum(log2FcVal) : ""
                    })
                );
            }
            if (isWelch) {
                mapped.sort(function(a, b) {
                    if (a._sortQ !== b._sortQ) {
                        return a._sortQ - b._sortQ;
                    }
                    return b._sortAbsD - a._sortAbsD;
                });
            }
            return mapped;
        },
        inspectShifts() {
            if (this.showAllShifts) {
                return this.allInspectShifts;
            }
            return this.allInspectShifts.slice(0, 6);
        },
        hasVolcanoPoints() {
            if (!this.inspectData || !Array.isArray(this.inspectData.volcanoPoints)) {
                return false;
            }
            var isWelch = this.shiftTestMode === "welch";
            for (var i = 0; i < this.inspectData.volcanoPoints.length; i++) {
                var pt = this.inspectData.volcanoPoints[i];
                if (!pt || typeof pt !== "object") {
                    continue;
                }
                var eff = toFiniteNumber(pt.effect);
                var yVal = toFiniteNumber(isWelch ? pt.negLog10TQ : pt.negLog10Q);
                if (isFinite(eff) && isFinite(yVal)) {
                    return true;
                }
            }
            return false;
        },
        canShowBioChart() {
            return !this.isInspectUnderpowered && this.allInspectShifts.length > 0;
        },
        leakageDetectedCount() {
            var seen = Object.create(null);
            var cnt = 0;
            var cands = this.inspectData && Array.isArray(this.inspectData.leakageCandidates) ? this.inspectData.leakageCandidates : [];
            for (var i = 0; i < cands.length; i++) {
                var c = cands[i];
                var key = c ? String(c.original || c.remapped || "").toLowerCase() : "";
                if (key && !seen[key]) {
                    seen[key] = true;
                    cnt += 1;
                }
            }
            for (var g = 0; g < this.groupKeys.length; g++) {
                var gk = String(this.groupKeys[g] || "").toLowerCase();
                if (gk && !seen[gk]) {
                    seen[gk] = true;
                    cnt += 1;
                }
            }
            return cnt;
        },
        selectedCompositionPills() {
            if (this.selectedPointIndices.length === 0) {
                return [];
            }
            var labelsArr = null;
            if (this.activeColorBy === "__cluster__" && this.hasClusters) {
                labelsArr = this.normalized.clusters;
            } else if (this.activeColorBy === "__split__" && this.hasMultiSplit) {
                labelsArr = this.normalized.split;
            } else if (this.activeColorBy.indexOf("group:") === 0) {
                var gk = this.activeColorBy.slice(6);
                if (this.normalized.groups[gk]) {
                    labelsArr = this.normalized.groups[gk];
                }
            }
            if (!labelsArr) {
                if (this.hasClusters) {
                    labelsArr = this.normalized.clusters;
                } else if (this.groupKeys.length > 0) {
                    labelsArr = this.normalized.groups[this.groupKeys[0]];
                } else if (this.hasMultiSplit) {
                    labelsArr = this.normalized.split;
                }
            }
            if (!labelsArr) {
                return [];
            }
            var counts = Object.create(null);
            var order = [];
            for (var i = 0; i < this.selectedPointIndices.length; i++) {
                var idx = this.selectedPointIndices[i];
                var lbl = labelsArr[idx] || "NA";
                if (typeof counts[lbl] === "undefined") {
                    counts[lbl] = 0;
                    order.push(lbl);
                }
                counts[lbl] += 1;
            }
            order.sort(function (a, b) {
                return counts[b] - counts[a];
            });
            var total = this.selectedPointIndices.length;
            var pal = this.palette;
            var colorMap = this._colorMap || {};
            return order.slice(0, 4).map(function (lbl, idx) {
                return {
                    label: lbl,
                    count: counts[lbl],
                    pct: Math.round((counts[lbl] / total) * 100),
                    color: colorMap[lbl] || (lbl === "NA" ? "#94a3b8" : pal[idx % pal.length]),
                };
            });
        },
    },
    watch: {
        "$i18n.locale"() {
            if (this.hasValidData) {
                this.renderChart();
            }
            if (this.bioInspectorOpen && this.canShowBioChart) {
                this.scheduleRenderBioInspectorChart();
            }
        },
        interactiveData() {
            this.selectedPointIndices = [];
            this.secondaryPointIndices = [];
            this.activeBrushTarget = "A";
            this.editingCohort = "";
            this._hasPersistentHalo = false;
            this._suppressNextEmptyBrush = false;
            this.resetBioInspector();
            this._bioChartModeTouched = false;
            this.bioChartMode = "bars";
            this.shiftTestMode = "wilcoxon";
            this.showAllShifts = false;
            this.annotationColumn = DEFAULT_ANNOTATION_COLUMN;
            this.lastSavedFile = null;
            this.lastSavedAnnotationColumn = "";
            this.showLoadings = false;
            this.syncDefaultColorBy();
            var self = this;
            this.$nextTick(function () {
                if (self.hasValidData) {
                    self.ensureChart();
                    self.renderChart();
                    self.applyBrushCursor();
                    self.syncDiscoverySession();
                } else if (self._chart) {
                    self._chart.clear();
                }
            });
        },
        defaultColorBy() {
            this.syncDefaultColorBy();
            if (this.hasValidData) {
                this.renderChart();
            }
        },
        height() {
            var self = this;
            this.$nextTick(function() {
                if (self._chart) {
                    self._chart.resize();
                }
                if (self._bioChart && (typeof self._bioChart.isDisposed !== "function" || !self._bioChart.isDisposed())) {
                    self._bioChart.resize();
                }
            });
        },
        bioInspectorOpen(open) {
            if (open) {
                this.scheduleRenderBioInspectorChart();
            }
        }
    },
    methods: {
        resolveColorByKey(raw) {
            if (!raw || raw === "__none__") {
                return raw === "__none__" ? "__none__" : null;
            }
            if (raw === "__cluster__" && this.hasClusters) {
                return "__cluster__";
            }
            if (raw === "__split__" && this.hasMultiSplit) {
                return "__split__";
            }
            if (raw.indexOf("group:") === 0 && this.normalized.groups[raw.slice(6)]) {
                return raw;
            }
            if (raw.indexOf("cont:") === 0 && this.normalized.colorVars[raw.slice(5)]) {
                return raw;
            }
            if (this.normalized.groups[raw]) {
                return "group:" + raw;
            }
            if (this.normalized.colorVars[raw]) {
                return "cont:" + raw;
            }
            return null;
        },
        syncDefaultColorBy() {
            var resolved = this.resolveColorByKey(this.defaultColorBy);
            if (resolved) {
                this.activeColorBy = resolved;
                return;
            }
            // Keep current selection if still valid on updated data
            var keepCurrent = this.resolveColorByKey(this.activeColorBy);
            if (keepCurrent && keepCurrent !== "__none__") {
                this.activeColorBy = keepCurrent;
                return;
            }
            if (this.hasClusters) {
                this.activeColorBy = "__cluster__";
            } else if (this.groupKeys.length > 0) {
                this.activeColorBy = "group:" + this.groupKeys[0];
            } else if (this.hasMultiSplit) {
                this.activeColorBy = "__split__";
            } else if (this.colorVarKeys.length > 0) {
                this.activeColorBy = "cont:" + this.colorVarKeys[0];
            } else {
                this.activeColorBy = "__none__";
            }
        },
        ensureChart() {
            if (this._chart) {
                return this._chart;
            }
            var el = this.$refs.chartCanvas;
            if (!el) {
                return null;
            }
            var chart = echarts.init(el, null, { renderer: "canvas" });
            var self = this;
            chart.on("brushSelected", function (params) {
                self.onBrushSelected(params);
            });
            this._chart = chart;
            return chart;
        },
        bindResizeObserver() {
            var self = this;
            var triggerResize = function () {
                if (self._resizeTimer) {
                    clearTimeout(self._resizeTimer);
                }
                self._resizeTimer = setTimeout(function() {
                    if (self._chart) {
                        self._chart.resize();
                    }
                    if (self._bioChart && (typeof self._bioChart.isDisposed !== "function" || !self._bioChart.isDisposed())) {
                        self._bioChart.resize();
                    }
                }, 80);
            };

            if (typeof window !== "undefined" && typeof window.ResizeObserver === "function" && this.$refs.stageEl) {
                this._resizeObserver = new window.ResizeObserver(triggerResize);
                this._resizeObserver.observe(this.$refs.stageEl);
            } else if (typeof window !== "undefined") {
                this._windowResizeHandler = triggerResize;
                window.addEventListener("resize", triggerResize);
            }
        },
        handleColorByChange() {
            // Preserve selected cohort indices across 0ms client-side re-coloring
            var hasAny = this.selectedPointIndices.length > 0 || this.secondaryPointIndices.length > 0;
            this._suppressNextEmptyBrush = hasAny;
            this._hasPersistentHalo = hasAny;
            this.renderChart();
            this.applyBrushCursor();
        },
        setLassoMode(mode) {
            this.lassoMode = mode;
            if (mode === "none" && this.activeBrushTarget === "B" && !this.hasCohortB) {
                this.activeBrushTarget = "A";
            }
            this.applyBrushCursor();
        },
        setBrushTarget(target) {
            var next = target === "B" ? "B" : "A";
            this.activeBrushTarget = next;
            if (this.lassoMode === "none") {
                this.lassoMode = "rect";
            }
            if (this.selectedPointIndices.length > 0 || this.secondaryPointIndices.length > 0) {
                this._hasPersistentHalo = true;
                this._suppressNextEmptyBrush = true;
                this.renderChart();
            }
            this.applyBrushCursor();
        },
        startCohortBSelection() {
            this.activeBrushTarget = "B";
            if (this.lassoMode === "none") {
                this.lassoMode = "rect";
            }
            this._hasPersistentHalo = true;
            this._suppressNextEmptyBrush = true;
            this.renderChart();
            this.applyBrushCursor();
        },
        cancelCohortBMode() {
            this.activeBrushTarget = "A";
            this.renderChart();
            this.applyBrushCursor();
        },
        clearCohortB() {
            this.secondaryPointIndices = [];
            this.activeBrushTarget = "A";
            this.lastSavedFile = null;
            this.lastSavedAnnotationColumn = "";
            this._hasPersistentHalo = this.selectedPointIndices.length > 0;
            this._suppressNextEmptyBrush = this.selectedPointIndices.length > 0;
            this.renderChart();
            this.applyBrushCursor();
            this.emitSelectionEvents();
            this.syncDiscoverySession();
            this.scheduleBioInspect();
        },
        startEditCohortLabel(which) {
            this.editingCohort = which;
            if (which === "A") {
                this.cohortADraft = this.cohortALabel;
            } else {
                this.cohortBDraft = this.cohortBLabel;
            }
            var self = this;
            this.$nextTick(function () {
                var refEl = which === "A" ? self.$refs.cohortAInput : self.$refs.cohortBInput;
                if (refEl && typeof refEl.focus === "function") {
                    refEl.focus();
                    if (typeof refEl.select === "function") {
                        refEl.select();
                    }
                }
            });
        },
        commitCohortLabel(which) {
            if (this.editingCohort !== which) {
                return;
            }
            if (which === "A") {
                this.cohortALabel = sanitizeCohortLabel(this.cohortADraft, "Selected");
            } else {
                this.cohortBLabel = sanitizeCohortLabel(this.cohortBDraft, "Cohort_B");
            }
            this.editingCohort = "";
            this.emitSelectionEvents();
            this.syncDiscoverySession();
            this.storeBioShiftsArtifact();
            this.scheduleRenderBioInspectorChart();
        },
        cancelEditCohortLabel() {
            this.editingCohort = "";
        },
        emitSelectionEvents() {
            this.$emit("selection-change", this.selectedRowIndices.slice());
            this.$emit("dual-selection-change", {
                cohortA: this.selectedRowIndices.slice(),
                cohortB: this.secondaryRowIndices.slice(),
                labelA: this.cohortALabel,
                labelB: this.hasCohortB ? this.cohortBLabel : "Other",
                mode: this.hasCohortB ? "dual" : "vs_rest",
            });
        },
        syncDiscoverySession() {
            if (!this.hasValidData || typeof updateDiscoveryStage !== "function") {
                return;
            }
            updateDiscoveryStage({
                fileId: this.fileId,
                fileName: this.fileName,
                method: this.methodLabel,
                cohortALabel: this.cohortALabel,
                cohortACount: this.selectedRowIndices.length,
                cohortBLabel: this.hasCohortB ? this.cohortBLabel : "Rest",
                cohortBCount: this.hasCohortB ? this.secondaryRowIndices.length : this.unselectedCount,
                mode: this.hasCohortB ? "dual" : "vs_rest",
            });
        },
        resetBioInspector() {
            if (this._inspectTimer) {
                clearTimeout(this._inspectTimer);
                this._inspectTimer = null;
            }
            if (this._inspectCancelSource) {
                this._inspectCancelSource.cancel("Selection cleared or dataset updated");
                this._inspectCancelSource = null;
            }
            this._inspectSeq += 1;
            this.inspectLoading = false;
            this.inspectData = null;
            this.inspectError = "";
            this.showAllShifts = false;
            this.disposeBioInspectorChart();
            try {
                if (typeof publishAssistantContext === "function") {
                    publishAssistantContext("lasso_cohort_inspect", null);
                }
            } catch (e) {
                /* non-fatal assistant context publish */
            }
        },
        scheduleBioInspect() {
            if (this._inspectTimer) {
                clearTimeout(this._inspectTimer);
                this._inspectTimer = null;
            }
            var canInspect =
                this.hasValidData &&
                this.fileId !== null &&
                typeof this.fileId !== "undefined" &&
                this.fileId !== "" &&
                this.selectedRowIndices.length >= 1;
            if (!canInspect) {
                this.resetBioInspector();
                return;
            }
            var self = this;
            this._inspectTimer = setTimeout(function() {
                self._inspectTimer = null;
                self.triggerBioInspectNow();
            }, 200);
        },
        triggerBioInspectNow() {
            if (this._inspectCancelSource) {
                this._inspectCancelSource.cancel("Superseded cohort inspect request");
                this._inspectCancelSource = null;
            }
            var hasFile = this.fileId !== null && typeof this.fileId !== "undefined" && this.fileId !== "";
            if (!this.hasValidData || !hasFile || this.selectedRowIndices.length < 1) {
                return;
            }
            var source = axios.CancelToken.source();
            this._inspectCancelSource = source;
            var seq = this._inspectSeq + 1;
            this._inspectSeq = seq;
            this.inspectLoading = true;
            this.inspectError = "";

            var payload = {
                selectedFileID: this.fileId,
                rowIndices: this.selectedRowIndices.slice(),
                allRowIndices: this.allRowIndices.slice(),
                maxFeatures: 25
            };
            if (this.hasCohortB) {
                payload.secondaryRowIndices = this.secondaryRowIndices.slice();
            }
            var self = this;
            inspectCohortSelection(payload, { cancelToken: source.token, silentError: true })
                .then(function(resp) {
                    if (seq !== self._inspectSeq) {
                        return;
                    }
                    self._inspectCancelSource = null;
                    self.inspectLoading = false;
                    if (resp && resp.data && resp.data.success === true && resp.data.message) {
                        var msg = resp.data.message;
                        self.inspectData = msg;
                        if (
                            msg.underpowered !== true &&
                            Array.isArray(msg.topNumericShifts) &&
                            msg.topNumericShifts.length > 0 &&
                            !self._bioChartModeTouched
                        ) {
                            self.bioChartMode = "bars";
                        }
                        self.storeBioShiftsArtifact();
                        self.publishBioInspectAssistantContext(msg);
                        self.scheduleRenderBioInspectorChart();
                    } else {
                        var errText =
                            resp && resp.data && typeof resp.data.message === "string"
                                ? resp.data.message
                                : self.$t("components.InteractiveScatter.messages.inspect_compute_failed");
                        self.inspectError = errText;
                        self.disposeBioInspectorChart();
                    }
                })
                .catch(function(err) {
                    if (axios.isCancel(err) || seq !== self._inspectSeq) {
                        return;
                    }
                    self._inspectCancelSource = null;
                    self.inspectLoading = false;
                    self.inspectError = self.$t("components.InteractiveScatter.messages.inspect_load_failed");
                    self.disposeBioInspectorChart();
                });
        },
        publishBioInspectAssistantContext(msg) {
            if (!msg || typeof msg !== "object" || typeof publishAssistantContext !== "function") {
                return;
            }
            try {
                var rawShifts = Array.isArray(msg.topNumericShifts) ? msg.topNumericShifts : [];
                var topShifts = [];
                for (var i = 0; i < rawShifts.length && topShifts.length < 6; i++) {
                    var s = rawShifts[i];
                    if (!s || typeof s !== "object") {
                        continue;
                    }
                    var dVal = toFiniteNumber(s.cohensD);
                    var mdVal = toFiniteNumber(s.meanDiff);
                    var qVal = resolveWilcoxonQ(s);
                    var tqVal = toFiniteNumber(s.tQValue);
                    topShifts.push({
                        original: s.original || s.remapped || "",
                        cohensD: isFinite(dVal) ? dVal : null,
                        meanDiff: isFinite(mdVal) ? mdVal : null,
                        qValue: isFinite(qVal) ? qVal : null,
                        tQValue: isFinite(tqVal) ? tqVal : null
                    });
                }
                var rawCats = Array.isArray(msg.categoricalBreakdown) ? msg.categoricalBreakdown : [];
                var topCategories = [];
                for (var c = 0; c < rawCats.length && topCategories.length < 4; c++) {
                    var cat = rawCats[c];
                    if (!cat || typeof cat !== "object") {
                        continue;
                    }
                    var cqVal = toFiniteNumber(cat.qValue);
                    var cvVal = toFiniteNumber(cat.cramersV);
                    topCategories.push({
                        original: cat.column || cat.original || cat.remapped || "",
                        testUsed: typeof cat.testUsed === "string" ? cat.testUsed : null,
                        qValue: isFinite(cqVal) ? cqVal : null,
                        cramersV: isFinite(cvVal) ? cvVal : null
                    });
                }
                var counts = msg.counts && typeof msg.counts === "object"
                    ? {
                        cohortA: toFiniteNumber(msg.counts.cohortA),
                        cohortB: toFiniteNumber(msg.counts.cohortB),
                        excluded: toFiniteNumber(msg.counts.excluded),
                        total: toFiniteNumber(msg.counts.total)
                    }
                    : {
                        cohortA: this.selectedRowIndices.length,
                        cohortB: this.hasCohortB ? this.secondaryRowIndices.length : this.unselectedCount,
                        excluded: this.dualExcludedCount,
                        total: this.pointCount
                    };
                publishAssistantContext("lasso_cohort_inspect", {
                    mode: msg.mode || (this.hasCohortB ? "dual" : "vs_rest"),
                    counts: counts,
                    topShifts: topShifts,
                    topCategories: topCategories,
                    underpowered: Boolean(msg.underpowered === true)
                });
            } catch (e) {
                /* non-fatal assistant context publish */
            }
        },
        setShiftTestMode(mode) {
            var next = mode === "welch" ? "welch" : "wilcoxon";
            if (this.shiftTestMode === next) {
                return;
            }
            this.shiftTestMode = next;
            this.scheduleRenderBioInspectorChart();
        },
        setBioChartMode(mode) {
            var next = mode === "hidden" || mode === "volcano" ? mode : "bars";
            this._bioChartModeTouched = true;
            if (this.bioChartMode === next) {
                return;
            }
            this.bioChartMode = next;
            this.scheduleRenderBioInspectorChart();
        },
        disposeBioInspectorChart() {
            if (this._bioChart) {
                try {
                    if (typeof this._bioChart.isDisposed !== "function" || !this._bioChart.isDisposed()) {
                        this._bioChart.dispose();
                    }
                } catch (e) {
                    /* ignore chart disposal errors */
                }
                this._bioChart = null;
            }
            this._bioChartEl = null;
        },
        scheduleRenderBioInspectorChart() {
            var self = this;
            this.$nextTick(function() {
                self.renderBioInspectorChart();
            });
        },
        buildBioInspectorChartOption(forExport) {
            if (!this.canShowBioChart || this.bioChartMode === "hidden") {
                return null;
            }
            var self = this;
            var isWelch = this.shiftTestMode === "welch";
            var testName = isWelch
                ? this.$t("components.InteractiveScatter.bio_inspector.test_welch")
                : this.$t("components.InteractiveScatter.bio_inspector.test_wilcoxon");
            var pLabel = isWelch
                ? this.$t("components.InteractiveScatter.bio_inspector.welch_p_label")
                : this.$t("components.InteractiveScatter.bio_inspector.wilcoxon_p_label");
            var qLabel = isWelch
                ? this.$t("components.InteractiveScatter.bio_inspector.welch_q_label")
                : this.$t("components.InteractiveScatter.bio_inspector.wilcoxon_q_label");
            var cohensDLabel = this.$t("components.InteractiveScatter.bio_inspector.cohens_d_label");
            var meanDiffLabel = this.$t("components.InteractiveScatter.bio_inspector.mean_diff_label");
            var aName = this.cohortALabel;
            var bName = this.hasCohortB ? this.cohortBLabel : this.$t("components.InteractiveScatter.cohort_bar.rest");
            var exportFlag = Boolean(forExport);

            if (this.bioChartMode === "volcano") {
                var rawPts = this.inspectData && Array.isArray(this.inspectData.volcanoPoints) ? this.inspectData.volcanoPoints : [];
                var seriesPts = [];
                var maxAbsEff = 0.5;
                var maxNegLogQ = 1.8;
                for (var i = 0; i < rawPts.length; i++) {
                    var pt = rawPts[i];
                    if (!pt || typeof pt !== "object") {
                        continue;
                    }
                    var eff = toFiniteNumber(pt.effect);
                    var negLogQ = toFiniteNumber(isWelch ? pt.negLog10TQ : pt.negLog10Q);
                    if (!isFinite(eff) || !isFinite(negLogQ)) {
                        continue;
                    }
                    var ptQ = toFiniteNumber(isWelch ? pt.tQValue : pt.qValue);
                    var ptMeanDiff = toFiniteNumber(pt.meanDiff);
                    var isSig = isFinite(ptQ) && ptQ < 0.05;
                    var color = isSig ? (eff >= 0 ? "#e11d48" : "#2563eb") : "rgba(148, 163, 184, 0.65)";
                    if (Math.abs(eff) > maxAbsEff) {
                        maxAbsEff = Math.abs(eff);
                    }
                    if (negLogQ > maxNegLogQ) {
                        maxNegLogQ = negLogQ;
                    }
                    seriesPts.push({
                        value: [eff, negLogQ, pt.original || "", isFinite(ptMeanDiff) ? ptMeanDiff : null, isFinite(ptQ) ? ptQ : null],
                        itemStyle: {
                            color: color
                        }
                    });
                }
                if (seriesPts.length === 0) {
                    return null;
                }
                var xBoundV = Math.ceil(maxAbsEff * 1.12 * 10) / 10;
                var yBoundV = Math.ceil(maxNegLogQ * 1.14 * 10) / 10;
                var volcOpt = {
                    animation: !exportFlag,
                    backgroundColor: exportFlag ? "#ffffff" : "transparent",
                    grid: {
                        left: 52,
                        right: 24,
                        top: exportFlag ? 38 : 18,
                        bottom: 32
                    },
                    xAxis: {
                        type: "value",
                        min: -xBoundV,
                        max: xBoundV,
                        name: this.$t("components.InteractiveScatter.bio_inspector.volcano_x_axis", { labelA: aName, labelB: bName }),
                        nameLocation: "middle",
                        nameGap: 20,
                        nameTextStyle: {
                            fontSize: 10.5,
                            color: "#475569"
                        },
                        axisLabel: {
                            fontSize: 10,
                            color: "#64748b"
                        },
                        axisLine: {
                            lineStyle: {
                                color: "#cbd5e1"
                            }
                        },
                        splitLine: {
                            lineStyle: {
                                color: "#f1f5f9",
                                type: "dashed"
                            }
                        }
                    },
                    yAxis: {
                        type: "value",
                        min: 0,
                        max: yBoundV,
                        name: isWelch
                            ? this.$t("components.InteractiveScatter.bio_inspector.volcano_y_welch")
                            : this.$t("components.InteractiveScatter.bio_inspector.volcano_y_wilcoxon"),
                        nameLocation: "middle",
                        nameGap: 36,
                        nameTextStyle: {
                            fontSize: 10.5,
                            color: "#475569"
                        },
                        axisLabel: {
                            fontSize: 10,
                            color: "#64748b"
                        },
                        axisLine: {
                            show: true,
                            lineStyle: {
                                color: "#cbd5e1"
                            }
                        },
                        splitLine: {
                            lineStyle: {
                                color: "#f1f5f9",
                                type: "dashed"
                            }
                        }
                    },
                    series: [
                        {
                            name: this.$t("globals.common.features"),
                            type: "scatter",
                            symbolSize: exportFlag ? 7 : 6.5,
                            data: seriesPts,
                            markLine: {
                                silent: true,
                                symbol: ["none", "none"],
                                animation: false,
                                data: [
                                    {
                                        yAxis: 1.301,
                                        lineStyle: {
                                            type: "dashed",
                                            color: "#dc2626",
                                            width: 1.1
                                        },
                                        label: {
                                            show: true,
                                            position: "insideEndTop",
                                            formatter: "q = 0.05",
                                            fontSize: 9.5,
                                            color: "#b91c1c"
                                        }
                                    },
                                    {
                                        xAxis: 0,
                                        lineStyle: {
                                            type: "dotted",
                                            color: "#94a3b8",
                                            width: 1
                                        },
                                        label: {
                                            show: false
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                };
                if (exportFlag) {
                    volcOpt.title = {
                        text: this.$t("components.InteractiveScatter.bio_inspector.volcano_export_title", { labelA: aName, labelB: bName, test: testName }),
                        left: 14,
                        top: 8,
                        textStyle: {
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#0f172a"
                        }
                    };
                } else {
                    volcOpt.tooltip = {
                        trigger: "item",
                        confine: true,
                        backgroundColor: "rgba(15, 23, 42, 0.94)",
                        borderWidth: 0,
                        textStyle: {
                            color: "#f8fafc",
                            fontSize: 11
                        },
                        formatter: function(params) {
                            var v = params && Array.isArray(params.value) ? params.value : null;
                            if (!v) {
                                return "";
                            }
                            return (
                                "<strong>" +
                                escapeHtml(v[2]) +
                                "</strong><br/>" +
                                escapeHtml(cohensDLabel) +
                                ": " +
                                escapeHtml(formatCohensD(v[0])) +
                                "<br/>" +
                                escapeHtml(meanDiffLabel) +
                                ": " +
                                escapeHtml(formatSignedNum(v[3])) +
                                "<br/>" +
                                escapeHtml(qLabel) +
                                ": " +
                                escapeHtml(formatPVal(v[4]))
                            );
                        }
                    };
                }
                return volcOpt;
            }

            // Diverging horizontal bar chart of top 10 features by Cohen's d
            var topBars = [];
            for (var b = 0; b < this.allInspectShifts.length && topBars.length < 10; b++) {
                var shift = this.allInspectShifts[b];
                var sd = toFiniteNumber(shift.cohensD);
                if (!isFinite(sd)) {
                    continue;
                }
                topBars.push({
                    original: shift.original || shift.remapped || "",
                    dVal: sd,
                    meanDiff: toFiniteNumber(shift.meanDiff),
                    pVal: toFiniteNumber(isWelch ? shift.tPValue : shift.pValue),
                    qVal: isWelch ? toFiniteNumber(shift.tQValue) : resolveWilcoxonQ(shift)
                });
            }
            if (topBars.length === 0) {
                return null;
            }
            topBars.reverse();
            var yLabels = [];
            var barData = [];
            var maxAbsD = 0.25;
            for (var k = 0; k < topBars.length; k++) {
                var row = topBars[k];
                if (Math.abs(row.dVal) > maxAbsD) {
                    maxAbsD = Math.abs(row.dVal);
                }
                yLabels.push(truncateAxisLabel(row.original, 16));
                var isPos = row.dVal >= 0;
                barData.push({
                    value: row.dVal,
                    fullName: row.original,
                    meanDiff: isFinite(row.meanDiff) ? row.meanDiff : null,
                    pVal: isFinite(row.pVal) ? row.pVal : null,
                    qVal: isFinite(row.qVal) ? row.qVal : null,
                    itemStyle: {
                        color: isPos ? "#e11d48" : "#2563eb",
                        borderRadius: isPos ? [0, 3, 3, 0] : [3, 0, 0, 3]
                    }
                });
            }
            var xBoundB = Math.ceil(maxAbsD * 1.15 * 10) / 10;
            var barOpt = {
                animation: !exportFlag,
                backgroundColor: exportFlag ? "#ffffff" : "transparent",
                grid: {
                    left: 112,
                    right: 24,
                    top: exportFlag ? 38 : 18,
                    bottom: 32
                },
                xAxis: {
                    type: "value",
                    min: -xBoundB,
                    max: xBoundB,
                    name: this.$t("components.InteractiveScatter.bio_inspector.bars_x_axis", { labelA: aName }),
                    nameLocation: "middle",
                    nameGap: 20,
                    nameTextStyle: {
                        fontSize: 10,
                        color: "#475569"
                    },
                    axisLabel: {
                        fontSize: 10,
                        color: "#64748b"
                    },
                    axisLine: {
                        lineStyle: {
                            color: "#cbd5e1"
                        }
                    },
                    splitLine: {
                        lineStyle: {
                            color: "#f1f5f9",
                            type: "dashed"
                        }
                    }
                },
                yAxis: {
                    type: "category",
                    data: yLabels,
                    axisLine: {
                        show: false,
                        onZero: false
                    },
                    axisTick: {
                        show: false
                    },
                    axisLabel: {
                        fontSize: 10.5,
                        color: "#1e293b",
                        width: 100,
                        overflow: "truncate"
                    }
                },
                series: [
                    {
                        name: cohensDLabel,
                        type: "bar",
                        barMaxWidth: 14,
                        data: barData,
                        markLine: {
                            silent: true,
                            symbol: ["none", "none"],
                            animation: false,
                            lineStyle: {
                                type: "solid",
                                color: "#475569",
                                width: 1.2
                            },
                            label: {
                                show: false
                            },
                            data: [
                                {
                                    xAxis: 0
                                }
                            ]
                        }
                    }
                ]
            };
            if (exportFlag) {
                barOpt.title = {
                    text: self.$t("components.InteractiveScatter.bio_inspector.bars_export_title", { labelA: aName, labelB: bName, test: testName }),
                    left: 14,
                    top: 8,
                    textStyle: {
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#0f172a"
                    }
                };
            } else {
                barOpt.tooltip = {
                    trigger: "axis",
                    axisPointer: {
                        type: "shadow"
                    },
                    confine: true,
                    backgroundColor: "rgba(15, 23, 42, 0.94)",
                    borderWidth: 0,
                    textStyle: {
                        color: "#f8fafc",
                        fontSize: 11
                    },
                    formatter: function(params) {
                        var hit = Array.isArray(params) && params.length > 0 ? params[0] : params;
                        var datum = hit && hit.data ? hit.data : null;
                        if (!datum) {
                            return "";
                        }
                        return (
                            "<strong>" +
                            escapeHtml(datum.fullName) +
                            "</strong><br/>" +
                            escapeHtml(cohensDLabel) +
                            ": " +
                            escapeHtml(formatCohensD(datum.value)) +
                            "<br/>" +
                            escapeHtml(meanDiffLabel) +
                            ": " +
                            escapeHtml(formatSignedNum(datum.meanDiff)) +
                            "<br/>" +
                            escapeHtml(pLabel) +
                            ": " +
                            escapeHtml(formatPVal(datum.pVal)) +
                            "<br/>" +
                            escapeHtml(qLabel) +
                            ": " +
                            escapeHtml(formatPVal(datum.qVal))
                        );
                    }
                };
            }
            return barOpt;
        },
        renderBioInspectorChart() {
            if (
                !this.bioInspectorOpen ||
                !this.canShowBioChart ||
                this.bioChartMode === "hidden" ||
                (this.bioChartMode === "volcano" && !this.hasVolcanoPoints)
            ) {
                this.disposeBioInspectorChart();
                return;
            }
            var el = this.$refs.bioInspectorChart;
            if (Array.isArray(el)) {
                el = el[0];
            }
            if (!el) {
                this.disposeBioInspectorChart();
                return;
            }
            if (
                this._bioChart &&
                (this._bioChartEl !== el || (typeof this._bioChart.isDisposed === "function" && this._bioChart.isDisposed()))
            ) {
                this.disposeBioInspectorChart();
            }
            var opt = this.buildBioInspectorChartOption(false);
            if (!opt) {
                this.disposeBioInspectorChart();
                return;
            }
            if (!this._bioChart) {
                this._bioChart = echarts.init(el, null, { renderer: "canvas" });
                this._bioChartEl = el;
            }
            this._bioChart.setOption(opt, true);
            this._bioChart.resize();
        },
        exportBioChartSvg() {
            var opt = this.buildBioInspectorChartOption(true);
            if (!opt) {
                return;
            }
            try {
                var svgText = renderEchartsOptionToSvg(echarts, opt, 760, 420);
                if (!svgText || svgText.indexOf("<svg") === -1) {
                    throw new Error("Empty SVG output");
                }
                var blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
                var url = window.URL.createObjectURL(blob);
                var link = document.createElement("a");
                link.href = url;
                var base = sanitizeFilenameBase(this.fileName, "cohort");
                var kind = this.bioChartMode === "volcano" ? "volcano" : "effect_bars";
                link.download = base + "_" + kind + "_" + this.shiftTestMode + ".svg";
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                setTimeout(function() {
                    window.URL.revokeObjectURL(url);
                }, 1000);
            } catch (err) {
                this.$message.error(this.$t("components.InteractiveScatter.messages.bio_svg_export_error"));
            }
        },
        handleTogglePinBioChart() {
            if (this.bioChartPinning || !this.canShowBioChart || this.bioChartMode === "hidden") {
                return;
            }
            var opt = this.buildBioInspectorChartOption(true);
            if (!opt) {
                return;
            }
            this.bioChartPinning = true;
            var self = this;
            var svgText = "";
            var pngBase64 = "";
            try {
                svgText = renderEchartsOptionToSvg(echarts, opt, 760, 420);
            } catch (err) {
                svgText = "";
            }
            if (this._bioChart && (typeof this._bioChart.isDisposed !== "function" || !this._bioChart.isDisposed())) {
                try {
                    pngBase64 = this._bioChart.getDataURL({
                        type: "png",
                        pixelRatio: 2,
                        backgroundColor: "#ffffff"
                    });
                } catch (err2) {
                    pngBase64 = "";
                }
            }
            if (!svgText && !pngBase64) {
                this.bioChartPinning = false;
                this.$message.error(this.$t("components.InteractiveScatter.messages.bio_chart_capture_error"));
                return;
            }
            var isVolcano = this.bioChartMode === "volcano";
            var testLabel = this.shiftTestMode === "welch"
                ? this.$t("components.InteractiveScatter.bio_inspector.test_welch")
                : this.$t("components.InteractiveScatter.bio_inspector.test_wilcoxon");
            var bName = this.hasCohortB ? this.cohortBLabel : this.$t("components.InteractiveScatter.cohort_bar.rest");
            var bCount = this.hasCohortB ? this.secondaryRowIndices.length : this.unselectedCount;
            var base = sanitizeFilenameBase(this.fileName, "cohort");
            var datasetLabel = this.fileName || this.$t("components.InteractiveScatter.chart.dataset_fallback");
            var title = isVolcano
                ? this.$t("components.InteractiveScatter.bio_inspector.pin_volcano_title", { labelA: this.cohortALabel, labelB: bName })
                : this.$t("components.InteractiveScatter.bio_inspector.pin_bars_title", { labelA: this.cohortALabel, labelB: bName });
            var caption = this.$t("components.InteractiveScatter.bio_inspector.pin_caption", {
                title: title,
                dataset: datasetLabel,
                nA: this.selectedRowIndices.length,
                nB: bCount,
                test: testLabel
            });

            this.storeBioShiftsArtifact();
            Promise.resolve(
                togglePinFigure({
                    signature: this.bioChartFigureSignature,
                    stage: "discovery",
                    title: title,
                    subtitle: [
                        datasetLabel,
                        testLabel,
                        this.$t("components.InteractiveScatter.bio_inspector.pin_subtitle_n", { nA: this.selectedRowIndices.length, nB: bCount })
                    ].join(" \u00b7 "),
                    slug: base + "_cohort_" + (isVolcano ? "volcano" : "effect_bars") + "_" + this.shiftTestMode,
                    svgText: svgText,
                    pngBase64: pngBase64,
                    caption: caption,
                    meta: {
                        fileId: this.fileId,
                        fileName: this.fileName,
                        chartType: this.bioChartMode,
                        testMode: this.shiftTestMode,
                        cohortALabel: this.cohortALabel,
                        cohortACount: this.selectedRowIndices.length,
                        cohortBLabel: bName,
                        cohortBCount: bCount,
                        mode: this.hasCohortB ? "dual" : "vs_rest"
                    }
                })
            )
                .then(function(res) {
                    self.bioChartPinning = false;
                    self.figurePackVersion += 1;
                    if (res && res.pinned) {
                        self.$message.success(self.$t("components.InteractiveScatter.messages.bio_chart_pinned"));
                    } else {
                        self.$message.info(self.$t("components.InteractiveScatter.messages.bio_chart_unpinned"));
                    }
                })
                .catch(function() {
                    self.bioChartPinning = false;
                    self.$message.error(self.$t("components.InteractiveScatter.messages.figure_pack_error"));
                });
        },
        storeBioShiftsArtifact() {
            if (
                typeof setSessionArtifact !== "function" ||
                !this.inspectData ||
                !Array.isArray(this.inspectData.topNumericShifts) ||
                this.inspectData.topNumericShifts.length === 0
            ) {
                return;
            }
            var csvContent = buildBioShiftsCsv(this.inspectData, {
                mode: this.hasCohortB ? "dual" : "vs_rest",
                labelA: this.cohortALabel,
                labelB: this.hasCohortB ? this.cohortBLabel : "Rest",
            });
            setSessionArtifact("cohort_bio_shifts", {
                filename: sanitizeFilenameBase(this.fileName, "dataset") + "_cohort_bio_shifts.csv",
                content: csvContent,
                mimeType: "text/csv;charset=utf-8",
            });
        },
        formatShiftTooltip(feat) {
            if (!feat) {
                return "";
            }
            var bName = this.hasCohortB ? this.cohortBLabel : this.$t("components.InteractiveScatter.cohort_bar.rest");
            var isWelch = this.shiftTestMode === "welch";
            var nA = feat.nA || this.selectedRowIndices.length;
            var nB = feat.nB || (this.hasCohortB ? this.secondaryRowIndices.length : this.unselectedCount);
            if (isWelch) {
                if (feat.hasLog2Fc) {
                    return this.$t("components.InteractiveScatter.bio_inspector.shift_tooltip_welch_lfc", {
                        feature: feat.original,
                        d: feat.dText,
                        p: feat.pText,
                        q: feat.qText,
                        labelA: this.cohortALabel,
                        meanA: formatCoord(feat.meanA),
                        labelB: bName,
                        meanB: formatCoord(feat.meanB),
                        diff: feat.meanDiffText,
                        log2fc: feat.log2FcText,
                        nA: nA,
                        nB: nB
                    });
                }
                return this.$t("components.InteractiveScatter.bio_inspector.shift_tooltip_welch", {
                    feature: feat.original,
                    d: feat.dText,
                    p: feat.pText,
                    q: feat.qText,
                    labelA: this.cohortALabel,
                    meanA: formatCoord(feat.meanA),
                    labelB: bName,
                    meanB: formatCoord(feat.meanB),
                    diff: feat.meanDiffText,
                    nA: nA,
                    nB: nB
                });
            }
            return this.$t("components.InteractiveScatter.bio_inspector.shift_tooltip_wilcoxon", {
                feature: feat.original,
                d: feat.dText,
                p: feat.pText,
                q: feat.qText,
                labelA: this.cohortALabel,
                medianA: formatCoord(feat.medianA),
                labelB: bName,
                medianB: formatCoord(feat.medianB),
                nA: nA,
                nB: nB
            });
        },
        applyBrushCursor() {
            if (!this._chart || !this.hasValidData) {
                return;
            }
            if (this.lassoMode === "rect" || this.lassoMode === "polygon") {
                this._chart.dispatchAction({
                    type: "takeGlobalCursor",
                    key: "brush",
                    brushOption: {
                        brushType: this.lassoMode,
                        brushMode: "single",
                    },
                });
            } else {
                this._chart.dispatchAction({
                    type: "takeGlobalCursor",
                    key: "brush",
                    brushOption: {
                        brushType: false,
                    },
                });
            }
        },
        clearSelection() {
            this.selectedPointIndices = [];
            this.secondaryPointIndices = [];
            this.activeBrushTarget = "A";
            this.editingCohort = "";
            this._hasPersistentHalo = false;
            this._suppressNextEmptyBrush = true;
            this.lastSavedFile = null;
            this.lastSavedAnnotationColumn = "";
            this.resetBioInspector();
            this.emitSelectionEvents();
            this.syncDiscoverySession();
            if (this._chart) {
                this._chart.dispatchAction({
                    type: "brush",
                    areas: [],
                });
                this.renderChart();
                this.applyBrushCursor();
            }
        },
        resetZoom() {
            if (!this._chart) {
                return;
            }
            this._chart.dispatchAction({
                type: "dataZoom",
                dataZoomIndex: 0,
                start: 0,
                end: 100,
            });
            this._chart.dispatchAction({
                type: "dataZoom",
                dataZoomIndex: 1,
                start: 0,
                end: 100,
            });
        },
        exportPng() {
            if (!this._chart) {
                return;
            }
            try {
                var url = this._chart.getDataURL({
                    type: "png",
                    pixelRatio: 2,
                    backgroundColor: "#ffffff",
                });
                var link = document.createElement("a");
                link.href = url;
                var base = sanitizeFilenameBase(this.fileName, "embedding");
                var modeTag = this.normalized.mode ? "_" + sanitizeFilenameBase(this.normalized.mode, "scatter") : "_scatter";
                link.download = base + modeTag + ".png";
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            } catch (err) {
                this.$message.error(this.$t("components.InteractiveScatter.messages.png_export_error"));
            }
        },
        buildExportSvgString() {
            if (!this.hasValidData) {
                return "";
            }
            var built = this.buildChartOption(true);
            return renderEchartsOptionToSvg(echarts, built.option, 1080, 720);
        },
        exportSvg() {
            if (!this.hasValidData) {
                return;
            }
            try {
                var svgText = this.buildExportSvgString();
                if (!svgText || svgText.indexOf("<svg") === -1) {
                    throw new Error("Empty SVG output");
                }
                var blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
                var url = window.URL.createObjectURL(blob);
                var link = document.createElement("a");
                link.href = url;
                var base = sanitizeFilenameBase(this.fileName, "embedding");
                var modeTag = this.normalized.mode ? "_" + sanitizeFilenameBase(this.normalized.mode, "scatter") : "_scatter";
                var cohortTag = this.hasCohortB ? "_dual_cohort" : this.selectedRowIndices.length > 0 ? "_cohort" : "";
                link.download = base + modeTag + cohortTag + ".svg";
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                setTimeout(function () {
                    window.URL.revokeObjectURL(url);
                }, 1000);
            } catch (err) {
                this.$message.error(this.$t("components.InteractiveScatter.messages.svg_export_error"));
            }
        },
        handleTogglePin() {
            if (!this.hasValidData || this.pinning) {
                return;
            }
            this.pinning = true;
            var self = this;
            var svgText = "";
            var pngBase64 = "";
            try {
                svgText = this.buildExportSvgString();
            } catch (err) {
                svgText = "";
            }
            if (this._chart) {
                try {
                    pngBase64 = this._chart.getDataURL({
                        type: "png",
                        pixelRatio: 2,
                        backgroundColor: "#ffffff",
                    });
                } catch (err2) {
                    pngBase64 = "";
                }
            }
            if (!svgText && !pngBase64) {
                this.pinning = false;
                this.$message.error(this.$t("components.InteractiveScatter.messages.scatter_capture_error"));
                return;
            }
            var base = sanitizeFilenameBase(this.fileName, "embedding");
            var modeSlug = sanitizeFilenameBase(this.normalized.mode || "scatter", "scatter").toLowerCase();
            var datasetLabel = this.fileName || this.$t("components.InteractiveScatter.chart.dataset_fallback");
            var subtitleParts = [
                datasetLabel,
                this.$t("components.InteractiveScatter.chart.subtitle_samples", { count: this.formatCount(this.pointCount) }),
                this.$t("components.InteractiveScatter.chart.subtitle_color", { color: this.activeColorLabel }),
            ];
            var captionParts = [
                this.$t("components.InteractiveScatter.chart.caption_base", {
                    title: this.displayTitle || this.$t("components.InteractiveScatter.chart.embedding_suffix", { mode: this.methodLabel }),
                    dataset: datasetLabel,
                    count: this.pointCount,
                    xLabel: this.normalized.xLabel,
                    yLabel: this.normalized.yLabel,
                    color: this.activeColorLabel,
                }),
            ];
            if (this.hasCohortB) {
                captionParts.push(
                    this.$t("components.InteractiveScatter.chart.caption_dual_overlay", {
                        labelA: this.cohortALabel,
                        countA: this.selectedRowIndices.length,
                        labelB: this.cohortBLabel,
                        countB: this.secondaryRowIndices.length,
                    })
                );
                subtitleParts.push(
                    this.$t("components.InteractiveScatter.chart.subtitle_dual_names", {
                        labelA: this.cohortALabel,
                        labelB: this.cohortBLabel,
                    })
                );
            } else if (this.selectedRowIndices.length > 0) {
                captionParts.push(
                    this.$t("components.InteractiveScatter.chart.caption_single_overlay", {
                        labelA: this.cohortALabel,
                        countA: this.selectedRowIndices.length,
                        total: this.pointCount,
                    })
                );
                subtitleParts.push(
                    this.$t("components.InteractiveScatter.chart.subtitle_single", {
                        labelA: this.cohortALabel,
                        countA: this.selectedRowIndices.length,
                    })
                );
            }
            if (this.showLoadings && this.normalizedLoadings.length > 0) {
                captionParts.push(this.$t("components.InteractiveScatter.chart.caption_loadings_note"));
            }
            var caption = captionParts.join(" ");

            this.storeBioShiftsArtifact();
            Promise.resolve(
                togglePinFigure({
                    signature: this.figureSignature,
                    stage: "discovery",
                    title: this.displayTitle || this.$t("components.InteractiveScatter.chart.interactive_embedding_suffix", { method: this.methodLabel }),
                    subtitle: subtitleParts.join(" \u00b7 "),
                    slug: base + "_" + modeSlug,
                    svgText: svgText,
                    pngBase64: pngBase64,
                    caption: caption,
                    meta: {
                        fileId: this.fileId,
                        fileName: this.fileName,
                        method: this.methodLabel,
                        colorBy: this.activeColorLabel,
                        pointCount: this.pointCount,
                        cohortALabel: this.cohortALabel,
                        cohortACount: this.selectedRowIndices.length,
                        cohortBLabel: this.hasCohortB ? this.cohortBLabel : this.$t("components.InteractiveScatter.cohort_bar.rest"),
                        cohortBCount: this.hasCohortB ? this.secondaryRowIndices.length : this.unselectedCount,
                        mode: this.hasCohortB ? "dual" : "vs_rest",
                    },
                })
            )
                .then(function (res) {
                    self.pinning = false;
                    self.figurePackVersion += 1;
                    if (res && res.pinned) {
                        self.$message.success(self.$t("components.InteractiveScatter.messages.scatter_pinned"));
                    } else {
                        self.$message.info(self.$t("components.InteractiveScatter.messages.scatter_unpinned"));
                    }
                })
                .catch(function () {
                    self.pinning = false;
                    self.$message.error(self.$t("components.InteractiveScatter.messages.figure_pack_error"));
                });
        },
        onBrushSelected(params) {
            if (this._isUpdatingChart) {
                return;
            }
            var self = this;
            if (this._brushTimer) {
                clearTimeout(this._brushTimer);
            }
            this._brushTimer = setTimeout(function () {
                if (self._isUpdatingChart || !self.$el || self.$el.offsetParent === null || !params || !Array.isArray(params.batch) || params.batch.length === 0) {
                    return;
                }
                var batch = params.batch[0];
                var areas = Array.isArray(batch.areas) ? batch.areas : [];
                if (areas.length === 0) {
                    if (self._suppressNextEmptyBrush) {
                        self._suppressNextEmptyBrush = false;
                        return;
                    }
                    if (self.lassoMode !== "none") {
                        if (self.activeBrushTarget === "B") {
                            if (self.secondaryPointIndices.length > 0) {
                                self.clearCohortB();
                            }
                        } else if (!self.hasCohortB && self.selectedPointIndices.length > 0) {
                            self.selectedPointIndices = [];
                            self._hasPersistentHalo = false;
                            self.lastSavedFile = null;
                            self.lastSavedAnnotationColumn = "";
                            self.resetBioInspector();
                            self.emitSelectionEvents();
                            self.syncDiscoverySession();
                        }
                    }
                    return;
                }
                self._suppressNextEmptyBrush = false;

                var selectedList = Array.isArray(batch.selected) ? batch.selected : [];
                var seen = Object.create(null);
                var collected = [];
                for (var i = 0; i < selectedList.length; i++) {
                    var sEntry = selectedList[i];
                    var sMap = self._seriesPointMaps[sEntry.seriesIndex];
                    if (!sMap) {
                        continue;
                    }
                    var dataIndices = Array.isArray(sEntry.dataIndex) ? sEntry.dataIndex : [];
                    for (var j = 0; j < dataIndices.length; j++) {
                        var ptIdx = sMap[dataIndices[j]];
                        if (typeof ptIdx === "number" && !seen[ptIdx]) {
                            seen[ptIdx] = true;
                            collected.push(ptIdx);
                        }
                    }
                }
                collected.sort(function (a, b) {
                    return a - b;
                });

                if (self.activeBrushTarget === "B") {
                    var aLookup = Object.create(null);
                    for (var ai = 0; ai < self.selectedPointIndices.length; ai++) {
                        aLookup[self.selectedPointIndices[ai]] = true;
                    }
                    var filteredB = collected.filter(function (pt) {
                        return !aLookup[pt];
                    });
                    if (collected.length > 0 && filteredB.length === 0) {
                        self.$message.info(
                            self.$t("components.InteractiveScatter.messages.overlap_stay_cohort_a", {
                                labelA: self.cohortALabel,
                                labelB: self.cohortBLabel,
                            })
                        );
                    }
                    self.secondaryPointIndices = filteredB;
                    self._hasPersistentHalo = true;
                    self._suppressNextEmptyBrush = true;
                    self.lastSavedFile = null;
                    self.lastSavedAnnotationColumn = "";
                    self.renderChart();
                    self.applyBrushCursor();
                } else {
                    self.selectedPointIndices = collected;
                    if (self.secondaryPointIndices.length > 0) {
                        var newALookup = Object.create(null);
                        for (var na = 0; na < collected.length; na++) {
                            newALookup[collected[na]] = true;
                        }
                        self.secondaryPointIndices = self.secondaryPointIndices.filter(function (pt) {
                            return !newALookup[pt];
                        });
                        self._hasPersistentHalo = true;
                        self._suppressNextEmptyBrush = true;
                        self.renderChart();
                        self.applyBrushCursor();
                    } else {
                        self._hasPersistentHalo = false;
                    }
                    self.lastSavedFile = null;
                    self.lastSavedAnnotationColumn = "";
                }
                self.emitSelectionEvents();
                self.syncDiscoverySession();
                self.scheduleBioInspect();
            }, 60);
        },
        buildLoadingsMarkLine() {
            var loadings = this.normalizedLoadings.slice(0, 15);
            if (!this.showLoadings || loadings.length === 0 || this.pointCount === 0) {
                return null;
            }
            var radii = [];
            for (var i = 0; i < this.pointCount; i++) {
                var xv = this.normalized.x[i];
                var yv = this.normalized.y[i];
                if (isFinite(xv) && isFinite(yv)) {
                    radii.push(Math.sqrt(xv * xv + yv * yv));
                }
            }
            if (radii.length === 0) {
                return null;
            }
            radii.sort(function (a, b) {
                return a - b;
            });
            var r75 = percentile(radii, 0.75);
            if (!isFinite(r75) || r75 <= 0) {
                r75 = 1;
            }
            var maxLoadR = 0;
            for (var j = 0; j < loadings.length; j++) {
                var lr = Math.sqrt(loadings[j].x * loadings[j].x + loadings[j].y * loadings[j].y);
                if (lr > maxLoadR) {
                    maxLoadR = lr;
                }
            }
            if (!isFinite(maxLoadR) || maxLoadR <= 0) {
                return null;
            }
            var scale = r75 / maxLoadR;
            var lines = [];
            for (var k = 0; k < loadings.length; k++) {
                var ld = loadings[k];
                var tx = ld.x * scale;
                var ty = ld.y * scale;
                lines.push([
                    { coord: [0, 0] },
                    {
                        coord: [tx, ty],
                        name: ld.name,
                        label: {
                            show: true,
                            position: "end",
                            formatter: ld.name,
                            color: "#0f172a",
                            fontSize: 10.5,
                            fontWeight: 600,
                            backgroundColor: "rgba(255, 255, 255, 0.85)",
                            borderColor: "#cbd5e1",
                            borderWidth: 1,
                            borderRadius: 4,
                            padding: [2, 5],
                        },
                    },
                ]);
            }
            return {
                silent: true,
                animation: false,
                symbol: ["none", "arrow"],
                symbolSize: 8,
                lineStyle: {
                    color: "#334155",
                    width: 1.5,
                    type: "solid",
                    opacity: 0.78,
                },
                data: lines,
            };
        },
        formatTooltip(params) {
            if (!params || !Array.isArray(params.value) || params.value.length < 3) {
                return "";
            }
            var ptIdx = params.value[2];
            var d = this.normalized;
            if (ptIdx < 0 || ptIdx >= d.count) {
                return "";
            }
            var label = escapeHtml(d.sampleLabels[ptIdx]);
            var lines = [];
            lines.push(
                '<div style="font-weight:700;color:#0f172a;font-size:12.5px;margin-bottom:3px;border-bottom:1px solid #e2e8f0;padding-bottom:3px;">' +
                    label +
                    ' <span style="font-weight:500;color:#64748b;font-size:11px;">' +
                    escapeHtml(this.$t("components.InteractiveScatter.chart.row_hash", { row: d.rowIndices[ptIdx] })) +
                    "</span></div>"
            );
            if (this.cohortASet[ptIdx]) {
                lines.push(
                    '<div style="display:inline-block;margin:1px 0 3px;padding:1px 6px;border-radius:999px;background:#eef2ff;border:1px solid #c7d2fe;color:#3730a3;font-size:10.5px;font-weight:700;">' +
                        escapeHtml(this.$t("components.InteractiveScatter.chart.cohort_a_badge", { label: this.cohortALabel })) +
                        "</div>"
                );
            } else if (this.cohortBSet[ptIdx]) {
                lines.push(
                    '<div style="display:inline-block;margin:1px 0 3px;padding:1px 6px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:10.5px;font-weight:700;">' +
                        escapeHtml(this.$t("components.InteractiveScatter.chart.cohort_b_badge", { label: this.cohortBLabel })) +
                        "</div>"
                );
            }
            lines.push(
                '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;">' +
                    "<span>" +
                    escapeHtml(d.xLabel) +
                    ":</span><strong style='font-variant-numeric:tabular-nums;'>" +
                    escapeHtml(formatCoord(d.x[ptIdx])) +
                    "</strong></div>"
            );
            lines.push(
                '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;">' +
                    "<span>" +
                    escapeHtml(d.yLabel) +
                    ":</span><strong style='font-variant-numeric:tabular-nums;'>" +
                    escapeHtml(formatCoord(d.y[ptIdx])) +
                    "</strong></div>"
            );
            if (this.hasClusters) {
                lines.push(
                    '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;margin-top:2px;">' +
                        "<span>" +
                        escapeHtml(this.$t("components.InteractiveScatter.chart.cluster_label")) +
                        "</span><strong>" +
                        escapeHtml(d.clusters[ptIdx]) +
                        "</strong></div>"
                );
            }
            if (d.split.length === d.count && d.split[ptIdx] !== "NA") {
                lines.push(
                    '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#334155;">' +
                        "<span>" +
                        escapeHtml(this.$t("components.InteractiveScatter.chart.split_label")) +
                        "</span><strong>" +
                        escapeHtml(d.split[ptIdx]) +
                        "</strong></div>"
                );
            }
            var gKeys = this.groupKeys;
            var gLimit = Math.min(6, gKeys.length);
            for (var g = 0; g < gLimit; g++) {
                var gk = gKeys[g];
                lines.push(
                    '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#475569;">' +
                        "<span>" +
                        escapeHtml(gk) +
                        ":</span><strong>" +
                        escapeHtml(d.groups[gk][ptIdx]) +
                        "</strong></div>"
                );
            }
            if (this.activeColorBy.indexOf("cont:") === 0) {
                var ck = this.activeColorBy.slice(5);
                var cArr = d.colorVars[ck];
                if (cArr) {
                    var cv = cArr[ptIdx];
                    lines.push(
                        '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11.5px;color:#4338ca;margin-top:2px;border-top:1px dashed #e2e8f0;padding-top:2px;">' +
                            "<span>" +
                            escapeHtml(ck) +
                            ":</span><strong style='font-variant-numeric:tabular-nums;'>" +
                            escapeHtml(isFinite(cv) ? formatCoord(cv) : "NA") +
                            "</strong></div>"
                    );
                }
            }
            return '<div style="min-width:155px;max-width:280px;line-height:1.45;">' + lines.join("") + "</div>";
        },
        buildChartOption(forExport) {
            var isExport = Boolean(forExport);
            var d = this.normalized;
            var n = d.count;
            var pal = this.palette;
            var mode = this.activeColorBy;
            var isLarge = n >= 2000;
            var useLargeMode = isExport ? n > 5000 : true;
            var pointSize = n > 5000 ? 4 : n > 1000 ? 5.5 : n > 200 ? 7 : 9;
            if (isExport) {
                pointSize = n > 5000 ? 4.5 : n > 1000 ? 6 : n > 200 ? 7.5 : 9.5;
            }

            var series = [];
            var seriesPointMaps = [];
            var colorMap = {};
            var visualMap = null;
            var showLegend = false;

            if (mode.indexOf("cont:") === 0 && d.colorVars[mode.slice(5)]) {
                var contKey = mode.slice(5);
                var contVals = d.colorVars[contKey];
                var validData = [];
                var validMap = [];
                var naData = [];
                var naMap = [];
                var minV = Infinity;
                var maxV = -Infinity;

                for (var i = 0; i < n; i++) {
                    if (!isFinite(d.x[i]) || !isFinite(d.y[i])) {
                        continue;
                    }
                    var cv = contVals[i];
                    if (isFinite(cv)) {
                        if (cv < minV) {
                            minV = cv;
                        }
                        if (cv > maxV) {
                            maxV = cv;
                        }
                        validData.push([d.x[i], d.y[i], i, cv]);
                        validMap.push(i);
                    } else {
                        naData.push([d.x[i], d.y[i], i]);
                        naMap.push(i);
                    }
                }
                if (!isFinite(minV) || !isFinite(maxV)) {
                    minV = 0;
                    maxV = 1;
                } else if (minV === maxV) {
                    minV = minV - 0.5;
                    maxV = maxV + 0.5;
                }

                series.push({
                    name: contKey,
                    type: "scatter",
                    symbolSize: pointSize,
                    large: useLargeMode,
                    largeThreshold: isExport ? 5000 : 2000,
                    itemStyle: {
                        opacity: isLarge ? 0.72 : 0.88,
                    },
                    data: validData,
                });
                seriesPointMaps.push(validMap);

                if (naData.length > 0) {
                    series.push({
                        name: "NA",
                        type: "scatter",
                        symbolSize: Math.max(4, pointSize - 1),
                        large: useLargeMode,
                        largeThreshold: isExport ? 5000 : 2000,
                        itemStyle: {
                            color: "#cbd5e1",
                            opacity: 0.65,
                        },
                        data: naData,
                    });
                    seriesPointMaps.push(naMap);
                    showLegend = true;
                }

                visualMap = {
                    type: "continuous",
                    seriesIndex: 0,
                    dimension: 3,
                    min: minV,
                    max: maxV,
                    calculable: !isExport,
                    orient: "vertical",
                    right: 12,
                    top: "middle",
                    itemWidth: 12,
                    itemHeight: isExport ? 180 : 150,
                    text: [formatCoord(maxV), formatCoord(minV)],
                    textStyle: {
                        color: "#475569",
                        fontSize: 10.5,
                    },
                    inRange: {
                        color: VIRIDIS_STOPS,
                    },
                };
            } else {
                var catArr = null;
                if (mode === "__cluster__" && this.hasClusters) {
                    catArr = d.clusters;
                } else if (mode === "__split__" && this.hasMultiSplit) {
                    catArr = d.split;
                } else if (mode.indexOf("group:") === 0 && d.groups[mode.slice(6)]) {
                    catArr = d.groups[mode.slice(6)];
                }

                if (!catArr) {
                    var uniformData = [];
                    var uniformMap = [];
                    for (var u = 0; u < n; u++) {
                        if (!isFinite(d.x[u]) || !isFinite(d.y[u])) {
                            continue;
                        }
                        uniformData.push([d.x[u], d.y[u], u]);
                        uniformMap.push(u);
                    }
                    series.push({
                        name: this.$t("globals.common.samples"),
                        type: "scatter",
                        symbolSize: pointSize,
                        large: useLargeMode,
                        largeThreshold: isExport ? 5000 : 2000,
                        itemStyle: {
                            color: "#4f46e5",
                            opacity: isLarge ? 0.68 : 0.85,
                            borderColor: isLarge ? "transparent" : "rgba(255,255,255,0.65)",
                            borderWidth: isLarge ? 0 : 0.8,
                        },
                        data: uniformData,
                    });
                    seriesPointMaps.push(uniformMap);
                } else {
                    var buckets = Object.create(null);
                    var bucketMaps = Object.create(null);
                    var catOrder = [];
                    for (var p = 0; p < n; p++) {
                        if (!isFinite(d.x[p]) || !isFinite(d.y[p])) {
                            continue;
                        }
                        var key = catArr[p] || "NA";
                        if (!buckets[key]) {
                            buckets[key] = [];
                            bucketMaps[key] = [];
                            catOrder.push(key);
                        }
                        buckets[key].push([d.x[p], d.y[p], p]);
                        bucketMaps[key].push(p);
                    }
                    catOrder.sort(function (a, b) {
                        if (a === "NA") {
                            return 1;
                        }
                        if (b === "NA") {
                            return -1;
                        }
                        var na = Number(a);
                        var nb = Number(b);
                        if (isFinite(na) && isFinite(nb)) {
                            return na - nb;
                        }
                        return String(a).localeCompare(String(b));
                    });

                    var colorCursor = 0;
                    for (var b = 0; b < catOrder.length; b++) {
                        var catName = catOrder[b];
                        var colHex = catName === "NA" ? "#cbd5e1" : pal[colorCursor % pal.length];
                        if (catName !== "NA") {
                            colorCursor += 1;
                        }
                        colorMap[catName] = colHex;
                        series.push({
                            name: catName,
                            type: "scatter",
                            symbolSize: pointSize,
                            large: useLargeMode,
                            largeThreshold: isExport ? 5000 : 2000,
                            itemStyle: {
                                color: colHex,
                                opacity: catName === "NA" ? 0.55 : isLarge ? 0.72 : 0.86,
                                borderColor: isLarge ? "transparent" : "rgba(255,255,255,0.65)",
                                borderWidth: isLarge ? 0 : 0.8,
                            },
                            data: buckets[catName],
                        });
                        seriesPointMaps.push(bucketMaps[catName]);
                    }
                    showLegend = catOrder.length > 1 && catOrder.length <= 30;
                }
            }

            // Attach PCA top-15 biplot loading arrows to the first series if toggled on
            var loadingsMark = this.buildLoadingsMarkLine();
            if (loadingsMark && series.length > 0) {
                series[0].markLine = loadingsMark;
            }

            var brushableIndices = [];
            for (var si = 0; si < series.length; si++) {
                brushableIndices.push(si);
            }

            // Cohort A (indigo) & Cohort B (emerald) double-ring highlight halos
            var showHalos =
                isExport ||
                this._hasPersistentHalo ||
                this._suppressNextEmptyBrush ||
                this.hasCohortB ||
                this.activeBrushTarget === "B";
            var exportCohortLegendNames = [];

            if (showHalos && this.selectedPointIndices.length > 0 && this.selectedPointIndices.length <= 5000) {
                var haloAData = [];
                for (var ha = 0; ha < this.selectedPointIndices.length; ha++) {
                    var haIdx = this.selectedPointIndices[ha];
                    if (isFinite(d.x[haIdx]) && isFinite(d.y[haIdx])) {
                        haloAData.push([d.x[haIdx], d.y[haIdx], haIdx]);
                    }
                }
                if (haloAData.length > 0) {
                    series.push({
                        name: "__selection_halo_a_outer__",
                        type: "scatter",
                        silent: true,
                        animation: false,
                        symbolSize: pointSize + 9,
                        z: 9,
                        itemStyle: {
                            color: "transparent",
                            borderColor: "rgba(255, 255, 255, 0.92)",
                            borderWidth: 2,
                        },
                        data: haloAData,
                    });
                    seriesPointMaps.push(null);

                    var aLegendName = isExport
                        ? this.$t("components.InteractiveScatter.chart.cohort_a_legend", { label: this.cohortALabel, count: this.selectedRowIndices.length })
                        : "__selection_halo_a__";
                    series.push({
                        name: aLegendName,
                        type: "scatter",
                        silent: true,
                        animation: false,
                        symbolSize: pointSize + 6,
                        z: 10,
                        itemStyle: {
                            color: "rgba(79, 70, 229, 0.14)",
                            borderColor: "#4f46e5",
                            borderWidth: 2.2,
                        },
                        data: haloAData,
                    });
                    seriesPointMaps.push(null);
                    if (isExport) {
                        exportCohortLegendNames.push(aLegendName);
                    }
                }
            }

            if (showHalos && this.secondaryPointIndices.length > 0 && this.secondaryPointIndices.length <= 5000) {
                var haloBData = [];
                for (var hb = 0; hb < this.secondaryPointIndices.length; hb++) {
                    var hbIdx = this.secondaryPointIndices[hb];
                    if (isFinite(d.x[hbIdx]) && isFinite(d.y[hbIdx])) {
                        haloBData.push([d.x[hbIdx], d.y[hbIdx], hbIdx]);
                    }
                }
                if (haloBData.length > 0) {
                    series.push({
                        name: "__selection_halo_b_outer__",
                        type: "scatter",
                        silent: true,
                        animation: false,
                        symbolSize: pointSize + 9,
                        z: 9,
                        itemStyle: {
                            color: "transparent",
                            borderColor: "rgba(255, 255, 255, 0.92)",
                            borderWidth: 2,
                        },
                        data: haloBData,
                    });
                    seriesPointMaps.push(null);

                    var bLegendName = isExport
                        ? this.$t("components.InteractiveScatter.chart.cohort_b_legend", { label: this.cohortBLabel, count: this.secondaryRowIndices.length })
                        : "__selection_halo_b__";
                    series.push({
                        name: bLegendName,
                        type: "scatter",
                        silent: true,
                        animation: false,
                        symbolSize: pointSize + 6,
                        z: 10,
                        itemStyle: {
                            color: "rgba(5, 150, 105, 0.14)",
                            borderColor: "#059669",
                            borderWidth: 2.2,
                        },
                        data: haloBData,
                    });
                    seriesPointMaps.push(null);
                    if (isExport) {
                        exportCohortLegendNames.push(bLegendName);
                    }
                }
            }

            if (isExport && exportCohortLegendNames.length > 0) {
                showLegend = true;
            }

            var legendData = series
                .filter(function (s) {
                    return s.name && s.name.indexOf("__selection_halo") !== 0;
                })
                .map(function (s) {
                    return s.name;
                });

            var self = this;
            var gridRight = visualMap ? 86 : 26;
            var gridTop = isExport ? (showLegend ? 88 : 64) : showLegend ? 44 : 20;
            var isTargetB = this.activeBrushTarget === "B";

            var option = {
                animation: isExport ? false : n <= 1500,
                animationDuration: 220,
                backgroundColor: "#ffffff",
                grid: {
                    left: isExport ? 68 : 56,
                    right: gridRight,
                    top: gridTop,
                    bottom: isExport ? 58 : 48,
                    containLabel: true,
                },
                legend: showLegend
                    ? {
                          type: isExport && legendData.length <= 12 ? "plain" : "scroll",
                          top: isExport ? 54 : 6,
                          left: isExport ? "center" : 14,
                          right: isExport ? undefined : visualMap ? 74 : 14,
                          itemWidth: 10,
                          itemHeight: 10,
                          icon: "circle",
                          textStyle: {
                              color: "#334155",
                              fontSize: isExport ? 11.5 : 11.5,
                          },
                          data: legendData,
                      }
                    : { show: false },
                toolbox: {
                    show: false,
                },
                xAxis: {
                    type: "value",
                    name: d.xLabel,
                    nameLocation: "middle",
                    nameGap: isExport ? 32 : 28,
                    nameTextStyle: {
                        color: "#334155",
                        fontSize: isExport ? 13 : 12,
                        fontWeight: 600,
                    },
                    scale: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                yAxis: {
                    type: "value",
                    name: d.yLabel,
                    nameLocation: "middle",
                    nameGap: isExport ? 46 : 40,
                    nameTextStyle: {
                        color: "#334155",
                        fontSize: isExport ? 13 : 12,
                        fontWeight: 600,
                    },
                    scale: true,
                    axisLine: { lineStyle: { color: "#cbd5e1" } },
                    axisLabel: { color: "#64748b", fontSize: 11 },
                    splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
                },
                series: series,
            };

            if (isExport) {
                var exportDatasetLabel = this.fileName || this.$t("components.InteractiveScatter.chart.dataset_fallback");
                var subBits = [
                    exportDatasetLabel,
                    this.$t("components.InteractiveScatter.chart.subtitle_samples", { count: this.formatCount(n) }),
                    this.$t("components.InteractiveScatter.chart.subtitle_color", { color: this.activeColorLabel }),
                ];
                if (this.hasCohortB) {
                    subBits.push(
                        this.$t("components.InteractiveScatter.chart.subtitle_dual", {
                            labelA: this.cohortALabel,
                            countA: this.selectedRowIndices.length,
                            labelB: this.cohortBLabel,
                            countB: this.secondaryRowIndices.length,
                        })
                    );
                } else if (this.selectedRowIndices.length > 0) {
                    subBits.push(
                        this.$t("components.InteractiveScatter.chart.subtitle_single", {
                            labelA: this.cohortALabel,
                            countA: this.selectedRowIndices.length,
                        })
                    );
                }
                option.title = {
                    text: this.displayTitle || this.$t("components.InteractiveScatter.chart.embedding_suffix", { mode: this.methodLabel }),
                    subtext: subBits.join("  \u00b7  "),
                    left: "center",
                    top: 10,
                    itemGap: 4,
                    textStyle: {
                        color: "#0f172a",
                        fontSize: 16,
                        fontWeight: 700,
                    },
                    subtextStyle: {
                        color: "#475569",
                        fontSize: 11.5,
                    },
                };
            } else {
                option.tooltip = {
                    trigger: "item",
                    confine: true,
                    backgroundColor: "rgba(255, 255, 255, 0.97)",
                    borderColor: "#cbd5e1",
                    borderWidth: 1,
                    padding: [8, 11],
                    textStyle: {
                        color: "#0f172a",
                        fontSize: 12,
                    },
                    extraCssText: "box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); border-radius: 8px;",
                    formatter: function (p) {
                        return self.formatTooltip(p);
                    },
                };
                option.brush = {
                    toolbox: ["rect", "polygon", "clear"],
                    seriesIndex: brushableIndices,
                    xAxisIndex: 0,
                    yAxisIndex: 0,
                    throttleType: "debounce",
                    throttleDelay: 100,
                    brushStyle: {
                        borderWidth: 1.5,
                        color: isTargetB ? "rgba(5, 150, 105, 0.14)" : "rgba(79, 70, 229, 0.12)",
                        borderColor: isTargetB ? "#059669" : "#4f46e5",
                    },
                    outOfBrush: {
                        colorAlpha: 0.2,
                    },
                };
                option.dataZoom = [
                    {
                        type: "inside",
                        xAxisIndex: 0,
                        filterMode: "none",
                    },
                    {
                        type: "inside",
                        yAxisIndex: 0,
                        filterMode: "none",
                    },
                ];
            }

            if (visualMap) {
                option.visualMap = visualMap;
            }

            return {
                option: option,
                seriesPointMaps: seriesPointMaps,
                colorMap: colorMap,
            };
        },
        renderChart() {
            var chart = this.ensureChart();
            if (!chart || !this.hasValidData) {
                return;
            }
            var built = this.buildChartOption(false);
            this._seriesPointMaps = built.seriesPointMaps;
            this._colorMap = built.colorMap;
            this._isUpdatingChart = true;
            try {
                chart.setOption(built.option, true);
            } finally {
                var self = this;
                setTimeout(function () {
                    self._isUpdatingChart = false;
                }, 0);
            }
        },
        checkDemoServer() {
            if (this.$config && this.$config.isDemoServer) {
                this.$message.warning(this.$t("globals.demo_server.function_disabled"));
                return true;
            }
            return false;
        },
        ensureFileId() {
            if (this.fileId === null || typeof this.fileId === "undefined" || this.fileId === "") {
                this.$message.warning(this.$t("components.InteractiveScatter.messages.missing_dataset_id"));
                return false;
            }
            return true;
        },
        newActionCancelToken() {
            if (this._actionCancelSource) {
                this._actionCancelSource.cancel("Superseded cohort export request");
            }
            var source = axios.CancelToken.source();
            this._actionCancelSource = source;
            return source.token;
        },
        resolveTempFilePath(msg, cancelToken) {
            var self = this;
            var hash = msg && (msg.objectHash || msg.artifactToken || msg.saveObjectHash || msg.saveDatasetHash);
            if (!hash) {
                return Promise.reject(new Error(this.$t("components.InteractiveScatter.messages.missing_object_hash")));
            }
            return getDatasetTempPath({ objectHash: hash }, { cancelToken: cancelToken }).then(function (resp) {
                if (resp && resp.data && resp.data.success === true) {
                    var artifactHash = resolveTempArtifactToken(resp.data.message, hash);
                    if (artifactHash) {
                        return artifactHash;
                    }
                }
                throw new Error(self.$t("components.InteractiveScatter.messages.temp_token_error"));
            });
        },
        buildSubsetOrDualExportPayload(overrideMode) {
            var mode = overrideMode || (this.hasCohortB ? "dual" : "subset");
            if (mode === "subset") {
                return {
                    selectedFileID: this.fileId,
                    rowIndices: this.selectedRowIndices.slice(),
                    exportMode: "subset"
                };
            }
            var annCol = this.resolvedAnnotationColumn;
            var lblA = sanitizeCohortLabel(this.cohortALabel, "Selected");
            if (mode === "dual" && this.hasCohortB) {
                var lblB = sanitizeCohortLabel(this.cohortBLabel, "Cohort_B");
                if (lblA.toLowerCase() === lblB.toLowerCase()) {
                    lblB = lblB + "_B";
                }
                return {
                    selectedFileID: this.fileId,
                    rowIndices: this.selectedRowIndices.slice(),
                    secondaryRowIndices: this.secondaryRowIndices.slice(),
                    allRowIndices: this.allRowIndices.slice(),
                    exportMode: "dual",
                    annotationColumn: annCol,
                    selectedLabel: lblA,
                    otherLabel: lblB
                };
            }
            var lblOther = "Other";
            if (lblA.toLowerCase() === lblOther.toLowerCase()) {
                lblOther = "Rest";
            }
            return {
                selectedFileID: this.fileId,
                rowIndices: this.selectedRowIndices.slice(),
                allRowIndices: this.allRowIndices.slice(),
                exportMode: "annotated",
                annotationColumn: annCol,
                selectedLabel: lblA,
                otherLabel: lblOther
            };
        },
        handleDownloadCsv() {
            if (this.checkDemoServer() || !this.ensureFileId() || this.selectedRowIndices.length === 0) {
                return;
            }
            var cancelToken = this.newActionCancelToken();
            this.actionLoading.download = true;
            var self = this;
            var isDual = this.hasCohortB;
            var totalExportCount = isDual
                ? this.selectedRowIndices.length + this.secondaryRowIndices.length
                : this.selectedRowIndices.length;

            exportCohortCsv(this.buildSubsetOrDualExportPayload(), { cancelToken: cancelToken })
                .then(function (response) {
                    self.actionLoading.download = false;
                    var msg = response && response.data && response.data.success === true ? response.data.message : null;
                    var objectHash = msg && (msg.objectHash || msg.saveObjectHash || msg.saveDatasetHash);
                    if (!objectHash) {
                        var errMsg = (msg && msg.error) || (response && response.data && response.data.error) || self.$t("components.InteractiveScatter.messages.generate_csv_failed");
                        self.$message.error(String(errMsg));
                        return;
                    }
                    var cleanName = isDual
                        ? sanitizeFilenameBase(self.fileName, "dataset") +
                          "_" +
                          sanitizeFilenameBase(self.cohortALabel, "A") +
                          "_vs_" +
                          sanitizeFilenameBase(self.cohortBLabel, "B")
                        : sanitizeFilenameBase(self.fileName, "dataset") + "_cohort_" + self.selectedRowIndices.length;
                    return downloadSavedObject(objectHash, cleanName, { cancelToken: cancelToken, silentError: true }).then(function () {
                        self.$message.success(self.$t("components.InteractiveScatter.messages.downloading_csv", { count: totalExportCount }));
                    });
                })
                .catch(function (error) {
                    self.actionLoading.download = false;
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self.$message.error(self.$t("components.InteractiveScatter.messages.download_csv_error"));
                });
        },
        handleSaveWorkspaceCommand(command) {
            if (command === "annotated") {
                this.saveCohortToWorkspace(this.hasCohortB ? "dual" : "annotated", { sendToSimon: false });
                return;
            }
            this.saveCohortToWorkspace("subset", { sendToSimon: false });
        },
        handleSaveToWorkspace(overrideMode) {
            var mode = typeof overrideMode === "string" && overrideMode ? overrideMode : (this.hasCohortB ? "dual" : "subset");
            this.saveCohortToWorkspace(mode, { sendToSimon: false });
        },
        handleSaveAndSendToSimon() {
            if (!this.canTrainVsRest) {
                return;
            }
            this.saveCohortToWorkspace(this.hasCohortB ? "dual" : "annotated", { sendToSimon: true });
        },
        saveCohortToWorkspace(exportMode, options) {
            if (this.checkDemoServer() || !this.ensureFileId() || this.selectedRowIndices.length === 0) {
                return;
            }
            var mode = exportMode === "annotated" || exportMode === "dual" ? exportMode : "subset";
            if (mode === "annotated" && !this.hasCohortB && this.unselectedCount < 1) {
                this.$message.warning(this.$t("components.InteractiveScatter.messages.annotated_needs_unselected"));
                return;
            }
            var redirectToSimon = Boolean(options && options.sendToSimon);
            var loadingKey = redirectToSimon ? "simon" : "save";
            var cancelToken = this.newActionCancelToken();
            this.actionLoading[loadingKey] = true;
            var self = this;
            var isDual = mode === "dual" && this.hasCohortB;
            var isAnnotated = mode === "annotated";
            var resolvedAnnCol = mode === "subset" ? "" : this.resolvedAnnotationColumn;
            var totalExportCount = isDual
                ? this.selectedRowIndices.length + this.secondaryRowIndices.length
                : (isAnnotated ? this.pointCount : this.selectedRowIndices.length);
            var base = sanitizeFilenameBase(this.fileName, "dataset");
            var cohortFilename = isDual
                ? base +
                  "_" +
                  sanitizeFilenameBase(this.cohortALabel, "A") +
                  "_vs_" +
                  sanitizeFilenameBase(this.cohortBLabel, "B") +
                  "_" +
                  formatTimestampTag() +
                  ".csv"
                : (isAnnotated
                    ? base + "_" + sanitizeFilenameBase(resolvedAnnCol, DEFAULT_ANNOTATION_COLUMN) + "_" + formatTimestampTag() + ".csv"
                    : base + "_cohort_" + this.selectedRowIndices.length + "_" + formatTimestampTag() + ".csv");

            exportCohortCsv(this.buildSubsetOrDualExportPayload(mode), { cancelToken: cancelToken })
                .then(function(response) {
                    if (!response || !response.data || response.data.success !== true || !response.data.message) {
                        throw new Error(self.$t("components.InteractiveScatter.messages.cohort_export_failed"));
                    }
                    var msg = response.data.message;
                    if (typeof msg.annotationColumn === "string" && msg.annotationColumn.trim()) {
                        resolvedAnnCol = msg.annotationColumn.trim();
                    } else if (mode === "subset") {
                        resolvedAnnCol = "";
                    }
                    var rc = toFiniteNumber(msg.rowCount);
                    if (isFinite(rc) && rc > 0) {
                        totalExportCount = rc;
                    }
                    return self.resolveTempFilePath(msg, cancelToken);
                })
                .then(function(filePath) {
                    return uploadTempToWorkspace(filePath, cohortFilename, { cancelToken: cancelToken });
                })
                .then(function(uploadResp) {
                    self.actionLoading[loadingKey] = false;
                    if (!uploadResp || !uploadResp.data || uploadResp.data.success !== true || !uploadResp.data.message) {
                        throw new Error(self.$t("components.InteractiveScatter.messages.workspace_upload_failed"));
                    }
                    var rawFile = uploadResp.data.message;
                    var fileRecord = buildWorkspaceFileRecord(rawFile);
                    self.lastSavedFile = fileRecord;
                    self.lastSavedAnnotationColumn = resolvedAnnCol;
                    self.$emit("saved-to-workspace", rawFile);

                    if (redirectToSimon && fileRecord) {
                        self.$message.success(
                            resolvedAnnCol
                                ? self.$t("components.InteractiveScatter.messages.saved_opening_simon_with_col", { filename: fileRecord.basename, column: resolvedAnnCol })
                                : self.$t("components.InteractiveScatter.messages.saved_opening_simon", { filename: fileRecord.basename })
                        );
                        self.sendFileToSimon(fileRecord, resolvedAnnCol);
                        return;
                    }

                    if (fileRecord && self.$notify) {
                        var h = self.$createElement;
                        var titleText = isDual
                            ? self.$t("components.InteractiveScatter.messages.notify_dual_title")
                            : (isAnnotated
                                ? self.$t("components.InteractiveScatter.messages.notify_annotated_title")
                                : self.$t("components.InteractiveScatter.messages.notify_subset_title"));
                        var detailText = resolvedAnnCol
                            ? self.$t("components.InteractiveScatter.messages.notify_detail_with_col", {
                                filename: fileRecord.basename,
                                count: totalExportCount,
                                column: resolvedAnnCol
                            })
                            : self.$t("components.InteractiveScatter.messages.notify_detail", {
                                filename: fileRecord.basename,
                                count: totalExportCount
                            });
                        self.$notify({
                            title: titleText,
                            type: "success",
                            duration: 7000,
                            message: h("div", null, [
                                h("div", { style: "margin-bottom:4px;" }, detailText),
                                h("div", { style: "display:flex;gap:10px;align-items:center;" }, [
                                    h(
                                        "a",
                                        {
                                            style: "color:#4f46e5;font-weight:600;cursor:pointer;text-decoration:underline;",
                                            on: {
                                                click: function() {
                                                    self.openFileInDiscovery(fileRecord);
                                                }
                                            }
                                        },
                                        self.$t("components.InteractiveScatter.cohort_bar.open_in_discovery")
                                    ),
                                    h(
                                        "a",
                                        {
                                            style: "color:#047857;font-weight:600;cursor:pointer;text-decoration:underline;",
                                            on: {
                                                click: function() {
                                                    self.sendFileToSimon(fileRecord, resolvedAnnCol);
                                                }
                                            }
                                        },
                                        self.$t("components.InteractiveScatter.cohort_bar.send_to_simon")
                                    )
                                ])
                            ])
                        });
                    } else {
                        self.$message.success(self.$t("components.InteractiveScatter.messages.saved_workspace_success"));
                    }
                })
                .catch(function(error) {
                    self.actionLoading[loadingKey] = false;
                    if (axios.isCancel(error)) {
                        return;
                    }
                    self.$message.error(error && error.message ? error.message : self.$t("components.InteractiveScatter.messages.save_workspace_error"));
                });
        },
        handleTrainVsRest() {
            if (this.checkDemoServer() || !this.ensureFileId() || !this.canTrainVsRest) {
                return;
            }
            this.syncDiscoverySession();
            this.expressDialogVisible = true;
        },
        onExpressSavedToWorkspace(rawFile) {
            var fileRecord = buildWorkspaceFileRecord(rawFile);
            if (fileRecord) {
                this.lastSavedFile = fileRecord;
                this.lastSavedAnnotationColumn =
                    rawFile && typeof rawFile.annotationColumn === "string" ? rawFile.annotationColumn.trim() : "";
            }
            this.$emit("saved-to-workspace", rawFile);
        },
        onExpressLaunched(payload) {
            this.$emit("automl-launched", payload);
        },
        sendFileToSimon(fileRecord, savedAnnotationCol) {
            if (!fileRecord || !fileRecord.id) {
                return;
            }
            var newId = fileRecord.id;
            var outcomeCol = typeof savedAnnotationCol === "string" ? savedAnnotationCol.trim() : "";
            this.$store.dispatch("setSelectedFiles", [fileRecord]);
            if (outcomeCol) {
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", [outcomeCol]);
            }
            try {
                window.sessionStorage.setItem(
                    PENDING_OUTCOME_STORAGE_KEY,
                    JSON.stringify({
                        fileId: newId,
                        outcome: outcomeCol || "",
                        source: "lasso_cohort",
                        ts: Date.now()
                    })
                );
            } catch (e) {
                /* ignore sessionStorage quota or privacy errors */
            }
            this.$emit("send-to-simon", {
                file: fileRecord,
                annotationColumn: outcomeCol
            });
            this.$router.push({
                path: "/apps/supervised-learning/start-analysis",
                query: { file: String(newId) }
            });
        },
        openFileInDiscovery(fileRecord) {
            if (!fileRecord || !fileRecord.id) {
                return;
            }
            this.$store.dispatch("setSelectedFiles", [fileRecord]);
            this.$emit("open-in-discovery", fileRecord);
            this.$router.push({
                path: "/apps/unsupervised-learning/start-exploration",
                query: { file: String(fileRecord.id) },
            });
        },
        formatCount(val) {
            if (val === null || typeof val === "undefined" || !isFinite(val)) {
                return "0";
            }
            return Math.round(Number(val)).toLocaleString();
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-interactive-scatter {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

    *,
    *::before,
    *::after {
        box-sizing: border-box;
    }
}

.tabular-num {
    font-variant-numeric: tabular-nums;
}

/* Top Control Strip */
.scatter-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding: 10px 14px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
}

.toolbar-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-width: 0;

    /deep/ .el-button {
        margin-left: 0;
    }
}

.scatter-title-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding-right: 4px;

    .scatter-mode-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #4f46e5;
        flex: 0 0 auto;
    }

    .scatter-title-text {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 220px;
    }

    .scatter-count-chip {
        font-size: 11px;
        font-weight: 600;
        color: #475569;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 999px;
        padding: 1px 7px;
        flex: 0 0 auto;
    }
}

.control-inline {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.control-label {
    font-size: 11.5px;
    font-weight: 600;
    color: #475569;
    white-space: nowrap;
}

.color-by-select {
    width: 175px;
}

.loadings-switch-wrap {
    padding: 0 4px;
    /deep/ .el-switch__label {
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
    }
}

.lasso-btn-group {
    display: inline-flex;
    flex-wrap: nowrap;
}

.opt-row {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;

    .opt-icon {
        font-size: 13px;
        &.is-indigo {
            color: #4f46e5;
        }
        &.is-emerald {
            color: #059669;
        }
        &.is-blue {
            color: #2563eb;
        }
        &.is-amber {
            color: #d97706;
        }
    }

    .opt-label-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .opt-meta {
        margin-left: auto;
        font-size: 11px;
        color: #94a3b8;
    }
}

.lasso-hint-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    font-size: 11.5px;
    font-weight: 500;
    color: #3730a3;
    background: #eef2ff;
    border-bottom: 1px solid #c7d2fe;

    &.is-cohort-b {
        color: #065f46;
        background: #ecfdf5;
        border-bottom-color: #a7f3d0;
    }
}

.hint-cancel-btn {
    margin-left: auto;
    border: 1px solid #6ee7b7;
    background: #ffffff;
    color: #065f46;
    border-radius: 999px;
    padding: 1px 8px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
        background: #d1fae5;
    }
}

/* Stage */
.scatter-stage {
    position: relative;
    width: 100%;
    min-height: 280px;
    background: #ffffff;
}

.scatter-canvas {
    width: 100%;
    height: 100%;

    &.mode-rect,
    &.mode-polygon {
        cursor: crosshair;
    }
}

.scatter-skeleton {
    width: 100%;
    height: 100%;

    /deep/ .ps-scatter-frame {
        border: none;
        border-radius: 0;
        height: 100%;
    }
}

.scatter-loading-overlay {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 5;
    background: rgba(248, 250, 252, 0.28);
    -webkit-backdrop-filter: blur(1.5px);
    backdrop-filter: blur(1.5px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    pointer-events: none;

    &.is-refresh {
        background: rgba(248, 250, 252, 0.2);
        -webkit-backdrop-filter: blur(1px);
        backdrop-filter: blur(1px);
    }
}

.scatter-empty {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 24px;
    color: #64748b;

    .scatter-empty-icon {
        font-size: 32px;
        color: #cbd5e1;
        margin-bottom: 10px;
    }

    .scatter-empty-title {
        font-size: 14px;
        font-weight: 700;
        color: #334155;
    }

    .scatter-empty-desc {
        margin-top: 4px;
        font-size: 12.5px;
        max-width: 360px;
    }
}

/* Floating Cohort Action Bar */
.cohort-action-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 14px;
    padding: 11px 14px;
    background: #f8fafc;
    border-top: 2px solid #4f46e5;
    box-shadow: 0 -4px 14px rgba(15, 23, 42, 0.06);
}

.cohort-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    min-width: 0;
    flex: 1 1 260px;
}

.cohort-count-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: #0f172a;

    .cohort-badge-dot {
        width: 9px;
        height: 9px;
        border-radius: 999px;
        background: #4f46e5;
        flex: 0 0 auto;
    }

    .cohort-count-text {
        font-weight: 700;
        font-size: 13px;
    }

    .cohort-count-label {
        color: #475569;
    }
}

.cohort-comp-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
}

.comp-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    font-size: 11px;
    color: #334155;

    .comp-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        flex: 0 0 auto;
    }

    .comp-label {
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 90px;
    }

    .comp-val {
        color: #64748b;
    }
}

.cohort-buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;

    /deep/ .el-button {
        margin-left: 0 !important;
    }
}

.train-btn-tooltip-wrap {
    display: inline-flex;
}

.btn-train-cohort {
    background-color: #4f46e5;
    border-color: #4f46e5;
    font-weight: 600;

    &:hover,
    &:focus {
        background-color: #4338ca;
        border-color: #4338ca;
    }

    &.is-disabled {
        background-color: #a5b4fc;
        border-color: #a5b4fc;
    }
}

.cohort-saved-notice {
    flex: 1 1 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border-radius: 8px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #065f46;
    font-size: 12px;

    .saved-open-link {
        padding: 0;
        font-size: 12px;
        font-weight: 700;
        color: #4f46e5;
    }
}

/* Dual-Cohort Inline Chips */
.cohort-dual-pills {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    min-width: 0;
}

.cohort-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 12px;
    cursor: pointer;
    border: 1.5px solid transparent;
    max-width: 100%;
    transition: box-shadow 0.15s ease, border-color 0.15s ease;

    &.is-cohort-a {
        background: #eef2ff;
        border-color: #c7d2fe;
        color: #312e81;

        &.is-target {
            border-color: #4f46e5;
            box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.14);
        }
    }

    &.is-cohort-b {
        background: #ecfdf5;
        border-color: #a7f3d0;
        color: #064e3b;

        &.is-target {
            border-color: #059669;
            box-shadow: 0 0 0 2px rgba(5, 150, 105, 0.14);
        }
    }

    .cohort-badge-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        flex: 0 0 auto;

        &.is-a {
            background: #4f46e5;
        }
        &.is-b {
            background: #059669;
        }
    }

    .cohort-tag-prefix {
        font-size: 10.5px;
        font-weight: 800;
        opacity: 0.72;
    }

    .cohort-count-text {
        font-size: 11.5px;
        font-weight: 700;
        white-space: nowrap;
    }
}

.cohort-label-btn {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    border: 0;
    background: transparent;
    padding: 0;
    color: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: text;
    min-width: 0;

    .cohort-label-name {
        max-width: 120px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    i {
        font-size: 10.5px;
        opacity: 0.55;
    }

    &:hover i {
        opacity: 1;
    }
}

.cohort-label-input {
    width: 96px;
    max-width: 120px;
    padding: 1px 5px;
    font-size: 11.5px;
    font-weight: 600;
    color: #0f172a;
    background: #ffffff;
    border: 1px solid #6366f1;
    border-radius: 4px;
    outline: none;
}

.cohort-clear-b-btn {
    border: 0;
    background: rgba(6, 78, 59, 0.1);
    color: #065f46;
    width: 16px;
    height: 16px;
    line-height: 14px;
    text-align: center;
    border-radius: 999px;
    padding: 0;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    flex: 0 0 auto;

    &:hover {
        background: #059669;
        color: #ffffff;
    }
}

.cohort-vs-sep {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    color: #64748b;
}

.cohort-rest-text {
    font-size: 12px;
    font-weight: 600;
    color: #475569;
}

.btn-compare-cohort-b {
    border-color: #6ee7b7;
    color: #047857;
    font-weight: 600;

    &:hover,
    &:focus {
        border-color: #059669;
        background: #ecfdf5;
        color: #065f46;
    }
}

.cohort-b-pending-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 9px;
    border-radius: 999px;
    background: #ecfdf5;
    border: 1px dashed #059669;
    color: #065f46;
    font-size: 11.5px;
    font-weight: 600;

    .pending-pulse {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: #059669;
    }

    .pending-cancel-btn {
        border: 0;
        background: transparent;
        color: #065f46;
        font-size: 14px;
        line-height: 1;
        cursor: pointer;
        padding: 0 1px;
    }
}

.cohort-excluded-note {
    font-size: 11px;
    color: #64748b;
}

/* Collapsible Live Bio-Inspector Strip */
.bio-inspector-strip {
    background: #ffffff;
    border-top: 1px solid #e2e8f0;
}

.bio-inspector-header {
    width: 100%;
    border: 0;
    background: #f1f5f9;
    padding: 7px 14px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 12px;
    cursor: pointer;
    text-align: left;
    color: #0f172a;
    transition: background-color 0.15s ease;

    &:hover {
        background: #e8eef5;
    }
}

.bio-head-left,
.bio-head-right {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px;
    min-width: 0;
}

.bio-head-icon {
    color: #4f46e5;
    font-size: 14px;
}

.bio-head-title {
    font-size: 12px;
    font-weight: 700;
    color: #0f172a;
}

.bio-head-scope {
    font-size: 11.5px;
    color: #475569;
}

.bio-status-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    color: #4338ca;
    font-weight: 600;
}

.bio-shield-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #92400e;
    font-size: 11px;
    font-weight: 600;
}

.bio-chevron {
    font-size: 12px;
    color: #475569;
}

.bio-inspector-body {
    padding: 10px 14px 12px;
    display: flex;
    flex-direction: column;
    gap: 9px;
    background: #fcfdff;
}

.bio-instant-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
}

.bio-chip-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    min-width: 0;
}

.bio-sub-label {
    font-size: 11px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.02em;
}

.bio-purity-chip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 7px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    font-size: 11px;
    color: #334155;
    max-width: 100%;

    .pur-col {
        color: #64748b;
    }

    .pur-val {
        color: #0f172a;
        max-width: 90px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pur-pct {
        font-weight: 700;
        color: #4338ca;
    }

    .pur-vs {
        color: #64748b;
        font-size: 10.5px;
    }
}

.bio-loading-chip {
    display: inline-flex;
    align-items: center;
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;

    &.is-up {
        background: #eef2ff;
        color: #3730a3;
        border: 1px solid #c7d2fe;
    }

    &.is-down {
        background: #fef2f2;
        color: #991b1b;
        border: 1px solid #fecaca;
    }
}

.bio-shifts-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.bio-shifts-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(206px, 1fr));
    gap: 7px;
}

.bio-shift-card {
    padding: 6px 9px;
    border-radius: 8px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left-width: 3px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;

    &.is-up {
        border-left-color: #4f46e5;
    }

    &.is-down {
        border-left-color: #e11d48;
    }
}

.shift-card-top {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
}

.shift-dir-badge {
    width: 16px;
    height: 16px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 800;
    flex: 0 0 auto;

    &.is-up {
        background: #eef2ff;
        color: #3730a3;
    }

    &.is-down {
        background: #ffe4e6;
        color: #be123c;
    }
}

.shift-feat-name {
    font-size: 11.5px;
    font-weight: 700;
    color: #0f172a;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.shift-card-metrics {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 11px;
}

.shift-d {
    font-weight: 700;
    color: #334155;
}

.shift-fdr {
    color: #64748b;

    &.is-sig {
        color: #047857;
        font-weight: 700;
    }
}

.bio-shifts-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 10px;
    font-size: 10.5px;
    color: #64748b;
}

.bio-artifact-badge {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: #047857;
    font-weight: 600;
}

.bio-empty-inline {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: #64748b;

    &.is-warn {
        color: #92400e;
    }
}

.bio-retry-btn {
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    border-radius: 4px;
    padding: 1px 7px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
        border-color: #4f46e5;
        color: #4f46e5;
    }
}

.cohort-ann-col-wrap {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 999px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    height: 28px;

    .cohort-ann-col-label {
        font-size: 10.5px;
        font-weight: 700;
        text-transform: uppercase;
        color: #64748b;
    }

    .cohort-ann-col-input {
        width: 118px;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 11.5px;
        font-weight: 600;
        color: #0f172a;
        padding: 0;
    }
}

.saved-action-sep {
    color: #6ee7b7;
    font-weight: 700;
}

.bio-underpowered-banner {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 7px 10px;
    border-radius: 7px;
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    color: #1e40af;
    font-size: 11.5px;
    line-height: 1.4;
}

.bio-cat-section {
    display: flex;
    flex-direction: column;
    gap: 5px;
}

.bio-cat-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.bio-cat-card {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border-radius: 7px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    font-size: 11px;
    color: #334155;
    max-width: 100%;

    .pur-col {
        color: #64748b;
    }

    .pur-val {
        color: #0f172a;
        max-width: 110px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pur-pct {
        font-weight: 700;
        color: #4338ca;
    }

    .pur-vs {
        color: #64748b;
        font-size: 10.5px;
    }
}

.bio-cat-badge {
    display: inline-flex;
    align-items: center;
    padding: 1px 5px;
    border-radius: 4px;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    color: #475569;
    font-size: 10px;
    font-weight: 600;
    line-height: 1.3;

    &.is-test {
        background: #eef2ff;
        border-color: #c7d2fe;
        color: #3730a3;
    }

    &.is-sig {
        background: #ecfdf5;
        border-color: #a7f3d0;
        color: #047857;
        font-weight: 700;
    }

    &.is-v {
        background: #f8fafc;
        color: #334155;
    }
}

.bio-shifts-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
}

.bio-shifts-count {
    font-weight: 500;
    text-transform: none;
    color: #64748b;
    margin-left: 3px;
}

.bio-seg-toggle {
    display: inline-flex;
    align-items: center;
    background: #e2e8f0;
    border-radius: 6px;
    padding: 2px;
    gap: 2px;
}

.bio-seg-btn {
    border: 0;
    background: transparent;
    color: #475569;
    font-size: 10.5px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 4px;
    cursor: pointer;
    line-height: 1.4;
    transition: background-color 0.12s ease, color 0.12s ease;

    &:hover {
        color: #0f172a;
    }

    &.is-active {
        background: #ffffff;
        color: #3730a3;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
    }
}

.bio-chart-panel {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
}

.bio-chart-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
    padding: 5px 9px;
    background: #f8fafc;
    border-bottom: 1px solid #f1f5f9;
}

.bio-chart-header-left,
.bio-chart-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.bio-mini-icon-btn {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    border-radius: 4px;
    padding: 2px 7px;
    font-size: 10.5px;
    font-weight: 600;
    cursor: pointer;
    line-height: 1.4;

    &:hover:not(:disabled) {
        border-color: #4f46e5;
        color: #4338ca;
    }

    &.is-pinned {
        background: #ecfdf5;
        border-color: #6ee7b7;
        color: #047857;
    }

    &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
}

.bio-chart-body {
    width: 100%;
    padding: 4px 6px;
}

.bio-inspector-chart-canvas {
    width: 100%;
    height: 210px;
}

.bio-chart-empty {
    padding: 16px 10px;
    justify-content: center;
}

.shift-lfc-badge {
    margin-left: auto;
    padding: 0 4px;
    border-radius: 4px;
    background: #eef2ff;
    border: 1px solid #c7d2fe;
    color: #3730a3;
    font-size: 9.5px;
    font-weight: 600;
    flex: 0 0 auto;
    white-space: nowrap;
}

.shift-p {
    color: #475569;
}

.shift-card-detail {
    font-size: 10px;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.bio-shifts-foot-left {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}

.bio-toggle-more-btn {
    border: 0;
    background: transparent;
    color: #4f46e5;
    font-size: 10.5px;
    font-weight: 700;
    padding: 0;
    cursor: pointer;

    &:hover {
        text-decoration: underline;
    }
}

.btn-export-svg,
.btn-pin-figure {
    font-weight: 600;
}

/* Slide transition */
.cohort-bar-slide-enter-active,
.cohort-bar-slide-leave-active {
    transition: opacity 0.2s ease, transform 0.2s ease;
}

.cohort-bar-slide-enter,
.cohort-bar-slide-leave-to {
    opacity: 0;
    transform: translateY(8px);
}

/* Responsive (375px mobile & 1440px desktop) */
@media (max-width: 1023px) {
    .btn-text-lg {
        display: none;
    }
}

@media (max-width: 767px) {
    .scatter-toolbar {
        padding: 8px 10px;
        gap: 8px;
    }

    .toolbar-left,
    .toolbar-right {
        width: 100%;
    }

    .color-by-select {
        width: 155px;
    }

    .btn-text {
        display: none;
    }

    .cohort-action-bar {
        padding: 10px;
    }

    .cohort-buttons {
        width: 100%;

        > .el-button,
        .train-btn-tooltip-wrap,
        .train-btn-tooltip-wrap > .el-button {
            flex: 1 1 auto;
        }
    }

    .bio-inspector-header,
    .bio-inspector-body {
        padding-left: 10px;
        padding-right: 10px;
    }

    .bio-shifts-grid {
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    }
}
</style>
