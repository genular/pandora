<template>
    <div class="pandora-package-selection">
        <!--
        <el-row v-if="is_demo === true">
            <el-col :span="24">
                <el-alert title="Notification:" description="Please note since you are using demo server for SMON backend your selection will be limited to 5 statistical packages at a time. To get over this limitation please configure your private PANDORA backend server." type="warning" style="margin-top: 20px;" show-icon> </el-alert>
            </el-col>
        </el-row>
        -->
        <div v-if="showOutcomeHint" class="outcome-hint-banner" role="status">
            <i class="el-icon-info outcome-hint-icon" aria-hidden="true"></i>
            <span class="outcome-hint-text">
                <template v-if="outcomeMode === 'survival'">
                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.banners.outcome_hint_survival") }}
                </template>
                <template v-else-if="outcomeMode === 'regression'">
                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.banners.outcome_hint_regression") }}
                </template>
                <template v-else>
                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.banners.outcome_hint_classification") }}
                </template>
            </span>
        </div>

        <div v-if="regimeAdvice && (regimeAdvice.hasProfile || regimePresets.length > 0)" class="regime-advisor-banner" :class="{ 'is-detected': regimeAdvice.hasProfile }" role="region" :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.regime.aria_label')">
            <div class="regime-banner-main">
                <div class="regime-banner-heading">
                    <span class="regime-eyebrow">
                        <i :class="detectedRegimeIcon" aria-hidden="true"></i>
                        {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.eyebrow") }}
                    </span>
                    <strong class="regime-title">{{ detectedRegimeTitle }}</strong>
                    <span v-if="regimeAdvice.hasProfile" key="regime-metrics" class="regime-metric-badges">
                        <span class="regime-metric-badge">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.metric_n_train", { count: regimeAdvice.cohortStats.nTrainEst, unit: regimeAdvice.cohortStats.unitLabel }) }}</span>
                        <span class="regime-metric-badge">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.metric_p", { count: regimeAdvice.cohortStats.nFeatures }) }}</span>
                        <span class="regime-metric-badge">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.metric_p_over_n", { ratio: formattedPOverN }) }}</span>
                    </span>
                </div>
                <p class="regime-rationale">{{ regimeAdvice.rationale }}</p>
            </div>
            <div class="regime-banner-actions">
                <el-button
                    v-if="recommendedPreset && recommendedPreset.available"
                    key="apply-rec-suite-btn"
                    size="mini"
                    type="primary"
                    round
                    icon="el-icon-magic-stick"
                    @click="applyRegimePreset(recommendedPreset)"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.apply_recommended") }}
                </el-button>
                <button
                    v-if="showSuggestedSamplingChip"
                    key="apply-sampling-chip"
                    type="button"
                    class="regime-suggest-chip"
                    @click="applySuggestedImbalanceSampling"
                >
                    <i class="el-icon-scale-to-original" aria-hidden="true"></i>
                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.enable_sampling", { method: formatSamplingLabel(regimeAdvice.suggestedImbalanceSampling) }) }}
                </button>
                <button
                    v-if="showSuggestedImputeChip"
                    key="apply-impute-chip"
                    type="button"
                    class="regime-suggest-chip"
                    @click="applySuggestedMedianImpute"
                >
                    <i class="el-icon-first-aid-kit" aria-hidden="true"></i>
                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.add_median_impute") }}
                </button>
            </div>
        </div>

        <div class="pkg-toolbar-strip">
            <div class="pkg-chip-group" role="group" :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.filters.aria_label')">
                <span class="chip-group-label">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.filters.title") }}:</span>
                <button
                    type="button"
                    class="pkg-chip"
                    :class="{ 'is-active': filter.classification }"
                    @click="toggleTypeFilter('classification')"
                >
                    {{ $t("globals.common.classification") }}
                </button>
                <button
                    type="button"
                    class="pkg-chip"
                    :class="{ 'is-active': filter.regression }"
                    @click="toggleTypeFilter('regression')"
                >
                    {{ $t("globals.common.regression") }}
                </button>
                <button
                    type="button"
                    class="pkg-chip"
                    :class="{ 'is-active': filter.survival }"
                    @click="toggleTypeFilter('survival')"
                >
                    {{ $t("globals.common.survival") }}
                </button>
                <button
                    type="button"
                    class="pkg-chip"
                    :class="{ 'is-active': filter.hideUnavailable }"
                    @click="toggleHideUnavailable"
                >
                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.filters.hide_unavailable") }}
                </button>
            </div>
            <div class="pkg-chip-group pkg-presets-group" role="group" :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.presets.aria_label')">
                <span class="chip-group-label">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.presets.title") }}:</span>
                <el-tooltip
                    v-for="preset in regimePresets"
                    :key="preset.id"
                    placement="top"
                    :open-delay="120"
                >
                    <div slot="content" class="regime-preset-tooltip">
                        <div class="preset-tt-sub">{{ preset.subtitle }}</div>
                        <div v-if="preset.internalIds.length > 0" key="tt-models-list" class="preset-tt-models">
                            {{ preset.internalIds.join(", ") }}
                        </div>
                        <div v-else key="tt-models-empty" class="preset-tt-models">
                            {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.presets.select_outcome_to_enable") }}
                        </div>
                    </div>
                    <button
                        type="button"
                        class="pkg-chip is-preset"
                        :class="{ 'is-recommended': preset.recommended, 'is-muted': showOutcomeHint || !preset.available }"
                        @click="applyRegimePreset(preset)"
                    >
                        <i :class="preset.icon || 'el-icon-magic-stick'" aria-hidden="true"></i>
                        <span>{{ preset.shortLabel || preset.label }}</span>
                        <span class="preset-count">({{ preset.packageIds.length }})</span>
                        <span v-if="preset.recommended" class="preset-rec-badge">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.presets.recommended_badge") }}</span>
                    </button>
                </el-tooltip>
            </div>
        </div>

        <el-row :gutter="16" class="package-columns-row">
            <el-col :xs="24" :sm="24" :md="12" class="package-column">
                <el-card class="box-card">
                    <div slot="header" class="card-header-flex">
                        <span class="header-title-wrap">
                            {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.available.title") }}
                            <span class="track-count">{{ enabledPackagesAvaliable }}/{{ allPackagesTotal }}</span>
                        </span>
                        <span class="select-all-wrap">
                            <span class="select-all-label">
                                {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.available.select_all") }}
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.available.select_all_tooltip')"
                                    :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.available.select_all')"
                                ></help-tooltip>
                            </span>
                            <el-switch
                                :value="allEnabledSelected"
                                :disabled="enabledPackagesTotal === 0"
                                :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.available.select_all')"
                                @change="handleToggleAllPackages"
                            ></el-switch>
                        </span>
                    </div>
                    <div class="box-item">
                        <el-row :gutter="8" class="search-filter-row">
                            <el-col :xs="24" :sm="13" class="search-filter-col">
                                <el-input
                                    v-model="searchInput"
                                    size="small"
                                    clearable
                                    prefix-icon="el-icon-search"
                                    :placeholder="$t('views.apps.supervised_learning.analysis.components.PackageSelection.filters.search_placeholder')"
                                    @input="onSearchInput"
                                    @clear="onSearchClear"
                                ></el-input>
                            </el-col>
                            <el-col :xs="24" :sm="11" class="search-filter-col">
                                <el-select
                                    class="flud-selects"
                                    size="small"
                                    v-model="filter.packagesFeatures"
                                    clearable
                                    multiple
                                    collapse-tags
                                    filterable
                                    :placeholder="$t('views.apps.supervised_learning.analysis.components.PackageSelection.filters.model_features_placeholder')"
                                >
                                    <el-option v-for="item in packagesFeatures" :key="item" :label="item" :value="item"></el-option>
                                </el-select>
                            </el-col>
                        </el-row>

                        <div class="filtered-actions-bar">
                            <span class="filtered-summary">
                                {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.filters.showing_count", { visible: visibleAvailablePackages.length, filtered: filteredAvailablePackages.length }) }}<span v-if="hasActiveFilter">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.filters.filtered_from", { total: avaliablePackages.length }) }}</span>
                            </span>
                            <div class="filtered-bar-btns">
                                <el-button
                                    v-if="hasActiveFilter"
                                    size="mini"
                                    type="text"
                                    @click="resetFilters"
                                >
                                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.filters.reset") }}
                                </el-button>
                                <el-button
                                    v-if="filteredEnabledAvailable.length > 0 && (hasActiveFilter || filter.packagesFeatures.length > 0)"
                                    size="mini"
                                    type="success"
                                    plain
                                    icon="el-icon-plus"
                                    @click="addAllFiltered"
                                >
                                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.filters.add_all_filtered", { count: filteredEnabledAvailable.length }) }}
                                </el-button>
                            </div>
                        </div>

                        <div class="draggable-containers">
                            <draggable
                                class="draggable-items"
                                tag="div"
                                :value="visibleAvailablePackages"
                                v-bind="dragOptions"
                                :move="onMove"
                                @change="onAvailableDragChange"
                                @start="isDragging = true"
                                @end="isDragging = false"
                            >
                                <div
                                    v-for="item in visibleAvailablePackages"
                                    :key="item.id"
                                    class="pkg-row draggable-item"
                                    :class="{ 'is-disabled': item.disabled, 'is-expanded': Boolean(expandedIds[item.id]) }"
                                >
                                    <div class="pkg-row-header" @click="toggleExpand(item.id)">
                                        <span
                                            v-if="!item.disabled"
                                            class="drag-handle"
                                            :title="$t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.drag_to_move')"
                                            @click.stop
                                        >&#8942;&#8942;</span>
                                        <span
                                            v-else
                                            class="drag-handle is-hidden"
                                            aria-hidden="true"
                                        ></span>
                                        <span
                                            :class="item.disabled ? 'item-icon fa fa-pause' : 'item-icon fa fa-play'"
                                            aria-hidden="true"
                                        ></span>
                                        <span class="pkg-title-block">
                                            <span class="item-title" :title="item.label">{{ item.label }}</span>
                                            <span v-if="getPackageWarnings(item).length > 0" class="pkg-warning-pills" @click.stop>
                                                <el-tooltip
                                                    v-for="warn in getPackageWarnings(item)"
                                                    :key="item.id + '_aw_' + warn.code"
                                                    :content="warn.detail"
                                                    placement="top"
                                                    :open-delay="120"
                                                >
                                                    <span class="pkg-warn-pill" :class="warn.severity === 'danger' ? 'is-danger' : 'is-warning'">
                                                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                                                        {{ warn.label }}
                                                    </span>
                                                </el-tooltip>
                                            </span>
                                        </span>
                                        <span class="item-library">{{ item.internal_id }}</span>
                                        <i
                                            class="pkg-chevron"
                                            :class="expandedIds[item.id] ? 'el-icon-arrow-down' : 'el-icon-arrow-right'"
                                            aria-hidden="true"
                                        ></i>
                                        <button
                                            type="button"
                                            class="pkg-action-btn is-add"
                                            :disabled="item.disabled"
                                            :title="item.disabled ? $t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.unavailable_for_outcome') : $t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.add_model', { label: item.label })"
                                            :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.add_model', { label: item.label })"
                                            @click.stop="selectPackage(item)"
                                        >
                                            <i class="el-icon-plus"></i>
                                        </button>
                                    </div>
                                    <div v-if="expandedIds[item.id]" class="pkg-row-details">
                                        <div class="pkg-meta-line">
                                            <span class="meta-label">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.title") }}:</span>
                                            <span class="meta-desc">
                                                <template v-for="(typeItem, typeIdx) in getPackageTypeLabels(item)">
                                                    <span v-if="typeIdx > 0" :key="'avail-sep-' + typeIdx"> / </span>
                                                    <span :key="'avail-type-' + typeIdx">{{ typeItem }}</span>
                                                </template>
                                            </span>
                                            <el-tag v-if="isSurvivalPkg(item)" size="mini" type="warning" style="margin-left: 6px;">{{ $t("globals.common.survival") }}</el-tag>
                                            <el-tooltip v-if="hasCitations(item)" placement="top">
                                                <div slot="content" class="pkg-citation-tooltip">
                                                    <div v-for="(value, key) in item.citations" :key="key" class="citation-entry">
                                                        <strong>{{ key }}</strong> - {{ value }}
                                                    </div>
                                                </div>
                                                <i class="el-icon-info pkg-info-icon" :title="$t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.citations')"></i>
                                            </el-tooltip>
                                        </div>
                                        <div v-if="nonEmptyTags(item).length > 0" class="tag-container">
                                            <el-tag
                                                v-for="tag in nonEmptyTags(item)"
                                                :key="item.id + '_' + tag"
                                                size="mini"
                                                :disable-transitions="true"
                                                type="info"
                                            >{{ tag }}</el-tag>
                                        </div>
                                    </div>
                                </div>
                            </draggable>

                            <div v-if="filteredAvailablePackages.length === 0" class="pkg-empty-state">
                                {{ hasActiveFilter ? $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.empty_filtered") : $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.empty_available") }}
                            </div>

                            <div v-if="remainingAvailableCount > 0" class="pkg-pagination-footer">
                                <el-button size="mini" plain round @click="showMoreAvailable">
                                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.show_more", { count: remainingAvailableCount }) }}
                                </el-button>
                                <el-button size="mini" type="text" @click="showAllAvailable">
                                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.show_all") }}
                                </el-button>
                            </div>
                        </div>
                    </div>
                </el-card>
            </el-col>

            <el-col :xs="24" :sm="24" :md="12" class="package-column">
                <el-card class="box-card">
                    <div slot="header" class="card-header-flex">
                        <span class="header-title-wrap">
                            {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.title") }}
                            <span class="track-count">{{ selectedPackages.length }}</span>
                        </span>
                        <div class="selected-header-controls">
                            <el-button
                                size="mini"
                                type="danger"
                                plain
                                round
                                icon="el-icon-delete"
                                :disabled="selectedPackages.length === 0"
                                @click="clearSelectedPackages"
                            >
                                {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.clear_selected") }}
                            </el-button>
                            <span class="timeout-control">
                                {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.timeout_label") }}:
                                <el-input-number size="mini" v-model="modelProcessingTimeLimit" :step="1" :min="1" :max="1000" :precision="0"></el-input-number>
                                <help-tooltip
                                    :content="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.timeout_tooltip')"
                                    :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.timeout_label')"
                                ></help-tooltip>
                            </span>
                        </div>
                    </div>
                    <div class="box-item">
                        <div class="selected-switches-row">
                            <div class="switch-item">
                                <span class="field-label">
                                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.extraction.title") }}
                                    <help-tooltip
                                        :content="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.extraction.description')"
                                        :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.extraction.title')"
                                    ></help-tooltip>
                                </span>
                                <el-switch v-model="filterExtraction" :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.extraction.title')"></el-switch>
                            </div>
                            <div class="switch-item">
                                <span class="field-label">
                                    {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.feature_selection.title") }}
                                    <help-tooltip
                                        :content="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.feature_selection.description')"
                                        :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.feature_selection.title')"
                                    ></help-tooltip>
                                </span>
                                <el-switch v-model="backwardSelection" :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.feature_selection.title')"></el-switch>
                            </div>
                        </div>
                        <div class="draggable-containers">
                            <draggable
                                class="draggable-items"
                                tag="div"
                                :value="selectedPackages"
                                v-bind="dragOptions"
                                :move="onMove"
                                @change="onSelectedDragChange"
                                @start="isDragging = true"
                                @end="isDragging = false"
                            >
                                <div
                                    v-for="item in selectedPackages"
                                    :key="item.id"
                                    class="pkg-row draggable-item"
                                    :class="{ 'is-disabled': item.disabled, 'is-expanded': Boolean(expandedIds[item.id]) }"
                                >
                                    <div class="pkg-row-header" @click="toggleExpand(item.id)">
                                        <span
                                            class="drag-handle"
                                            :title="$t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.drag_to_reorder')"
                                            @click.stop
                                        >&#8942;&#8942;</span>
                                        <span
                                            :class="item.disabled ? 'item-icon fa fa-pause' : 'item-icon fa fa-play'"
                                            aria-hidden="true"
                                        ></span>
                                        <span class="pkg-title-block">
                                            <span class="item-title" :title="item.label">{{ item.label }}</span>
                                            <span v-if="getPackageWarnings(item).length > 0" class="pkg-warning-pills" @click.stop>
                                                <el-tooltip
                                                    v-for="warn in getPackageWarnings(item)"
                                                    :key="item.id + '_aw_' + warn.code"
                                                    :content="warn.detail"
                                                    placement="top"
                                                    :open-delay="120"
                                                >
                                                    <span class="pkg-warn-pill" :class="warn.severity === 'danger' ? 'is-danger' : 'is-warning'">
                                                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                                                        {{ warn.label }}
                                                    </span>
                                                </el-tooltip>
                                            </span>
                                        </span>
                                        <span class="item-library">{{ item.internal_id }}</span>
                                        <i
                                            class="pkg-chevron"
                                            :class="expandedIds[item.id] ? 'el-icon-arrow-down' : 'el-icon-arrow-right'"
                                            aria-hidden="true"
                                        ></i>
                                        <button
                                            type="button"
                                            class="pkg-action-btn is-remove"
                                            :title="$t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.remove_model', { label: item.label })"
                                            :aria-label="$t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.remove_model', { label: item.label })"
                                            @click.stop="deSelectPackage(item)"
                                        >
                                            <i class="el-icon-close"></i>
                                        </button>
                                    </div>
                                    <div v-if="expandedIds[item.id]" class="pkg-row-details">
                                        <div class="pkg-meta-line">
                                            <span class="meta-label">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.title") }}:</span>
                                            <span class="meta-desc">
                                                <template v-for="(typeItem, typeIdx) in getPackageTypeLabels(item)">
                                                    <span v-if="typeIdx > 0" :key="'sel-sep-' + typeIdx"> / </span>
                                                    <span :key="'sel-type-' + typeIdx">{{ typeItem }}</span>
                                                </template>
                                            </span>
                                            <el-tag v-if="isSurvivalPkg(item)" size="mini" type="warning" style="margin-left: 6px;">{{ $t("globals.common.survival") }}</el-tag>
                                            <el-tooltip v-if="hasCitations(item)" placement="top">
                                                <div slot="content" class="pkg-citation-tooltip">
                                                    <div v-for="(value, key) in item.citations" :key="key" class="citation-entry">
                                                        <strong>{{ key }}</strong> - {{ value }}
                                                    </div>
                                                </div>
                                                <i class="el-icon-info pkg-info-icon" :title="$t('views.apps.supervised_learning.analysis.components.PackageSelection.containers.citations')"></i>
                                            </el-tooltip>
                                        </div>
                                        <div v-if="nonEmptyTags(item).length > 0" class="tag-container">
                                            <el-tag
                                                v-for="tag in nonEmptyTags(item)"
                                                :key="item.id + '_' + tag"
                                                size="mini"
                                                :disable-transitions="true"
                                                type="info"
                                            >{{ tag }}</el-tag>
                                        </div>
                                    </div>
                                </div>
                            </draggable>

                            <div v-if="selectedPackages.length === 0" class="pkg-empty-state">
                                {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.empty_selected") }}
                            </div>
                        </div>
                    </div>
                </el-card>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import draggable from "vuedraggable";
import responsiveMixin from "@/utils/responsiveMixin";
import { findObjectIndexByKey, removeDuplicateObjectsByKey, orderBy, debounce } from "@/utils/helpers";
import { computeRegimeAdvice } from "./regimeAdvisor";

var PAGE_STEP = 40;

var REGIME_META = {
    high_dim_omics: {
        titleKey: "views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.high_dim_omics.label",
        icon: "el-icon-cpu"
    },
    small_n: {
        titleKey: "views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.small_n.label",
        icon: "el-icon-aim"
    },
    clinical_tabular: {
        titleKey: "views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.clinical_tabular.label",
        icon: "el-icon-s-data"
    },
    nonlinear_interaction: {
        titleKey: "views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.nonlinear_interaction.label",
        icon: "el-icon-share"
    },
    imbalanced: {
        titleKey: "views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.imbalanced.label",
        icon: "el-icon-scale-to-original"
    },
    fast_sanity: {
        titleKey: "views.apps.supervised_learning.analysis.components.PackageSelection.regime.presets.fast_sanity.label",
        icon: "el-icon-timer"
    }
};

function unwrapProfileSummary(raw) {
    if (!raw) {
        return null;
    }
    if (Array.isArray(raw)) {
        return raw.length === 1 && raw[0] && typeof raw[0] === "object" ? raw[0] : null;
    }
    return typeof raw === "object" && Object.keys(raw).length > 0 ? raw : null;
}

function findProfileColumn(columns, colObj) {
    if (!Array.isArray(columns) || !colObj || typeof colObj !== "object") {
        return null;
    }
    for (var i = 0; i < columns.length; i++) {
        var c = columns[i];
        if (!c || typeof c !== "object") {
            continue;
        }
        if (typeof colObj.position !== "undefined" && colObj.position !== null && typeof c.position !== "undefined" && Number(c.position) === Number(colObj.position)) {
            return c;
        }
        if (colObj.remapped && c.remapped && String(c.remapped) === String(colObj.remapped)) {
            return c;
        }
        if (colObj.original && c.original && String(c.original) === String(colObj.original)) {
            return c;
        }
    }
    return null;
}

function countNumericProfileColumns(columns) {
    if (!Array.isArray(columns)) {
        return 0;
    }
    var count = 0;
    for (var i = 0; i < columns.length; i++) {
        var c = columns[i];
        if (!c || typeof c !== "object") {
            continue;
        }
        var t = typeof c.data_type === "string" ? c.data_type.toLowerCase().trim() : "";
        if (t === "numeric" || t === "integer" || t === "double" || t === "float" || Number(c.valid_numeric) === 1) {
            count += 1;
        }
    }
    return count;
}

function buildRegimeInputFromState(opts) {
    var profile = opts.datasetProfile && typeof opts.datasetProfile === "object" ? opts.datasetProfile : null;
    var summary = profile ? unwrapProfileSummary(profile.summary) : null;
    var columns = profile && Array.isArray(profile.columns) ? profile.columns : [];
    var mode = opts.outcomeMode === "regression" || opts.outcomeMode === "survival" ? opts.outcomeMode : "classification";

    var nRows = summary && isFinite(Number(summary.total_rows)) ? Math.max(0, Math.round(Number(summary.total_rows))) : 0;
    var missingPct = summary && isFinite(Number(summary.overall_na_pct)) ? Math.max(0, Number(summary.overall_na_pct)) : 0;

    var selFeatures = Array.isArray(opts.selectedFeatures) ? opts.selectedFeatures : [];
    var exclFeatures = Array.isArray(opts.excludeFeatures) ? opts.excludeFeatures : [];
    var hasAllToken = false;
    var explicitCount = 0;
    for (var s = 0; s < selFeatures.length; s++) {
        var sf = selFeatures[s];
        if (sf && sf.remapped === "ALL") {
            hasAllToken = true;
        } else if (sf) {
            explicitCount += 1;
        }
    }
    var nFeatures = 0;
    if (opts.filterFeatures || hasAllToken) {
        var numericCols = summary && typeof summary.numeric_cols !== "undefined" && summary.numeric_cols !== null && isFinite(Number(summary.numeric_cols))
            ? Math.max(0, Math.round(Number(summary.numeric_cols)))
            : countNumericProfileColumns(columns);
        nFeatures = Math.max(0, numericCols - exclFeatures.length);
    } else {
        nFeatures = explicitCount;
    }

    var outCol = Array.isArray(opts.selectedOutcome) && opts.selectedOutcome.length > 0 ? opts.selectedOutcome[0] : null;
    var outProf = findProfileColumn(columns, outCol);
    var nClasses = 2;
    var minClassCount = null;
    var imbalanceRatio = null;
    var nEvents = null;

    if (outProf || outCol) {
        var rawUniq = outProf && typeof outProf.unique_count !== "undefined" ? Number(outProf.unique_count) : Number(outCol.unique_count);
        if (isFinite(rawUniq) && rawUniq >= 2) {
            nClasses = Math.round(rawUniq);
        }
    }
    if (outProf && Array.isArray(outProf.top_levels) && outProf.top_levels.length > 0) {
        if (mode === "survival") {
            for (var e = 0; e < outProf.top_levels.length; e++) {
                var evLvl = outProf.top_levels[e];
                if (evLvl && String(evLvl.label).trim() === "1") {
                    var evCnt = Number(evLvl.count);
                    if (isFinite(evCnt) && evCnt >= 0) {
                        nEvents = Math.round(evCnt);
                    }
                    break;
                }
            }
        } else if (mode === "classification" && outProf.top_levels.length >= 2) {
            var minC = null;
            var maxC = null;
            for (var k = 0; k < outProf.top_levels.length; k++) {
                var lvl = outProf.top_levels[k];
                var cnt = lvl && typeof lvl.count !== "undefined" && lvl.count !== null ? Number(lvl.count) : NaN;
                if (isFinite(cnt) && cnt > 0) {
                    if (minC === null || cnt < minC) {
                        minC = cnt;
                    }
                    if (maxC === null || cnt > maxC) {
                        maxC = cnt;
                    }
                }
            }
            if (minC !== null && maxC !== null && minC > 0) {
                minClassCount = Math.round(minC);
                imbalanceRatio = maxC / minC;
            }
        }
    }

    var grpCol = Array.isArray(opts.groupColumn) && opts.groupColumn.length > 0 ? opts.groupColumn[0] : null;
    var grpProf = findProfileColumn(columns, grpCol);
    var nUniqueGroups = null;
    if (grpProf) {
        var rawGrp = typeof grpProf.non_na_unique !== "undefined" && grpProf.non_na_unique !== null ? grpProf.non_na_unique : grpProf.unique_count;
        if (rawGrp !== null && typeof rawGrp !== "undefined" && isFinite(Number(rawGrp))) {
            nUniqueGroups = Math.round(Number(rawGrp));
        }
    } else if (grpCol && typeof grpCol.unique_count !== "undefined" && isFinite(Number(grpCol.unique_count))) {
        nUniqueGroups = Math.round(Number(grpCol.unique_count));
    }

    return {
        outcomeMode: mode,
        nRows: nRows,
        nFeatures: nFeatures,
        nClasses: nClasses,
        minClassCount: minClassCount,
        imbalanceRatio: imbalanceRatio,
        missingPct: missingPct,
        nUniqueGroups: nUniqueGroups,
        nEvents: nEvents,
        partitionSplit: opts.selectedPartitionSplit,
        timeLimitMinutes: opts.modelProcessingTimeLimit,
        selectedPreProcess: Array.isArray(opts.selectedPreProcess) ? opts.selectedPreProcess : []
    };
}

function checkBoolFlag(val) {
    return val === true || val === 1 || val === "1";
}

function buildSearchText(item) {
    if (!item || typeof item !== "object") {
        return "";
    }
    var parts = [];
    if (item.internal_id) {
        parts.push(String(item.internal_id));
    }
    if (item.method) {
        parts.push(String(item.method));
    }
    if (item.label) {
        parts.push(String(item.label));
    }
    if (Array.isArray(item.tags) && item.tags.length > 0) {
        parts.push(item.tags.join(" "));
    }
    if (item.citations && typeof item.citations === "object") {
        var keys = Object.keys(item.citations);
        for (var i = 0; i < keys.length; i++) {
            parts.push(keys[i]);
            if (item.citations[keys[i]]) {
                parts.push(String(item.citations[keys[i]]));
            }
        }
    }
    return parts.join(" ").toLowerCase();
}

export default {
    name: "PackageSelection",
    mixins: [responsiveMixin],
    components: {
        draggable,
    },
    props: {
        preselectPackages: Array,
    },
    data() {
        return {
            /** Global Dragging Enabled/Disabled */
            editable: true,
            /** Dragging Start Marker True if is dragging */
            isDragging: false,
            delayedDragging: false,
            /** Lazy-mounted detail drawers keyed by package id */
            expandedIds: {},
            /** Available list paging limit */
            availableLimit: PAGE_STEP,
            /** Instant search input & debounced query */
            searchInput: "",
            debouncedQuery: "",
            /** Models for HTML filters */
            filter: {
                packagesFeatures: [],
                classification: false,
                regression: false,
                survival: false,
                hideUnavailable: false
            }
        };
    },
    computed: {
        /** Dragging options for both dragging instances (desktop handle avoids mobile touch-scroll hijack) */
        dragOptions() {
            return {
                animation: 150,
                group: "description",
                disabled: !this.editable,
                ghostClass: "ghost",
                handle: ".drag-handle",
            };
        },
        /** Array of all available analysis packages */
        avaliablePackages: {
            get() {
                return this.$store.getters.pandoraAvaliablePackages;
            },
            set(value) {
                this.$store.dispatch("setSimonAvaliablePackages", value);
            },
        },
        /** Selected array of analysis packages */
        selectedPackages: {
            get() {
                return this.$store.getters.pandoraSelectedPackages;
            },
            set(value) {
                this.$store.dispatch("setSimonSelectedPackages", value);
            },
        },
        /** Extraction HTML model */
        filterExtraction: {
            get() {
                return this.$store.getters.pandoraAnalysisFilterExtraction;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisFilterExtraction", value);
            },
        },
        /** Feature extraction from builded models */
        backwardSelection: {
            get() {
                return this.$store.getters.pandoraAnalysisBackwardSelection;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisBackwardSelection", value);
            },
        },
        /** Time limit in minutes before we terminate model building */
        modelProcessingTimeLimit: {
            get() {
                return this.$store.getters.pandoraAnalysisModelProcessingTimeLimit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisModelProcessingTimeLimit", value);
            },
        },
        enabledPackagesAvaliable() {
            var count = 0;
            var list = this.avaliablePackages || [];
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].disabled === false) {
                    count += 1;
                }
            }
            return count;
        },
        enabledPackagesSelected() {
            var count = 0;
            var list = this.selectedPackages || [];
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].disabled === false) {
                    count += 1;
                }
            }
            return count;
        },
        enabledPackagesTotal() {
            return this.enabledPackagesAvaliable + this.enabledPackagesSelected;
        },
        enabledAvailableCount() {
            return this.enabledPackagesAvaliable;
        },
        showOutcomeHint() {
            return this.allPackagesTotal > 0 && this.enabledAvailableCount === 0 && this.selectedPackages.length === 0;
        },
        allEnabledSelected() {
            return this.enabledPackagesTotal > 0 && this.enabledPackagesAvaliable === 0;
        },
        allPackagesTotal() {
            return this.avaliablePackages.length + this.selectedPackages.length;
        },
        packagesFeatures() {
            var result = [];
            var seen = Object.create(null);
            var list = this.avaliablePackages || [];
            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                if (!item || !Array.isArray(item.tags)) {
                    continue;
                }
                for (var j = 0; j < item.tags.length; j++) {
                    var tag = item.tags[j];
                    if (!tag || seen[tag]) {
                        continue;
                    }
                    seen[tag] = true;
                    result.push(tag);
                }
            }
            return result.sort();
        },
        outcomeMode() {
            var mode = this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisOutcomeMode : "classification";
            if (mode === "regression" || mode === "survival") {
                return mode;
            }
            return "classification";
        },
        datasetProfile: function() {
            return this.$store && this.$store.getters ? this.$store.getters.pandoraAnalysisDatasetProfile : null;
        },
        selectedOutcome: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisSelectedOutcome) || [];
        },
        selectedFeatures: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisSelectedFeatures) || [];
        },
        excludeFeatures: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisExcludeFeatures) || [];
        },
        filterFeatures: function() {
            return Boolean(this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisFilterFeatures);
        },
        groupColumn: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisGroupColumn) || [];
        },
        selectedPartitionSplit: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisSelectedPartitionSplit) || 75;
        },
        selectedPreProcess: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisSelectedPreProcess) || [];
        },
        imbalanceSampling: function() {
            return (this.$store && this.$store.getters && this.$store.getters.pandoraAnalysisImbalanceSampling) || "none";
        },
        regimeAdvice: function() {
            var allPkgs = (this.avaliablePackages || []).concat(this.selectedPackages || []);
            var input = buildRegimeInputFromState({
                datasetProfile: this.datasetProfile,
                outcomeMode: this.outcomeMode,
                selectedOutcome: this.selectedOutcome,
                selectedFeatures: this.selectedFeatures,
                excludeFeatures: this.excludeFeatures,
                filterFeatures: this.filterFeatures,
                groupColumn: this.groupColumn,
                selectedPartitionSplit: this.selectedPartitionSplit,
                selectedPreProcess: this.selectedPreProcess,
                modelProcessingTimeLimit: this.modelProcessingTimeLimit
            });
            return computeRegimeAdvice(input, allPkgs);
        },
        regimePresets: function() {
            return this.regimeAdvice && Array.isArray(this.regimeAdvice.presets) ? this.regimeAdvice.presets : [];
        },
        recommendedPreset: function() {
            var list = this.regimePresets;
            for (var i = 0; i < list.length; i++) {
                if (list[i] && list[i].recommended) {
                    return list[i];
                }
            }
            return null;
        },
        detectedRegimeTitle: function() {
            var key = this.regimeAdvice && this.regimeAdvice.detectedRegime ? this.regimeAdvice.detectedRegime : "clinical_tabular";
            if (!this.regimeAdvice || !this.regimeAdvice.hasProfile) {
                return this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.awaiting_selection");
            }
            return REGIME_META[key] ? this.$t(REGIME_META[key].titleKey) : key;
        },
        detectedRegimeIcon: function() {
            var key = this.regimeAdvice && this.regimeAdvice.detectedRegime ? this.regimeAdvice.detectedRegime : "clinical_tabular";
            return REGIME_META[key] ? REGIME_META[key].icon : "el-icon-s-data";
        },
        formattedPOverN: function() {
            var val = this.regimeAdvice && this.regimeAdvice.cohortStats ? Number(this.regimeAdvice.cohortStats.pOverN) : 0;
            if (!isFinite(val)) {
                return "0";
            }
            return val >= 10 ? val.toFixed(1) : val.toFixed(2);
        },
        showSuggestedSamplingChip: function() {
            return Boolean(
                this.regimeAdvice &&
                this.regimeAdvice.hasProfile &&
                this.regimeAdvice.suggestedImbalanceSampling &&
                this.imbalanceSampling === "none"
            );
        },
        showSuggestedImputeChip: function() {
            return Boolean(
                this.regimeAdvice &&
                this.regimeAdvice.hasProfile &&
                Array.isArray(this.regimeAdvice.suggestedPreProcess) &&
                this.regimeAdvice.suggestedPreProcess.indexOf("medianImpute") !== -1
            );
        },
        quickPresets() {
            return this.regimePresets;
        },
        hasActiveFilter() {
            return Boolean(
                (this.debouncedQuery && this.debouncedQuery.trim().length > 0) ||
                this.filter.packagesFeatures.length > 0 ||
                this.filter.classification ||
                this.filter.regression ||
                this.filter.survival ||
                this.filter.hideUnavailable
            );
        },
        filteredAvailablePackages() {
            var list = this.avaliablePackages || [];
            var query = (this.debouncedQuery || "").trim().toLowerCase();
            var tokens = query ? query.split(/\s+/) : [];
            var selectedTags = this.filter.packagesFeatures || [];
            var filterClass = this.filter.classification;
            var filterReg = this.filter.regression;
            var filterSurv = this.filter.survival;
            var hideUnavail = this.filter.hideUnavailable;

            if (tokens.length === 0 && selectedTags.length === 0 && !filterClass && !filterReg && !filterSurv && !hideUnavail) {
                return list;
            }

            var self = this;
            var out = [];
            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                if (!item) {
                    continue;
                }
                if (hideUnavail && item.disabled === true) {
                    continue;
                }
                if (filterClass || filterReg || filterSurv) {
                    var matchesType =
                        (filterClass && checkBoolFlag(item.classification)) ||
                        (filterReg && checkBoolFlag(item.regression)) ||
                        (filterSurv && checkBoolFlag(item.survival));
                    if (!matchesType) {
                        continue;
                    }
                }
                if (selectedTags.length > 0) {
                    if (!Array.isArray(item.tags)) {
                        continue;
                    }
                    var allTagsMatch = true;
                    for (var t = 0; t < selectedTags.length; t++) {
                        if (item.tags.indexOf(selectedTags[t]) === -1) {
                            allTagsMatch = false;
                            break;
                        }
                    }
                    if (!allTagsMatch) {
                        continue;
                    }
                }
                if (tokens.length > 0) {
                    var hay = self.getSearchIndex(item);
                    var allTokensMatch = true;
                    for (var q = 0; q < tokens.length; q++) {
                        if (hay.indexOf(tokens[q]) === -1) {
                            allTokensMatch = false;
                            break;
                        }
                    }
                    if (!allTokensMatch) {
                        continue;
                    }
                }
                out.push(item);
            }
            return out;
        },
        filteredEnabledAvailable() {
            return this.filteredAvailablePackages.filter(function (item) {
                return item && item.disabled === false;
            });
        },
        visibleAvailablePackages() {
            var list = this.filteredAvailablePackages;
            if (list.length <= this.availableLimit) {
                return list;
            }
            return list.slice(0, this.availableLimit);
        },
        remainingAvailableCount() {
            return Math.max(0, this.filteredAvailablePackages.length - this.visibleAvailablePackages.length);
        },
    },
    created() {
        // Non-reactive cache so frozen package objects are never mutated
        this._searchIndexMap = Object.create(null);
        this._debouncedUpdateSearch = debounce((val) => {
            this.debouncedQuery = typeof val === "string" ? val : "";
            this.availableLimit = PAGE_STEP;
        }, 100);
        this.indexPackageList(this.avaliablePackages);
        this.indexPackageList(this.selectedPackages);
    },
    beforeDestroy() {
        if (this._debouncedUpdateSearch && typeof this._debouncedUpdateSearch.clear === "function") {
            this._debouncedUpdateSearch.clear();
        }
        this._searchIndexMap = null;
    },
    methods: {
        isClassificationPkg(item) {
            return Boolean(item && checkBoolFlag(item.classification));
        },
        isRegressionPkg(item) {
            return Boolean(item && checkBoolFlag(item.regression));
        },
        isSurvivalPkg(item) {
            return Boolean(item && checkBoolFlag(item.survival));
        },
        getPackageTypeLabels(item) {
            var labels = [];
            if (this.isClassificationPkg(item)) {
                labels.push(this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.classification"));
            }
            if (this.isRegressionPkg(item)) {
                labels.push(this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.regression"));
            }
            if (this.isSurvivalPkg(item)) {
                labels.push(this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.survival"));
            }
            return labels;
        },
        formatSamplingLabel: function(token) {
            if (token === "smote") {
                return this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.sampling.smote");
            }
            if (token === "up") {
                return this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.sampling.up");
            }
            return this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.regime.sampling.down");
        },
        hasCitations(item) {
            return Boolean(item && item.citations && typeof item.citations === "object" && Object.keys(item.citations).length > 0);
        },
        nonEmptyTags(item) {
            if (!item || !Array.isArray(item.tags)) {
                return [];
            }
            return item.tags.filter(function (tag) {
                return Boolean(tag);
            });
        },
        indexPackageList(list) {
            if (!Array.isArray(list) || !this._searchIndexMap) {
                return;
            }
            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                if (item && typeof item.id !== "undefined" && typeof this._searchIndexMap[item.id] === "undefined") {
                    this._searchIndexMap[item.id] = buildSearchText(item);
                }
            }
        },
        getSearchIndex(item) {
            if (!item || typeof item.id === "undefined") {
                return buildSearchText(item);
            }
            if (!this._searchIndexMap) {
                this._searchIndexMap = Object.create(null);
            }
            if (typeof this._searchIndexMap[item.id] === "undefined") {
                this._searchIndexMap[item.id] = buildSearchText(item);
            }
            return this._searchIndexMap[item.id];
        },
        toggleExpand(id) {
            if (this.expandedIds[id]) {
                this.$delete(this.expandedIds, id);
            } else {
                this.$set(this.expandedIds, id, true);
            }
        },
        onSearchInput(val) {
            this._debouncedUpdateSearch(val);
        },
        onSearchClear() {
            if (this._debouncedUpdateSearch && typeof this._debouncedUpdateSearch.clear === "function") {
                this._debouncedUpdateSearch.clear();
            }
            this.searchInput = "";
            this.debouncedQuery = "";
            this.availableLimit = PAGE_STEP;
        },
        toggleTypeFilter(key) {
            this.filter[key] = !this.filter[key];
            this.availableLimit = PAGE_STEP;
        },
        toggleHideUnavailable() {
            this.filter.hideUnavailable = !this.filter.hideUnavailable;
            this.availableLimit = PAGE_STEP;
        },
        resetFilters() {
            this.onSearchClear();
            this.filter.packagesFeatures = [];
            this.filter.classification = false;
            this.filter.regression = false;
            this.filter.survival = false;
            this.filter.hideUnavailable = false;
            this.availableLimit = PAGE_STEP;
        },
        showMoreAvailable() {
            this.availableLimit += PAGE_STEP;
        },
        showAllAvailable() {
            this.availableLimit = this.filteredAvailablePackages.length;
        },
        handleToggleAllPackages(newVal) {
            var allPackages = this.avaliablePackages.concat(this.selectedPackages);
            var allPackagesUnique = removeDuplicateObjectsByKey(allPackages, "internal_id");

            if (newVal === true) {
                this.selectedPackages = orderBy(allPackagesUnique.slice(), "internal_id").filter(function (item) {
                    return !item.disabled;
                });
                this.avaliablePackages = allPackagesUnique.filter(function (item) {
                    return item.disabled;
                });
            } else {
                this.avaliablePackages = orderBy(allPackagesUnique.slice(), "internal_id");
                this.selectedPackages = [];
            }
        },
        clearSelectedPackages() {
            if (this.selectedPackages.length === 0) {
                return;
            }
            var allPackages = this.avaliablePackages.concat(this.selectedPackages);
            var unique = removeDuplicateObjectsByKey(allPackages, "id");
            this.avaliablePackages = orderBy(unique.slice(), "internal_id");
            this.selectedPackages = [];
            this.$message({
                message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.cleared_selected"),
                type: "info",
            });
        },
        addAllFiltered() {
            var toAdd = this.filteredEnabledAvailable;
            if (toAdd.length === 0) {
                return;
            }
            var addIds = Object.create(null);
            for (var i = 0; i < toAdd.length; i++) {
                addIds[String(toAdd[i].id)] = true;
            }
            var nextAvailable = this.avaliablePackages.filter(function (item) {
                return !item || !addIds[String(item.id)];
            });
            var nextSelected = removeDuplicateObjectsByKey(toAdd.concat(this.selectedPackages), "id");
            this.avaliablePackages = nextAvailable;
            this.selectedPackages = nextSelected;
            this.$message({
                message: this.$tc("views.apps.supervised_learning.analysis.components.PackageSelection.messages.added_filtered", toAdd.length, { count: toAdd.length }),
                type: "success",
            });
        },
        getPackageWarnings: function(item) {
            if (!item || !item.internal_id || !this.regimeAdvice || !this.regimeAdvice.packageWarnings) {
                return [];
            }
            var list = this.regimeAdvice.packageWarnings[item.internal_id];
            return Array.isArray(list) ? list : [];
        },
        applyRegimePreset: function(preset) {
            if (!preset || !Array.isArray(preset.packageIds)) {
                return;
            }
            var targetIdMap = Object.create(null);
            for (var i = 0; i < preset.packageIds.length; i++) {
                targetIdMap[String(preset.packageIds[i])] = true;
            }
            var selList = this.selectedPackages || [];
            var availList = this.avaliablePackages || [];
            var alreadySelectedCount = 0;
            for (var s = 0; s < selList.length; s++) {
                if (selList[s] && targetIdMap[String(selList[s].id)]) {
                    alreadySelectedCount += 1;
                }
            }
            var matches = [];
            for (var a = 0; a < availList.length; a++) {
                var pkg = availList[a];
                if (pkg && !pkg.disabled && targetIdMap[String(pkg.id)]) {
                    matches.push(pkg);
                }
            }
            if (matches.length === 0) {
                if (alreadySelectedCount > 0) {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.preset_already_selected", { label: preset.label }),
                        type: "info"
                    });
                } else if (this.showOutcomeHint || preset.packageIds.length === 0) {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.preset_select_outcome_first", { label: preset.label }),
                        type: "warning"
                    });
                } else {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.preset_no_matches", { label: preset.label }),
                        type: "warning"
                    });
                }
                return;
            }
            var matchIdMap = Object.create(null);
            for (var m = 0; m < matches.length; m++) {
                matchIdMap[String(matches[m].id)] = true;
            }
            this.avaliablePackages = availList.filter(function(item) {
                return !item || !matchIdMap[String(item.id)];
            });
            this.selectedPackages = removeDuplicateObjectsByKey(matches.concat(selList), "id");
            this.$message({
                message: this.$tc("views.apps.supervised_learning.analysis.components.PackageSelection.messages.added_from_regime_preset", matches.length, { count: matches.length, label: preset.label }),
                type: "success"
            });
        },
        applySuggestedImbalanceSampling: function() {
            var next = this.regimeAdvice && this.regimeAdvice.suggestedImbalanceSampling;
            if (!next) {
                return;
            }
            this.$store.dispatch("setSimonAnalysisImbalanceSampling", next);
            this.$message.success(
                this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.enabled_sampling", {
                    method: this.formatSamplingLabel(next)
                })
            );
        },
        applySuggestedMedianImpute: function() {
            var current = Array.isArray(this.selectedPreProcess) ? this.selectedPreProcess.slice() : [];
            var next = current.filter(function(token) {
                return token !== "bagImpute" && token !== "knnImpute";
            });
            if (next.indexOf("medianImpute") === -1) {
                next.push("medianImpute");
            }
            this.$store.dispatch("setSimonAnalysisSelectedPreProcess", next);
            this.$message.success(this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.added_median_impute"));
        },
        applyPreset(preset) {
            if (preset && Array.isArray(preset.packageIds)) {
                this.applyRegimePreset(preset);
                return;
            }
            if (!preset || !Array.isArray(preset.ids)) {
                return;
            }
            var targetLower = Object.create(null);
            for (var i = 0; i < preset.ids.length; i++) {
                targetLower[String(preset.ids[i]).toLowerCase()] = true;
            }
            var matches = [];
            var disabledMatchCount = 0;
            var alreadySelectedCount = 0;

            var selList = this.selectedPackages || [];
            for (var s = 0; s < selList.length; s++) {
                var selPkg = selList[s];
                if (this.matchesPresetKey(selPkg, targetLower) || (preset.matchAllSurvival && this.isSurvivalPkg(selPkg))) {
                    alreadySelectedCount += 1;
                }
            }

            var availList = this.avaliablePackages || [];
            for (var a = 0; a < availList.length; a++) {
                var pkg = availList[a];
                if (!this.matchesPresetKey(pkg, targetLower) && !(preset.matchAllSurvival && this.isSurvivalPkg(pkg))) {
                    continue;
                }
                if (pkg.disabled) {
                    disabledMatchCount += 1;
                } else {
                    matches.push(pkg);
                }
            }

            if (matches.length === 0) {
                if (alreadySelectedCount > 0) {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.preset_already_selected", { label: preset.label }),
                        type: "info",
                    });
                } else if (disabledMatchCount > 0) {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.preset_select_outcome_first", { label: preset.label }),
                        type: "warning",
                    });
                } else {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.preset_no_matches", { label: preset.label }),
                        type: "warning",
                    });
                }
                return;
            }

            var matchIdMap = Object.create(null);
            for (var m = 0; m < matches.length; m++) {
                matchIdMap[String(matches[m].id)] = true;
            }
            this.avaliablePackages = availList.filter(function (item) {
                return !item || !matchIdMap[String(item.id)];
            });
            this.selectedPackages = removeDuplicateObjectsByKey(matches.concat(selList), "id");
            this.$message({
                message: this.$tc("views.apps.supervised_learning.analysis.components.PackageSelection.messages.added_from_preset", matches.length, { count: matches.length, label: preset.label }),
                type: "success",
            });
        },
        matchesPresetKey(pkg, targetLowerMap) {
            if (!pkg || typeof pkg !== "object") {
                return false;
            }
            var idStr = pkg.internal_id ? String(pkg.internal_id).toLowerCase() : "";
            var methodStr = pkg.method ? String(pkg.method).toLowerCase() : "";
            var nameStr = pkg.label ? String(pkg.label).toLowerCase() : "";
            return Boolean(
                (idStr && targetLowerMap[idStr]) ||
                (methodStr && targetLowerMap[methodStr]) ||
                (nameStr && targetLowerMap[nameStr])
            );
        },
        // Select a package on user click (immutable dispatch so selectedPackageIds persists)
        selectPackage(item, selectedNotify, insertIndex) {
            var shouldNotify = typeof selectedNotify === "undefined" ? true : selectedNotify;
            if (item !== null && typeof item === "object") {
                if (item.disabled === true) {
                    return;
                }

                var nextAvailable = this.avaliablePackages.filter(function (pkg) {
                    return pkg && pkg.id !== item.id;
                });
                var nextSelected = this.selectedPackages.slice();
                if (findObjectIndexByKey(nextSelected, "id", item.id) === -1) {
                    if (typeof insertIndex === "number" && insertIndex >= 0 && insertIndex <= nextSelected.length) {
                        nextSelected.splice(insertIndex, 0, item);
                    } else {
                        nextSelected.unshift(item);
                    }
                }

                this.avaliablePackages = nextAvailable;
                this.selectedPackages = nextSelected;

                if (shouldNotify === true) {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.model_selected", { label: item.label }),
                        type: "success",
                    });
                }
            }
        },
        // deSelect a package on user click (immutable dispatch)
        deSelectPackage(item, selectedNotify, insertIndex) {
            var shouldNotify = typeof selectedNotify === "undefined" ? true : selectedNotify;
            if (item !== null && typeof item === "object") {
                var nextSelected = this.selectedPackages.filter(function (pkg) {
                    return pkg && pkg.id !== item.id;
                });
                var nextAvailable = this.avaliablePackages.slice();
                if (findObjectIndexByKey(nextAvailable, "id", item.id) === -1) {
                    if (typeof insertIndex === "number" && insertIndex >= 0 && insertIndex <= nextAvailable.length && !this.hasActiveFilter) {
                        nextAvailable.splice(insertIndex, 0, item);
                    } else {
                        nextAvailable.unshift(item);
                    }
                }

                this.selectedPackages = nextSelected;
                this.avaliablePackages = nextAvailable;

                if (shouldNotify === true) {
                    this.$message({
                        message: this.$t("views.apps.supervised_learning.analysis.components.PackageSelection.messages.model_deselected", { label: item.label }),
                        type: "warning",
                    });
                }
            }
        },
        onAvailableDragChange(evt) {
            if (!evt) {
                return;
            }
            if (evt.added && evt.added.element) {
                this.deSelectPackage(evt.added.element, false, evt.added.newIndex);
            } else if (evt.moved && !this.hasActiveFilter) {
                var next = this.avaliablePackages.slice();
                var moved = next.splice(evt.moved.oldIndex, 1)[0];
                if (moved) {
                    next.splice(evt.moved.newIndex, 0, moved);
                    this.avaliablePackages = next;
                }
            }
        },
        onSelectedDragChange(evt) {
            if (!evt) {
                return;
            }
            if (evt.added && evt.added.element) {
                this.selectPackage(evt.added.element, false, evt.added.newIndex);
            } else if (evt.moved) {
                var next = this.selectedPackages.slice();
                var moved = next.splice(evt.moved.oldIndex, 1)[0];
                if (moved) {
                    next.splice(evt.moved.newIndex, 0, moved);
                    this.selectedPackages = next;
                }
            }
        },
        onMove({ relatedContext, draggedContext }) {
            const relatedElement = relatedContext.element;
            const draggedElement = draggedContext.element;

            /** Limit number of Analysis on DEMO server to 5
            if (
                this.is_demo === true &&
                this.selectedPackages.length === 5 &&
                relatedContext.component.$children.length === 5
            ) {
                return false;
            }
             */

            return (!relatedElement || !relatedElement.disabled) && Boolean(draggedElement && !draggedElement.disabled);
        },
    },
    watch: {
        avaliablePackages(newList) {
            this.indexPackageList(newList);
        },
        selectedPackages(newList) {
            this.indexPackageList(newList);
        },
        "filter.packagesFeatures": function () {
            this.availableLimit = PAGE_STEP;
        },
        isDragging(newValue) {
            if (newValue) {
                this.delayedDragging = true;
                return;
            }
            this.$nextTick(() => {
                this.delayedDragging = false;
            });
        },
        preselectPackages(preselectedPackages) {
            if (Array.isArray(preselectedPackages) && preselectedPackages.length > 0) {
                var valid = preselectedPackages.filter(function (p) {
                    return p && !p.disabled;
                });
                if (valid.length === 0) {
                    return;
                }
                var addMap = Object.create(null);
                for (var i = 0; i < valid.length; i++) {
                    addMap[String(valid[i].id)] = true;
                }
                this.avaliablePackages = this.avaliablePackages.filter(function (pkg) {
                    return !pkg || !addMap[String(pkg.id)];
                });
                this.selectedPackages = removeDuplicateObjectsByKey(valid.concat(this.selectedPackages), "id");
            } else {
                this.clearSelectedPackages();
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.pandora-package-selection {
    .outcome-hint-banner {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 12px 0 2px;
        padding: 10px 14px;
        border-radius: 10px;
        border: 1px solid #bfdbfe;
        background-color: #eff6ff;
        color: #1e40af;
        font-size: 13px;
        line-height: 1.4;

        .outcome-hint-icon {
            flex-shrink: 0;
            font-size: 16px;
            color: #2563eb;
        }

        .outcome-hint-text {
            min-width: 0;
            word-break: break-word;
        }
    }

    .regime-advisor-banner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px 16px;
        margin: 12px 0 4px;
        padding: 11px 14px;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
        color: #1e293b;

        &.is-detected {
            border-color: #a5b4fc;
            background: linear-gradient(135deg, #eef2ff 0%, #f0fdfa 100%);
        }

        .regime-banner-main {
            flex: 1 1 320px;
            min-width: 0;
        }

        .regime-banner-heading {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 6px 8px;
        }

        .regime-eyebrow {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 2px 8px;
            border-radius: 999px;
            background-color: #4f46e5;
            color: #ffffff;
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.01em;
        }

        .regime-title {
            font-size: 13.5px;
            font-weight: 600;
            color: #0f172a;
        }

        .regime-metric-badges {
            display: inline-flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 5px;
        }

        .regime-metric-badge {
            display: inline-flex;
            align-items: center;
            padding: 1px 7px;
            border-radius: 999px;
            background-color: rgba(255, 255, 255, 0.85);
            border: 1px solid #c7d2fe;
            color: #3730a3;
            font-size: 11px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
        }

        .regime-rationale {
            margin: 5px 0 0;
            font-size: 12.2px;
            line-height: 1.42;
            color: #334155;
        }

        .regime-banner-actions {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 6px 8px;
        }

        .regime-suggest-chip {
            appearance: none;
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 4px 10px;
            border-radius: 999px;
            border: 1px solid #fcd34d;
            background-color: #fffbeb;
            color: #92400e;
            font-size: 11.5px;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 0.15s ease, border-color 0.15s ease;

            &:hover {
                background-color: #fef3c7;
                border-color: #f59e0b;
            }
        }
    }

    .pkg-toolbar-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 16px;
        padding: 10px 0 12px;
    }

    .pkg-chip-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;

        .chip-group-label {
            font-size: 12px;
            font-weight: 600;
            color: #606266;
            margin-right: 2px;
        }
    }

    .pkg-chip {
        appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 12px;
        font-size: 12px;
        line-height: 1.3;
        border-radius: 999px;
        border: 1px solid #d5dbe6;
        background-color: #ffffff;
        color: #475569;
        cursor: pointer;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

        &:hover {
            border-color: #3b82f6;
            color: #2563eb;
            background-color: #eff6ff;
        }

        &.is-active {
            border-color: #2563eb;
            background-color: #2563eb;
            color: #ffffff;
        }

        &.is-preset {
            border-radius: 999px;
            border-color: #cbd5e1;
            background-color: #f8fafc;
            color: #1e293b;
            font-weight: 500;

            &:hover {
                border-color: #0d9488;
                background-color: #f0fdfa;
                color: #0f766e;
            }

            &.is-recommended {
                border-color: #4f46e5;
                background-color: #eef2ff;
                color: #312e81;
                font-weight: 600;

                &:hover {
                    border-color: #4338ca;
                    background-color: #e0e7ff;
                    color: #1e1b4b;
                }
            }

            .preset-count {
                font-size: 11px;
                color: #64748b;
                font-variant-numeric: tabular-nums;
            }

            .preset-rec-badge {
                padding: 0 6px;
                border-radius: 999px;
                background-color: #4f46e5;
                color: #ffffff;
                font-size: 10px;
                font-weight: 600;
                line-height: 1.5;
            }

            &.is-muted {
                opacity: 0.65;
            }
        }
    }

    .package-columns-row {
        .package-column {
            margin-bottom: 16px;
        }
    }

    .card-header-flex {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;

        .header-title-wrap {
            display: inline-flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 6px;
        }

        .select-all-wrap {
            display: inline-flex;
            align-items: center;
            gap: 6px;

            .select-all-label {
                font-size: 12px;
                color: #606266;
            }
        }

        .selected-header-controls {
            display: inline-flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 8px 12px;
        }

        .timeout-control {
            display: inline-flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 6px;
            font-size: 12.5px;
        }
    }

    /deep/ .el-card__header {
        .track-count {
            color: #97a8be;
            font-size: 13px;
            margin-left: 4px;
        }
    }

    .search-filter-row {
        .search-filter-col {
            margin-bottom: 8px;
        }
        .flud-selects {
            width: 100%;
            overflow: hidden;
        }
    }

    .filtered-actions-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        min-height: 26px;
        margin-bottom: 6px;

        .filtered-summary {
            font-size: 11.5px;
            color: #6b7280;
        }

        .filtered-bar-btns {
            display: inline-flex;
            align-items: center;
            gap: 6px;
        }
    }

    .selected-switches-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 16px;
        min-height: 36px;

        .switch-item {
            display: inline-flex;
            align-items: center;
            gap: 8px;
        }
    }

    .draggable-containers {
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        max-height: 490px;
        margin-top: 8px;
        width: 100%;
        border: 1px solid #e6e8f0;
        border-radius: 6px;
        background-color: #fafbfe;
        padding: 6px;
        box-sizing: border-box;

        .draggable-items {
            min-height: 12px;
            box-sizing: border-box;
        }
    }

    .pkg-row {
        background-color: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        margin-bottom: 5px;
        transition: border-color 0.15s ease, background-color 0.15s ease;

        &:last-child {
            margin-bottom: 0;
        }

        &:hover:not(.is-disabled) {
            border-color: #93c5fd;
            background-color: #f8fbff;
        }

        &.is-disabled {
            opacity: 0.52;
            background-color: #f8fafc;
        }

        &.ghost {
            opacity: 0.4;
            border: 1px dashed #2563eb;
            background-color: #eff6ff;
        }
    }

    .pkg-row-header {
        display: flex;
        align-items: center;
        gap: 7px;
        min-height: 38px;
        padding: 5px 10px;
        cursor: pointer;
        user-select: none;
        box-sizing: border-box;
    }

    .drag-handle {
        flex-shrink: 0;
        width: 14px;
        text-align: center;
        color: #9ca3af;
        font-size: 13px;
        line-height: 1;
        cursor: grab;
        letter-spacing: -1px;

        &:active {
            cursor: grabbing;
        }

        &.is-hidden {
            visibility: hidden;
            cursor: default;
        }
    }

    .item-icon {
        flex-shrink: 0;
        font-size: 11px;
        color: #6b7280;
    }

    .pkg-title-block {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 3px 6px;
    }

    .item-title {
        flex: 0 1 auto;
        min-width: 0;
        max-width: 100%;
        font-size: 12.5px;
        font-weight: 500;
        color: #1f2937;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pkg-warning-pills {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
        max-width: 100%;
    }

    .pkg-warn-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 1px 6px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 600;
        line-height: 1.35;
        white-space: nowrap;
        cursor: help;

        &.is-warning {
            background-color: #fef3c7;
            border: 1px solid #fcd34d;
            color: #92400e;
        }

        &.is-danger {
            background-color: #ffe4e6;
            border: 1px solid #fda4af;
            color: #9f1239;
        }
    }

    .item-library {
        flex-shrink: 0;
        font-size: 11.5px;
        font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
        color: $ui-background;
        background-color: #f1f5f9;
        padding: 1px 6px;
        border-radius: 3px;
        max-width: 110px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pkg-chevron {
        flex-shrink: 0;
        font-size: 11px;
        color: #9ca3af;
    }

    .pkg-action-btn {
        appearance: none;
        flex-shrink: 0;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 1px solid transparent;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        font-size: 12px;
        cursor: pointer;
        background-color: transparent;
        transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;

        &.is-add {
            color: #16a34a;
            border-color: #bbf7d0;
            background-color: #f0fdf4;

            &:hover:not(:disabled) {
                background-color: #16a34a;
                border-color: #16a34a;
                color: #ffffff;
            }
        }

        &.is-remove {
            color: #dc2626;
            border-color: #fecaca;
            background-color: #fef2f2;

            &:hover {
                background-color: #dc2626;
                border-color: #dc2626;
                color: #ffffff;
            }
        }

        &:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }
    }

    .pkg-row-details {
        padding: 8px 12px 10px 28px;
        border-top: 1px solid #f1f5f9;
        background-color: #fbfcfe;
        font-size: 12px;

        .pkg-meta-line {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 6px;
            margin-bottom: 6px;

            .meta-label {
                font-weight: 600;
                color: #374151;
            }

            .meta-desc {
                font-style: italic;
                color: #4b5563;
            }

            .pkg-info-icon {
                margin-left: auto;
                color: #6b7280;
                font-size: 14px;
                cursor: help;
            }
        }

        .tag-container {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
        }
    }

    .pkg-empty-state {
        text-align: center;
        padding: 20px 12px;
        color: #8c95a6;
        font-size: 12px;
        font-style: italic;
    }

    .pkg-pagination-footer {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 10px 0 4px;
    }
}

.pkg-citation-tooltip {
    max-width: 340px;

    .citation-entry {
        margin-bottom: 6px;
        line-height: 1.4;

        &:last-child {
            margin-bottom: 0;
        }
    }
}

@media only screen and (max-width: 767px) {
    .pandora-package-selection {
        .draggable-containers {
            max-height: 360px;
        }

        .drag-handle {
            display: none;
        }

        .pkg-action-btn {
            width: 28px;
            height: 28px;
        }

        .pkg-row-details {
            padding-left: 12px;
        }
    }
}
</style>
<style rel="stylesheet/scss" lang="scss">
.regime-preset-tooltip {
    max-width: 300px;
    line-height: 1.4;

    .preset-tt-sub {
        margin-bottom: 4px;
    }

    .preset-tt-models {
        font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
        font-size: 11px;
        opacity: 0.9;
        word-break: break-word;
    }
}
</style>
