<template>
    <el-dialog
        :visible.sync="dialogVisible"
        :width="dialogWidth"
        :top="isMobile ? '1.5vh' : '3vh'"
        custom-class="pandora-data-doctor-dialog"
        append-to-body
        :close-on-click-modal="false"
        :before-close="handleBeforeClose"
        @closed="handleDialogClosed"
    >
        <!-- Custom Title Header -->
        <div slot="title" class="doctor-header">
            <div class="doctor-header-main">
                <span class="doctor-header-badge" aria-hidden="true">
                    <i class="el-icon-magic-stick"></i>
                </span>
                <div class="doctor-header-text">
                    <div class="doctor-title-row">
                        <h3 class="doctor-title">{{ $t("components.DataIntakeDoctorDialog.header.title") }}</h3>
                        <span v-if="mode === 'upload' && queueTotal > 1" class="doctor-queue-pill tabular-num">
                            {{ $t("components.DataIntakeDoctorDialog.header.queue_progress", { index: queueIndex, total: queueTotal }) }}
                        </span>
                        <span v-else-if="mode === 'existing'" class="doctor-mode-pill">
                            {{ $t("components.DataIntakeDoctorDialog.header.workspace_copy") }}
                        </span>
                    </div>
                    <div class="doctor-subtitle-row">
                        <span class="doctor-filename" :title="displayFileName">{{ displayFileName || $t("components.DataIntakeDoctorDialog.header.default_filename") }}</span>
                        <div v-if="formatChips.length > 0" class="doctor-format-chips">
                            <span
                                v-for="(chip, cIdx) in formatChips"
                                :key="'fmt_' + cIdx"
                                class="doctor-fmt-chip"
                                :class="chip.tone ? 'is-' + chip.tone : ''"
                            >{{ chip.label }}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Body -->
        <div class="doctor-body">
            <!-- Loading State -->
            <div v-if="loading" class="doctor-state-card" role="status" aria-live="polite">
                <i class="el-icon-loading doctor-state-spinner" aria-hidden="true"></i>
                <div class="doctor-state-title">{{ $t("components.DataIntakeDoctorDialog.states.loading_title") }}</div>
                <div class="doctor-state-desc">
                    {{ $t("components.DataIntakeDoctorDialog.states.loading_desc") }}
                </div>
            </div>

            <!-- Error State -->
            <div v-else-if="loadError" class="doctor-state-card is-error" role="alert">
                <i class="el-icon-warning-outline doctor-state-icon" aria-hidden="true"></i>
                <div class="doctor-state-title">{{ $t("components.DataIntakeDoctorDialog.states.error_title") }}</div>
                <div class="doctor-state-desc">{{ loadError }}</div>
                <div v-if="mode === 'existing'" class="doctor-state-actions">
                    <el-button size="mini" type="primary" plain round icon="el-icon-refresh" @click="triggerServerInspectNow">
                        {{ $t("components.DataIntakeDoctorDialog.states.retry_inspection") }}
                    </el-button>
                </div>
            </div>

            <!-- Active Diagnosis -->
            <div v-else-if="diagnosis" class="doctor-content">
                <!-- Inline save / export error banner -->
                <div v-if="actionError" class="doctor-banner is-error" role="alert">
                    <i class="el-icon-warning doctor-banner-icon" aria-hidden="true"></i>
                    <span class="doctor-banner-text">{{ actionError }}</span>
                    <button type="button" class="doctor-banner-close" :aria-label="$t('components.DataIntakeDoctorDialog.banners.dismiss_error_aria')" @click="actionError = ''">
                        <i class="el-icon-close"></i>
                    </button>
                </div>

                <!-- Sample-mode info bar for large local uploads (> 25 MB) -->
                <div v-if="isLargeUploadSample" class="doctor-banner is-info" role="status">
                    <i class="el-icon-info doctor-banner-icon" aria-hidden="true"></i>
                    <span class="doctor-banner-text">
                        {{ $t("components.DataIntakeDoctorDialog.banners.large_upload_sample") }}
                    </span>
                </div>

                <!-- Sample-mode notice for existing Workspace file -->
                <div v-else-if="mode === 'existing'" class="doctor-banner is-neutral">
                    <i class="el-icon-info doctor-banner-icon" aria-hidden="true"></i>
                    <span class="doctor-banner-text">
                        {{ $t("components.DataIntakeDoctorDialog.banners.existing_sample") }}
                    </span>
                </div>

                <!-- Readiness Hero Strip -->
                <section class="doctor-hero" :aria-label="$t('components.DataIntakeDoctorDialog.hero.aria_label')">
                    <div class="doctor-score-card" :class="'tone-' + scoreAfterTone">
                        <div class="doctor-score-ring" :class="'tone-' + scoreAfterTone">
                            <span class="score-num tabular-num">{{ diagnosisScoreAfter }}</span>
                            <span class="score-denom">/100</span>
                        </div>
                        <div class="doctor-score-meta">
                            <div class="score-label">{{ scoreAfterLabel }}</div>
                            <div class="score-progression tabular-num">
                                <span class="score-before-pill" :class="'tone-' + scoreBeforeTone">{{ diagnosisScoreBefore }}</span>
                                <span class="score-arrow" aria-hidden="true">&rarr;</span>
                                <span class="score-after-num">{{ diagnosisScoreAfter }}</span>
                                <span v-if="scoreDelta > 0" class="score-delta is-up">+{{ scoreDelta }}</span>
                                <span v-else-if="scoreDelta < 0" class="score-delta is-down">{{ scoreDelta }}</span>
                            </div>
                            <div class="score-caption">{{ $t("components.DataIntakeDoctorDialog.hero.score_caption") }}</div>
                        </div>
                    </div>

                    <div class="doctor-kpi-grid">
                        <div class="doctor-kpi-card">
                            <div class="kpi-label">{{ $t("components.DataIntakeDoctorDialog.hero.dimensions_label") }}</div>
                            <div class="kpi-value tabular-num">
                                {{ formatCount(rowsBefore) }} &times; {{ formatCount(colsBefore) }}
                            </div>
                            <div class="kpi-sub tabular-num" :class="{ 'is-changed': shapeChanged }">
                                <template v-if="shapeChanged">
                                    &rarr; {{ formatCount(rowsAfter) }} &times; {{ formatCount(colsAfter) }}
                                </template>
                                <template v-else>
                                    {{ isSampled ? $t("components.DataIntakeDoctorDialog.hero.sampled_rows") : $t("components.DataIntakeDoctorDialog.hero.rows_x_columns") }}
                                </template>
                            </div>
                        </div>

                        <div class="doctor-kpi-card">
                            <div class="kpi-label">{{ $t("components.DataIntakeDoctorDialog.hero.missing_tokens_label") }}</div>
                            <div class="kpi-value tabular-num" :class="{ 'is-amber': totalMissingTokens > 0 && convertingMissingTokens === 0 }">
                                {{ formatCount(totalMissingTokens) }}
                            </div>
                            <div class="kpi-sub tabular-num" :class="{ 'is-emerald': convertingMissingTokens > 0 }">
                                <template v-if="totalMissingTokens > 0">
                                    {{ $t("components.DataIntakeDoctorDialog.hero.converting_to_na", { count: formatCount(convertingMissingTokens) }) }}
                                </template>
                                <template v-else>
                                    {{ $t("components.DataIntakeDoctorDialog.hero.no_disguised_tokens") }}
                                </template>
                            </div>
                        </div>

                        <div class="doctor-kpi-card">
                            <div class="kpi-label">{{ $t("components.DataIntakeDoctorDialog.hero.numeric_rescues_label") }}</div>
                            <div class="kpi-value tabular-num" :class="{ 'is-emerald': rescuedNumericCount > 0 }">
                                {{ formatCount(rescuedNumericCount) }}
                            </div>
                            <div class="kpi-sub">
                                {{ rescuedNumericCount > 0 ? $t("components.DataIntakeDoctorDialog.hero.text_to_numeric_cols") : $t("components.DataIntakeDoctorDialog.hero.numeric_typing_intact") }}
                            </div>
                        </div>

                        <div class="doctor-kpi-card">
                            <div class="kpi-label">{{ $t("components.DataIntakeDoctorDialog.hero.issues_label") }}</div>
                            <div
                                class="kpi-value tabular-num"
                                :class="blockingIssues.length > 0 ? 'is-rose' : (activeFixCount > 0 ? 'is-blue' : 'is-emerald')"
                            >
                                {{ blockingIssues.length > 0 ? formatCount(blockingIssues.length) : formatCount(activeFixCount) }}
                            </div>
                            <div class="kpi-sub">
                                <template v-if="blockingIssues.length > 0">
                                    {{ $tc("components.DataIntakeDoctorDialog.hero.blocking_error_count", blockingIssues.length) }}
                                </template>
                                <template v-else-if="activeFixCount > 0">
                                    {{ $tc("components.DataIntakeDoctorDialog.hero.auto_fix_active_count", activeFixCount) }}
                                </template>
                                <template v-else>
                                    {{ $t("components.DataIntakeDoctorDialog.hero.clean_format") }}
                                </template>
                            </div>
                        </div>
                    </div>
                </section>

                <!-- Compact Parsing Controls Strip -->
                <section class="doctor-controls-bar" :aria-label="$t('components.DataIntakeDoctorDialog.controls.aria_label')">
                    <div v-if="isExcel && sheetNames.length > 1" class="doctor-ctrl">
                        <label class="doctor-ctrl-label" for="doctor-ctrl-sheet">{{ $t("components.DataIntakeDoctorDialog.controls.sheet") }}</label>
                        <el-select
                            id="doctor-ctrl-sheet"
                            v-model="selectedSheet"
                            size="mini"
                            class="doctor-ctrl-input is-md"
                            :disabled="busy || sheetLoading"
                            @change="handleSheetChange"
                        >
                            <el-option
                                v-for="sName in sheetNames"
                                :key="'sh_' + sName"
                                :label="getSheetOptionLabel(sName)"
                                :value="sName"
                            ></el-option>
                        </el-select>
                    </div>

                    <div v-if="!isExcel" class="doctor-ctrl">
                        <label class="doctor-ctrl-label" for="doctor-ctrl-delim">
                            {{ $t("components.DataIntakeDoctorDialog.controls.delimiter") }}
                            <help-tooltip :content="$t('components.DataIntakeDoctorDialog.controls.delimiter_tooltip')" placement="top"></help-tooltip>
                        </label>
                        <el-select
                            id="doctor-ctrl-delim"
                            v-model="options.delimiter"
                            size="mini"
                            class="doctor-ctrl-input is-md"
                            :disabled="busy"
                            @change="handleParsingOptionChange"
                        >
                            <el-option :label="$t('components.DataIntakeDoctorDialog.controls.delimiter_auto', { detected: detectedDelimiterText })" :value="autoDelimiterValue"></el-option>
                            <el-option :label="$t('utils.datasetDoctor.delimiters.comma')" value=","></el-option>
                            <el-option :label="$t('utils.datasetDoctor.delimiters.semicolon')" value=";"></el-option>
                            <el-option :label="$t('utils.datasetDoctor.delimiters.tab')" value="	"></el-option>
                            <el-option :label="$t('utils.datasetDoctor.delimiters.pipe')" value="|"></el-option>
                        </el-select>
                    </div>

                    <div class="doctor-ctrl">
                        <label class="doctor-ctrl-label" for="doctor-ctrl-skip">
                            {{ $t("components.DataIntakeDoctorDialog.controls.skip_top_rows") }}
                            <span v-if="isSkipRowsAuto && detectedSkipRows > 0" class="ctrl-auto-tag">{{ $t("components.DataIntakeDoctorDialog.controls.auto_tag") }}</span>
                            <help-tooltip :content="$t('components.DataIntakeDoctorDialog.controls.skip_top_rows_tooltip')" placement="top"></help-tooltip>
                        </label>
                        <el-input-number
                            id="doctor-ctrl-skip"
                            v-model="skipRowsModel"
                            size="mini"
                            :min="0"
                            :max="50"
                            controls-position="right"
                            class="doctor-ctrl-input is-xs"
                            :disabled="busy"
                            @change="handleSkipRowsChange"
                        ></el-input-number>
                    </div>

                    <div class="doctor-ctrl is-grow">
                        <label class="doctor-ctrl-label" for="doctor-ctrl-na">
                            {{ $t("components.DataIntakeDoctorDialog.controls.custom_na_tokens") }}
                            <help-tooltip :content="$t('components.DataIntakeDoctorDialog.controls.custom_na_tooltip')" placement="top"></help-tooltip>
                        </label>
                        <el-input
                            id="doctor-ctrl-na"
                            v-model="customNaInput"
                            size="mini"
                            clearable
                            :placeholder="$t('components.DataIntakeDoctorDialog.controls.custom_na_placeholder')"
                            class="doctor-ctrl-input is-full"
                            :disabled="busy"
                            @input="handleCustomNaInput"
                        ></el-input>
                    </div>

                    <div class="doctor-ctrl" :class="{ 'is-attention': hasCensoredIssue }">
                        <label class="doctor-ctrl-label" for="doctor-ctrl-censored">
                            <span v-if="hasCensoredIssue" class="ctrl-attention-dot" aria-hidden="true"></span>
                            {{ $t("components.DataIntakeDoctorDialog.controls.censored_label") }}
                            <help-tooltip :content="$t('components.DataIntakeDoctorDialog.controls.censored_tooltip')" placement="top"></help-tooltip>
                        </label>
                        <el-select
                            id="doctor-ctrl-censored"
                            v-model="options.censored_policy"
                            size="mini"
                            class="doctor-ctrl-input is-lg"
                            :disabled="busy"
                            @change="handleOptionChanged"
                        >
                            <el-option :label="$t('components.DataIntakeDoctorDialog.controls.censored_keep')" value="keep"></el-option>
                            <el-option :label="$t('components.DataIntakeDoctorDialog.controls.censored_na')" value="na"></el-option>
                            <el-option :label="$t('components.DataIntakeDoctorDialog.controls.censored_half_lod')" value="half_lod"></el-option>
                        </el-select>
                    </div>

                    <div v-if="mode === 'existing'" class="doctor-ctrl doctor-ctrl-action">
                        <el-button
                            size="mini"
                            plain
                            round
                            icon="el-icon-refresh"
                            :loading="serverRescanning"
                            :disabled="busy"
                            @click="triggerServerInspectNow"
                        >
                            {{ $t("components.DataIntakeDoctorDialog.controls.rescan_server") }}
                        </el-button>
                    </div>
                </section>

                <!-- 3-Pane Tabs -->
                <el-tabs v-model="activeTab" class="doctor-tabs" v-loading="sheetLoading || serverRescanning" :element-loading-text="$t('components.DataIntakeDoctorDialog.states.reanalyzing')">
                    <!-- TAB 1: ISSUES & FIXES -->
                    <el-tab-pane name="issues">
                        <span slot="label" class="doctor-tab-label">
                            <span>{{ $t("components.DataIntakeDoctorDialog.tabs.issues") }}</span>
                            <span
                                v-if="blockingIssues.length > 0"
                                class="tab-badge is-rose tabular-num"
                            >{{ blockingIssues.length }}</span>
                            <span
                                v-else-if="safeFixIssues.length + optionalFixIssues.length + (hasSentinelOptionalIssue ? 0 : detectedSentinels.length) > 0"
                                class="tab-badge is-blue tabular-num"
                            >{{ safeFixIssues.length + optionalFixIssues.length + (hasSentinelOptionalIssue ? 0 : detectedSentinels.length) }}</span>
                            <span v-else class="tab-badge is-emerald">
                                <i class="el-icon-check" aria-hidden="true"></i>
                            </span>
                        </span>

                        <div class="doctor-tab-pane-body">
                            <!-- Blocking Errors -->
                            <div v-if="blockingIssues.length > 0" class="doctor-section">
                                <div class="doctor-section-head">
                                    <h4 class="doctor-section-title is-rose">
                                        <i class="el-icon-warning" aria-hidden="true"></i>
                                        {{ $t("components.DataIntakeDoctorDialog.issues.blocking_heading", { count: blockingIssues.length }) }}
                                    </h4>
                                    <span class="doctor-section-hint">{{ $t("components.DataIntakeDoctorDialog.issues.blocking_hint") }}</span>
                                </div>
                                <div class="doctor-issue-list">
                                    <div
                                        v-for="(issue, bIdx) in blockingIssues"
                                        :key="'blk_' + (issue.id || bIdx)"
                                        class="doctor-issue-card is-blocking"
                                    >
                                        <div class="issue-card-top">
                                            <span class="issue-status-icon is-rose" aria-hidden="true">
                                                <i class="el-icon-circle-close"></i>
                                            </span>
                                            <div class="issue-card-main">
                                                <div class="issue-title-line">
                                                    <span class="issue-title">{{ issue.title }}</span>
                                                    <span v-if="issue.count > 0" class="issue-count-pill is-rose tabular-num">
                                                        {{ formatCount(issue.count) }}
                                                    </span>
                                                </div>
                                                <p v-if="issue.plainWhy" class="issue-desc">{{ issue.plainWhy }}</p>
                                                <p v-if="issue.recommendation" class="issue-rec">
                                                    <strong>{{ $t("components.DataIntakeDoctorDialog.issues.how_to_resolve") }}</strong> {{ issue.recommendation }}
                                                </p>
                                                <div v-if="issueColumns(issue).length > 0" class="issue-col-tags">
                                                    <span
                                                        v-for="(colName, ci) in issueColumns(issue).slice(0, 6)"
                                                        :key="'bc_' + ci"
                                                        class="issue-col-pill"
                                                    >{{ colName }}</span>
                                                    <span v-if="issueColumns(issue).length > 6" class="issue-col-more">
                                                        {{ $t("components.DataIntakeDoctorDialog.issues.more_items", { count: issueColumns(issue).length - 6 }) }}
                                                    </span>
                                                </div>
                                                <div v-if="issueExamples(issue).length > 0" class="issue-examples-box">
                                                    <div class="issue-example-chip" v-for="(ex, ei) in issueExamples(issue).slice(0, 6)" :key="'bex_' + ei">
                                                        <code>{{ formatExample(ex) }}</code>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Recommended Safe Fixes -->
                            <div v-if="safeFixIssues.length > 0" class="doctor-section">
                                <div class="doctor-section-head">
                                    <h4 class="doctor-section-title is-safe">
                                        <i class="el-icon-circle-check" aria-hidden="true"></i>
                                        {{ $t("components.DataIntakeDoctorDialog.issues.safe_heading", { count: safeFixIssues.length }) }}
                                    </h4>
                                    <div class="doctor-section-links">
                                        <el-button type="text" size="mini" :disabled="busy" @click="selectAllSafeFixes">{{ $t("components.DataIntakeDoctorDialog.issues.select_all") }}</el-button>
                                        <span class="link-sep" aria-hidden="true">&middot;</span>
                                        <el-button type="text" size="mini" :disabled="busy" @click="resetDefaultOptions">{{ $t("globals.buttons.reset_defaults") }}</el-button>
                                    </div>
                                </div>
                                <div class="doctor-issue-list">
                                    <div
                                        v-for="(issue, sIdx) in safeFixIssues"
                                        :key="'safe_' + (issue.id || sIdx)"
                                        class="doctor-issue-card is-safe"
                                        :class="{ 'is-unchecked': isIssueToggleable(issue) && !options[issue.optionKey] }"
                                    >
                                        <div class="issue-card-top">
                                            <div class="issue-control-slot">
                                                <el-checkbox
                                                    v-if="isIssueToggleable(issue)"
                                                    v-model="options[issue.optionKey]"
                                                    :disabled="busy"
                                                    @change="handleOptionChanged"
                                                ></el-checkbox>
                                                <el-tooltip
                                                    v-else
                                                    :content="$t('components.DataIntakeDoctorDialog.issues.auto_badge_tooltip')"
                                                    placement="top"
                                                    :open-delay="120"
                                                >
                                                    <span class="issue-auto-badge">{{ $t("components.DataIntakeDoctorDialog.issues.auto_badge") }}</span>
                                                </el-tooltip>
                                            </div>
                                            <div class="issue-card-main">
                                                <div class="issue-title-line">
                                                    <span class="issue-title">{{ issue.title }}</span>
                                                    <help-tooltip
                                                        v-if="getFixHelpText(issue)"
                                                        :content="getFixHelpText(issue)"
                                                        placement="top"
                                                        :max-width="310"
                                                    ></help-tooltip>
                                                    <span v-if="issue.count > 0" class="issue-count-pill is-blue tabular-num">
                                                        {{ formatCount(issue.count) }}
                                                    </span>
                                                </div>
                                                <p v-if="issue.plainWhy" class="issue-desc">{{ issue.plainWhy }}</p>
                                                <p v-if="issue.recommendation && issue.recommendation !== issue.plainWhy" class="issue-rec">
                                                    {{ issue.recommendation }}
                                                </p>
                                                <div v-if="issueColumns(issue).length > 0" class="issue-col-tags">
                                                    <span
                                                        v-for="(colName, ci) in issueColumns(issue).slice(0, 6)"
                                                        :key="'sc_' + ci"
                                                        class="issue-col-pill"
                                                    >{{ colName }}</span>
                                                    <span v-if="issueColumns(issue).length > 6" class="issue-col-more">
                                                        {{ $t("components.DataIntakeDoctorDialog.issues.more_items", { count: issueColumns(issue).length - 6 }) }}
                                                    </span>
                                                </div>
                                                <div v-if="issueExamples(issue).length > 0" class="issue-examples-wrap">
                                                    <button
                                                        type="button"
                                                        class="issue-examples-toggle"
                                                        :aria-expanded="isExamplesExpanded(issueKey('safe', issue, sIdx))"
                                                        @click="toggleExamples(issueKey('safe', issue, sIdx))"
                                                    >
                                                        <i :class="isExamplesExpanded(issueKey('safe', issue, sIdx)) ? 'el-icon-arrow-down' : 'el-icon-arrow-right'" aria-hidden="true"></i>
                                                        <span>{{ $t("components.DataIntakeDoctorDialog.issues.examples_toggle", { count: issueExamples(issue).length }) }}</span>
                                                    </button>
                                                    <div v-if="isExamplesExpanded(issueKey('safe', issue, sIdx))" class="issue-examples-box">
                                                        <div class="issue-example-chip" v-for="(ex, ei) in issueExamples(issue).slice(0, 8)" :key="'sex_' + ei">
                                                            <code>{{ formatExample(ex) }}</code>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Optional Fixes (Review Before Applying) -->
                            <div v-if="hasOptionalSection" class="doctor-section">
                                <div class="doctor-section-head">
                                    <h4 class="doctor-section-title is-optional">
                                        <i class="el-icon-setting" aria-hidden="true"></i>
                                        {{ $t("components.DataIntakeDoctorDialog.issues.optional_heading") }}
                                    </h4>
                                    <span class="doctor-section-hint">{{ $t("components.DataIntakeDoctorDialog.issues.optional_hint") }}</span>
                                </div>
                                <div class="doctor-issue-list">
                                    <div
                                        v-for="(issue, oIdx) in optionalFixIssues"
                                        :key="'opt_' + (issue.id || oIdx)"
                                        class="doctor-issue-card is-optional"
                                        :class="{ 'is-enabled': isOptionalIssueActive(issue) }"
                                    >
                                        <div class="issue-card-top">
                                            <div class="issue-control-slot">
                                                <el-checkbox
                                                    v-if="isIssueToggleable(issue)"
                                                    v-model="options[issue.optionKey]"
                                                    :disabled="busy"
                                                    @change="handleOptionChanged"
                                                ></el-checkbox>
                                                <span v-else class="issue-inline-dot" aria-hidden="true"></span>
                                            </div>
                                            <div class="issue-card-main">
                                                <div class="issue-title-line">
                                                    <span class="issue-title">{{ issue.title }}</span>
                                                    <help-tooltip
                                                        v-if="getFixHelpText(issue)"
                                                        :content="getFixHelpText(issue)"
                                                        placement="top"
                                                        :max-width="310"
                                                    ></help-tooltip>
                                                    <span v-if="issue.count > 0" class="issue-count-pill is-amber tabular-num">
                                                        {{ formatCount(issue.count) }}
                                                    </span>
                                                    <span v-if="issue.optionKey === 'transpose'" class="issue-shape-pill tabular-num">
                                                        {{ formatCount(rowsBefore) }} &times; {{ formatCount(colsBefore) }} &rarr; {{ formatCount(colsBefore) }} &times; {{ formatCount(rowsBefore) }}
                                                    </span>
                                                </div>
                                                <p v-if="issue.plainWhy" class="issue-desc">{{ issue.plainWhy }}</p>

                                                <!-- Inline censored selector mirror when censored issue is listed -->
                                                <div v-if="isCensoredIssueItem(issue)" class="issue-inline-control">
                                                    <span class="inline-ctrl-label">{{ $t("components.DataIntakeDoctorDialog.issues.handling_policy") }}</span>
                                                    <el-select
                                                        v-model="options.censored_policy"
                                                        size="mini"
                                                        :disabled="busy"
                                                        @change="handleOptionChanged"
                                                    >
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.controls.censored_keep')" value="keep"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.controls.censored_na')" value="na"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.controls.censored_half_lod')" value="half_lod"></el-option>
                                                    </el-select>
                                                </div>

                                                <!-- Inline high-missingness threshold selector -->
                                                <div v-if="issue.optionKey === 'drop_high_na_threshold'" class="issue-inline-control">
                                                    <span class="inline-ctrl-label">{{ $t("components.DataIntakeDoctorDialog.issues.drop_missingness_label") }}</span>
                                                    <el-select
                                                        v-model="options.drop_high_na_threshold"
                                                        size="mini"
                                                        :disabled="busy"
                                                        @change="handleOptionChanged"
                                                    >
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.keep_all')" :value="0"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_50')" :value="50"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_70')" :value="70"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_90')" :value="90"></el-option>
                                                    </el-select>
                                                </div>

                                                <!-- Inline suspected sentinel value checkboxes -->
                                                <div
                                                    v-if="issue.optionKey === 'sentinel_values' && detectedSentinels.length > 0"
                                                    class="sentinel-checkbox-grid"
                                                >
                                                    <label
                                                        v-for="(sent, si) in detectedSentinels"
                                                        :key="'isent_' + si"
                                                        class="sentinel-pill-item"
                                                        :class="{ 'is-checked': isSentinelSelected(sent.value) }"
                                                    >
                                                        <el-checkbox
                                                            :value="isSentinelSelected(sent.value)"
                                                            :disabled="busy"
                                                            @change="toggleSentinelValue(sent.value, $event)"
                                                        >
                                                            <code class="sentinel-code">{{ sent.value }}</code>
                                                            <span class="sentinel-meta tabular-num">({{ formatCount(sent.count) }})</span>
                                                        </el-checkbox>
                                                        <span v-if="Array.isArray(sent.columns) && sent.columns.length > 0" class="sentinel-cols">
                                                            {{ sent.columns.slice(0, 3).join(", ") }}<template v-if="sent.columns.length > 3"> +{{ sent.columns.length - 3 }}</template>
                                                        </span>
                                                    </label>
                                                </div>

                                                <!-- Label variant merge mapping chips -->
                                                <div
                                                    v-if="issue.optionKey === 'merge_label_variants' && getLabelMergePairs(issue).length > 0"
                                                    class="issue-merge-chips"
                                                >
                                                    <span
                                                        v-for="(pair, pi) in getLabelMergePairs(issue).slice(0, 12)"
                                                        :key="'mp_' + pi"
                                                        class="merge-chip"
                                                    >
                                                        <span class="merge-from">"{{ pair.from }}"</span>
                                                        <span aria-hidden="true">&rarr;</span>
                                                        <span class="merge-to">"{{ pair.to }}"</span>
                                                    </span>
                                                    <span v-if="getLabelMergePairs(issue).length > 12" class="issue-col-more">
                                                        {{ $t("components.DataIntakeDoctorDialog.issues.more_items", { count: getLabelMergePairs(issue).length - 12 }) }}
                                                    </span>
                                                </div>

                                                <div v-if="issueColumns(issue).length > 0" class="issue-col-tags">
                                                    <span
                                                        v-for="(colName, ci) in issueColumns(issue).slice(0, 6)"
                                                        :key="'oc_' + ci"
                                                        class="issue-col-pill"
                                                    >{{ colName }}</span>
                                                    <span v-if="issueColumns(issue).length > 6" class="issue-col-more">
                                                        {{ $t("components.DataIntakeDoctorDialog.issues.more_items", { count: issueColumns(issue).length - 6 }) }}
                                                    </span>
                                                </div>

                                                <div v-if="issueExamples(issue).length > 0" class="issue-examples-wrap">
                                                    <button
                                                        type="button"
                                                        class="issue-examples-toggle"
                                                        :aria-expanded="isExamplesExpanded(issueKey('opt', issue, oIdx))"
                                                        @click="toggleExamples(issueKey('opt', issue, oIdx))"
                                                    >
                                                        <i :class="isExamplesExpanded(issueKey('opt', issue, oIdx)) ? 'el-icon-arrow-down' : 'el-icon-arrow-right'" aria-hidden="true"></i>
                                                        <span>{{ $t("components.DataIntakeDoctorDialog.issues.examples_toggle", { count: issueExamples(issue).length }) }}</span>
                                                    </button>
                                                    <div v-if="isExamplesExpanded(issueKey('opt', issue, oIdx))" class="issue-examples-box">
                                                        <div class="issue-example-chip" v-for="(ex, ei) in issueExamples(issue).slice(0, 8)" :key="'oex_' + ei">
                                                            <code>{{ formatExample(ex) }}</code>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Detected Suspected Sentinel Numeric Codes (fallback if not listed in optionalFixes) -->
                                    <div v-if="detectedSentinels.length > 0 && !hasSentinelOptionalIssue" class="doctor-issue-card is-optional" :class="{ 'is-enabled': activeSentinelCount > 0 }">
                                        <div class="issue-card-top">
                                            <div class="issue-control-slot">
                                                <span class="issue-inline-dot" aria-hidden="true"></span>
                                            </div>
                                            <div class="issue-card-main">
                                                <div class="issue-title-line">
                                                    <span class="issue-title">{{ $t("components.DataIntakeDoctorDialog.issues.sentinel_fallback_title") }}</span>
                                                    <help-tooltip :content="$t('components.DataIntakeDoctorDialog.fix_help.sentinel_values')" placement="top" :max-width="310"></help-tooltip>
                                                    <span class="issue-count-pill is-amber tabular-num">{{ detectedSentinels.length }}</span>
                                                </div>
                                                <p class="issue-desc">
                                                    {{ $t("components.DataIntakeDoctorDialog.issues.sentinel_fallback_desc") }}
                                                </p>
                                                <div class="sentinel-checkbox-grid">
                                                    <label
                                                        v-for="(sent, si) in detectedSentinels"
                                                        :key="'sent_' + si"
                                                        class="sentinel-pill-item"
                                                        :class="{ 'is-checked': isSentinelSelected(sent.value) }"
                                                    >
                                                        <el-checkbox
                                                            :value="isSentinelSelected(sent.value)"
                                                            :disabled="busy"
                                                            @change="toggleSentinelValue(sent.value, $event)"
                                                        >
                                                            <code class="sentinel-code">{{ sent.value }}</code>
                                                            <span class="sentinel-meta tabular-num">({{ formatCount(sent.count) }})</span>
                                                        </el-checkbox>
                                                        <span v-if="Array.isArray(sent.columns) && sent.columns.length > 0" class="sentinel-cols">
                                                            {{ sent.columns.slice(0, 3).join(", ") }}<template v-if="sent.columns.length > 3"> +{{ sent.columns.length - 3 }}</template>
                                                        </span>
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- High-missingness column removal dropdown (shown if not already rendered as an optional issue) -->
                                    <div v-if="!hasHighNaOptionalIssue && hasAnyHighNaColumn" class="doctor-issue-card is-optional" :class="{ 'is-enabled': options.drop_high_na_threshold > 0 }">
                                        <div class="issue-card-top">
                                            <div class="issue-control-slot">
                                                <span class="issue-inline-dot" aria-hidden="true"></span>
                                            </div>
                                            <div class="issue-card-main">
                                                <div class="issue-title-line">
                                                    <span class="issue-title">{{ $t("components.DataIntakeDoctorDialog.issues.high_na_fallback_title") }}</span>
                                                    <help-tooltip :content="$t('components.DataIntakeDoctorDialog.fix_help.drop_high_na_threshold')" placement="top" :max-width="310"></help-tooltip>
                                                </div>
                                                <p class="issue-desc">{{ $t("components.DataIntakeDoctorDialog.issues.high_na_fallback_desc") }}</p>
                                                <div class="issue-inline-control">
                                                    <span class="inline-ctrl-label">{{ $t("components.DataIntakeDoctorDialog.issues.threshold_label") }}</span>
                                                    <el-select
                                                        v-model="options.drop_high_na_threshold"
                                                        size="mini"
                                                        :disabled="busy"
                                                        @change="handleOptionChanged"
                                                    >
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.keep_all')" :value="0"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_50')" :value="50"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_70')" :value="70"></el-option>
                                                        <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_90')" :value="90"></el-option>
                                                    </el-select>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Clean State Card -->
                            <div
                                v-if="blockingIssues.length === 0 && safeFixIssues.length === 0 && optionalFixIssues.length === 0 && detectedSentinels.length === 0"
                                class="doctor-clean-card"
                            >
                                <span class="clean-icon" aria-hidden="true">
                                    <i class="el-icon-circle-check"></i>
                                </span>
                                <div class="clean-text">
                                    <div class="clean-title">{{ $t("components.DataIntakeDoctorDialog.issues.clean_title") }}</div>
                                    <div class="clean-desc">
                                        {{ $t("components.DataIntakeDoctorDialog.issues.clean_desc") }}
                                    </div>
                                </div>
                            </div>

                            <!-- Compact disclosure for manual extra transforms not flagged above -->
                            <div v-if="unlistedManualOptions.length > 0 || (!hasHighNaOptionalIssue && !hasAnyHighNaColumn)" class="doctor-more-transforms">
                                <button
                                    type="button"
                                    class="more-transforms-btn"
                                    :aria-expanded="showMoreTransforms"
                                    @click="showMoreTransforms = !showMoreTransforms"
                                >
                                    <i :class="showMoreTransforms ? 'el-icon-arrow-down' : 'el-icon-arrow-right'" aria-hidden="true"></i>
                                    <span>{{ $t("components.DataIntakeDoctorDialog.issues.more_transforms_toggle") }}</span>
                                </button>
                                <div v-if="showMoreTransforms" class="more-transforms-panel">
                                    <label
                                        v-for="item in unlistedManualOptions"
                                        :key="'man_' + item.key"
                                        class="manual-opt-item"
                                    >
                                        <el-checkbox
                                            v-model="options[item.key]"
                                            :disabled="busy"
                                            @change="handleOptionChanged"
                                        >{{ item.label }}</el-checkbox>
                                        <help-tooltip
                                            v-if="item.help"
                                            :content="item.help"
                                            placement="top"
                                            :max-width="300"
                                        ></help-tooltip>
                                    </label>
                                    <div v-if="!hasHighNaOptionalIssue && !hasAnyHighNaColumn" class="manual-opt-select">
                                        <span>
                                            {{ $t("components.DataIntakeDoctorDialog.issues.high_na_columns_label") }}
                                            <help-tooltip :content="$t('components.DataIntakeDoctorDialog.fix_help.drop_high_na_threshold')" placement="top" :max-width="300"></help-tooltip>
                                        </span>
                                        <el-select
                                            v-model="options.drop_high_na_threshold"
                                            size="mini"
                                            :disabled="busy"
                                            @change="handleOptionChanged"
                                        >
                                            <el-option :label="$t('components.DataIntakeDoctorDialog.issues.keep_all')" :value="0"></el-option>
                                            <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_50')" :value="50"></el-option>
                                            <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_70')" :value="70"></el-option>
                                            <el-option :label="$t('components.DataIntakeDoctorDialog.issues.drop_gt_90')" :value="90"></el-option>
                                        </el-select>
                                    </div>
                                </div>
                            </div>

                            <!-- Downstream PANDORA Processing Advisor -->
                            <div v-if="hasAdvisorContent" class="doctor-advisor-card">
                                <div class="advisor-head">
                                    <span class="advisor-badge" aria-hidden="true">
                                        <i class="el-icon-data-analysis"></i>
                                    </span>
                                    <div>
                                        <h4 class="advisor-title">{{ $t("components.DataIntakeDoctorDialog.advisor.title") }}</h4>
                                        <p class="advisor-sub">{{ $t("components.DataIntakeDoctorDialog.advisor.subtitle") }}</p>
                                    </div>
                                </div>

                                <div v-if="mlMethods.length > 0" class="advisor-methods-row">
                                    <span class="advisor-row-label">{{ $t("components.DataIntakeDoctorDialog.advisor.suggested_preprocessing") }}</span>
                                    <div class="advisor-chips">
                                        <el-tooltip
                                            v-for="(method, mi) in mlMethods"
                                            :key="'mlm_' + mi"
                                            :content="getMethodReason(method)"
                                            :disabled="!getMethodReason(method)"
                                            placement="top"
                                        >
                                            <code class="advisor-method-chip">{{ method }}</code>
                                        </el-tooltip>
                                    </div>
                                </div>

                                <div v-if="mlAssayCues.length > 0" class="advisor-methods-row">
                                    <span class="advisor-row-label">{{ $t("components.DataIntakeDoctorDialog.advisor.assay_cues") }}</span>
                                    <div class="advisor-chips">
                                        <el-tooltip
                                            v-for="(cue, ci) in mlAssayCues"
                                            :key="'cue_' + (cue.key || ci)"
                                            :content="cue.reason || ''"
                                            :disabled="!cue.reason"
                                            placement="top"
                                        >
                                            <span class="advisor-assay-chip">
                                                {{ cue.label }}
                                                <template v-if="Array.isArray(cue.methods) && cue.methods.length > 0">
                                                    ({{ cue.methods.join(" + ") }})
                                                </template>
                                            </span>
                                        </el-tooltip>
                                    </div>
                                </div>

                                <ul v-if="mlDetails.length > 0" class="advisor-detail-list">
                                    <li v-for="(det, di) in mlDetails" :key="'det_' + di">
                                        <code class="detail-code">{{ det.shortLabel || det.method }}</code>
                                        <span>{{ det.reason }}</span>
                                    </li>
                                </ul>

                                <div v-if="combinedAdvisories.length > 0" class="advisor-notes-list">
                                    <div
                                        v-for="(adv, ai) in combinedAdvisories"
                                        :key="'adv_' + ai"
                                        class="advisor-note-item"
                                        :class="'is-' + adv.tone"
                                    >
                                        <i :class="adv.tone === 'warning' ? 'el-icon-warning-outline' : 'el-icon-info'" aria-hidden="true"></i>
                                        <div class="advisor-note-body">
                                            <div class="advisor-note-title-row">
                                                <strong>{{ adv.title }}</strong>
                                                <span v-if="adv.notAutoEdited" class="advisory-only-tag">{{ $t("components.DataIntakeDoctorDialog.advisor.advisory_only_tag") }}</span>
                                            </div>
                                            <div v-if="adv.text" class="advisor-note-text">{{ adv.text }}</div>
                                            <div v-if="adv.examples && adv.examples.length > 0" class="issue-col-tags">
                                                <span v-for="(ex, ei) in adv.examples.slice(0, 8)" :key="'aex_' + ei" class="issue-col-pill">
                                                    {{ formatExample(ex) }}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </el-tab-pane>

                    <!-- TAB 2: BEFORE -> AFTER PREVIEW -->
                    <el-tab-pane name="preview">
                        <span slot="label" class="doctor-tab-label">
                            <span>{{ $t("components.DataIntakeDoctorDialog.tabs.preview") }}</span>
                            <span v-if="previewChangedRowCount > 0" class="tab-badge is-emerald tabular-num">
                                {{ formatCount(previewChangedRowCount) }}
                            </span>
                        </span>

                        <div class="doctor-tab-pane-body">
                            <div class="preview-toolbar">
                                <el-switch
                                    v-model="showChangedRowsOnly"
                                    active-color="#2563eb"
                                    :active-text="$t('components.DataIntakeDoctorDialog.preview.show_changed_only')"
                                ></el-switch>
                                <div class="preview-legend">
                                    <span class="legend-chip is-changed">{{ $t("components.DataIntakeDoctorDialog.preview.legend_changed") }}</span>
                                    <span class="legend-chip is-na">{{ $t("components.DataIntakeDoctorDialog.preview.legend_na") }}</span>
                                    <span class="legend-chip is-unresolved">{{ $t("components.DataIntakeDoctorDialog.preview.legend_unresolved") }}</span>
                                    <span class="legend-chip is-dropped">{{ $t("components.DataIntakeDoctorDialog.preview.legend_dropped") }}</span>
                                </div>
                                <span class="preview-cap-note tabular-num">
                                    {{ $t("components.DataIntakeDoctorDialog.preview.showing_rows", { shown: displayedPreviewRows.length, total: previewTotalRows, maxCols: 40 }) }}
                                </span>
                            </div>

                            <div v-if="previewColumnMeta.length === 0" class="preview-empty-card">
                                <i class="el-icon-document" aria-hidden="true"></i>
                                <span>{{ $t("components.DataIntakeDoctorDialog.preview.no_columns") }}</span>
                            </div>

                            <div v-else-if="showChangedRowsOnly && displayedPreviewRows.length === 0" class="preview-empty-card">
                                <i class="el-icon-circle-check" aria-hidden="true"></i>
                                <span>{{ $t("components.DataIntakeDoctorDialog.preview.no_differences", { total: previewTotalRows }) }}</span>
                                <el-button type="text" size="mini" @click="showChangedRowsOnly = false">{{ $t("components.DataIntakeDoctorDialog.preview.show_all_rows") }}</el-button>
                            </div>

                            <div v-else class="doctor-preview-scroll">
                                <table class="doctor-diff-table">
                                    <thead>
                                        <tr>
                                            <th class="col-rownum is-corner">#</th>
                                            <th
                                                v-for="(col, ci) in previewColumnMeta"
                                                :key="'pvh_' + ci"
                                                :class="{ 'is-col-dropped': col.dropped, 'is-col-rescued': col.rescuedNumeric }"
                                            >
                                                <div class="pv-th-inner">
                                                    <span class="pv-col-name" :title="col.cleanedName">{{ col.cleanedName || $t("components.DataIntakeDoctorDialog.preview.blank_header") }}</span>
                                                    <span
                                                        v-if="col.origName !== col.cleanedName"
                                                        class="pv-col-orig"
                                                        :title="col.origName"
                                                    >{{ col.origName === "" ? $t("components.DataIntakeDoctorDialog.preview.blank_header") : col.origName }}</span>
                                                    <el-tooltip
                                                        v-if="col.dropped"
                                                        :content="formatDropReason(col.dropReason) || $t('components.DataIntakeDoctorDialog.preview.col_dropped_fallback')"
                                                        placement="top"
                                                    >
                                                        <span class="pv-type-chip is-dropped">{{ $t("components.DataIntakeDoctorDialog.preview.dropped_badge") }}</span>
                                                    </el-tooltip>
                                                    <span v-else-if="col.rescuedNumeric" class="pv-type-chip is-rescued">
                                                        {{ $t("components.DataIntakeDoctorDialog.preview.text_to_num") }}
                                                    </span>
                                                    <span v-else class="pv-type-chip" :class="isNumericType(col.cleanedType) ? 'is-num' : 'is-text'">
                                                        {{ shortTypeLabel(col.cleanedType || col.rawType) }}
                                                    </span>
                                                </div>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr
                                            v-for="(row, ri) in displayedPreviewRows"
                                            :key="'pvr_' + (row.origRowNumber || row.sourceRowNumber || ri)"
                                            :class="{ 'is-row-dropped': row.dropped, 'is-row-changed': row.hasChanges && !row.dropped }"
                                        >
                                            <td class="col-rownum tabular-num">
                                                {{ row.origRowNumber || row.sourceRowNumber || (ri + 1) }}
                                                <el-tooltip
                                                    v-if="row.dropped"
                                                    :content="formatDropReason(row.dropReason) || $t('components.DataIntakeDoctorDialog.preview.row_dropped')"
                                                    placement="right"
                                                    :open-delay="120"
                                                >
                                                    <span class="row-drop-dot">&times;</span>
                                                </el-tooltip>
                                            </td>
                                            <td
                                                v-for="(cell, ci) in row.cells"
                                                :key="'pvc_' + ri + '_' + ci"
                                                :class="'is-cell-' + (cell && cell.kind ? cell.kind : 'same')"
                                            >
                                                <template v-if="cell && (cell.kind === 'changed' || cell.kind === 'na')">
                                                    <span class="diff-old">{{ formatCellDisplay(cell.before) }}</span>
                                                    <span class="diff-arrow" aria-hidden="true">&rarr;</span>
                                                    <span class="diff-new" :class="'is-' + cell.kind">{{ formatCellDisplay(cell.after) }}</span>
                                                </template>
                                                <template v-else-if="cell && cell.kind === 'unresolved'">
                                                    <el-tooltip
                                                        :content="$t('components.DataIntakeDoctorDialog.preview.unresolved_tooltip')"
                                                        placement="top"
                                                        :open-delay="120"
                                                    >
                                                        <span class="diff-unresolved">
                                                            <i class="el-icon-warning-outline" aria-hidden="true"></i>
                                                            {{ formatCellDisplay(typeof cell.after !== 'undefined' ? cell.after : cell.before) }}
                                                        </span>
                                                    </el-tooltip>
                                                </template>
                                                <template v-else-if="cell && cell.kind === 'dropped'">
                                                    <span class="diff-dropped">{{ formatCellDisplay(cell.before) }}</span>
                                                </template>
                                                <template v-else>
                                                    <span class="diff-same">{{ formatCellDisplay(cell && typeof cell.after !== 'undefined' ? cell.after : (cell ? cell.before : '')) }}</span>
                                                </template>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </el-tab-pane>

                    <!-- TAB 3: MISSING & COLUMN BREAKDOWN -->
                    <el-tab-pane name="breakdown">
                        <span slot="label" class="doctor-tab-label">
                            <span>{{ $t("components.DataIntakeDoctorDialog.tabs.breakdown") }}</span>
                        </span>

                        <div class="doctor-tab-pane-body">
                            <!-- Disguised Missing & Error Tokens -->
                            <div class="doctor-section">
                                <div class="doctor-section-head">
                                    <h4 class="doctor-section-title">{{ $t("components.DataIntakeDoctorDialog.breakdown.tokens_heading") }}</h4>
                                    <span class="doctor-section-hint tabular-num">
                                        {{ $tc("components.DataIntakeDoctorDialog.breakdown.distinct_tokens", missingTokens.length, { count: missingTokens.length }) }}
                                    </span>
                                </div>
                                <div v-if="missingTokens.length === 0" class="breakdown-empty-note">
                                    <i class="el-icon-circle-check" aria-hidden="true"></i>
                                    <span>{{ $t("components.DataIntakeDoctorDialog.breakdown.tokens_empty") }}</span>
                                </div>
                                <div v-else class="doctor-mini-table-wrap">
                                    <table class="doctor-mini-table">
                                        <thead>
                                            <tr>
                                                <th>{{ $t("components.DataIntakeDoctorDialog.breakdown.col_token") }}</th>
                                                <th class="is-right">{{ $t("components.DataIntakeDoctorDialog.breakdown.col_count") }}</th>
                                                <th>{{ $t("components.DataIntakeDoctorDialog.breakdown.col_category") }}</th>
                                                <th>{{ $t("components.DataIntakeDoctorDialog.breakdown.col_sample_columns") }}</th>
                                                <th>{{ $t("components.DataIntakeDoctorDialog.breakdown.col_status") }}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="(mt, mIdx) in missingTokens" :key="'mt_' + mIdx">
                                                <td><code class="token-chip">{{ formatTokenDisplay(mt.token) }}</code></td>
                                                <td class="is-right tabular-num">{{ formatCount(mt.count) }}</td>
                                                <td><span class="token-cat">{{ formatTokenCategory(mt.category) }}</span></td>
                                                <td class="token-cols">
                                                    <template v-if="Array.isArray(mt.columns) && mt.columns.length > 0">
                                                        {{ mt.columns.slice(0, 4).join(", ") }}<template v-if="mt.columns.length > 4"> {{ $t("components.DataIntakeDoctorDialog.issues.more_items", { count: mt.columns.length - 4 }) }}</template>
                                                    </template>
                                                    <template v-else>&mdash;</template>
                                                </td>
                                                <td>
                                                    <span class="status-pill" :class="mt.willConvert ? 'is-emerald' : 'is-muted'">
                                                        {{ mt.willConvert ? $t("components.DataIntakeDoctorDialog.breakdown.status_convert") : $t("components.DataIntakeDoctorDialog.breakdown.status_keep") }}
                                                    </span>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <!-- Column Diagnostics Explorer -->
                            <div class="doctor-section">
                                <div class="doctor-section-head">
                                    <h4 class="doctor-section-title">{{ $t("components.DataIntakeDoctorDialog.breakdown.explorer_heading") }}</h4>
                                    <span class="doctor-section-hint tabular-num">
                                        {{ $t("components.DataIntakeDoctorDialog.breakdown.columns_of_total", { shown: formatCount(filteredColumns.length), total: formatCount(columnDiagnostics.length) }) }}
                                    </span>
                                </div>
                                <div class="col-explorer-toolbar">
                                    <div class="col-filter-pills" role="group" :aria-label="$t('components.DataIntakeDoctorDialog.breakdown.filter_aria')">
                                        <button
                                            v-for="flt in columnFilterOptions"
                                            :key="flt.key"
                                            type="button"
                                            class="col-filter-pill"
                                            :class="{ 'is-active': columnFilter === flt.key }"
                                            @click="setColumnFilter(flt.key)"
                                        >
                                            <span>{{ flt.label }}</span>
                                            <span class="pill-count tabular-num">{{ formatCount(flt.count) }}</span>
                                        </button>
                                    </div>
                                    <el-input
                                        v-model="columnSearch"
                                        size="mini"
                                        clearable
                                        prefix-icon="el-icon-search"
                                        :placeholder="$t('components.DataIntakeDoctorDialog.breakdown.search_placeholder')"
                                        class="col-search-input"
                                        @input="columnPage = 1"
                                    ></el-input>
                                </div>

                                <div class="doctor-el-table-wrap">
                                    <el-table
                                        :data="paginatedColumns"
                                        size="mini"
                                        border
                                        class="doctor-col-table"
                                        style="width: 100%"
                                        :empty-text="$t('components.DataIntakeDoctorDialog.breakdown.empty_filtered')"
                                    >
                                        <el-table-column label="#" width="50" align="center">
                                            <template slot-scope="scope">
                                                <span class="tabular-num col-idx">{{ (typeof scope.row.index === 'number' ? scope.row.index + 1 : scope.$index + 1) }}</span>
                                            </template>
                                        </el-table-column>
                                        <el-table-column :label="$t('components.DataIntakeDoctorDialog.breakdown.col_name')" min-width="165">
                                            <template slot-scope="scope">
                                                <div class="cd-name-cell">
                                                    <span class="cd-clean-name">{{ scope.row.cleanedName || scope.row.originalName || $t("components.DataIntakeDoctorDialog.preview.blank_header") }}</span>
                                                    <span
                                                        v-if="scope.row.originalName !== scope.row.cleanedName"
                                                        class="cd-orig-name"
                                                    >{{ scope.row.originalName === "" ? $t("components.DataIntakeDoctorDialog.preview.blank_header") : scope.row.originalName }}</span>
                                                    <span v-if="scope.row.extractedUnit" class="cd-unit-pill">
                                                        {{ $t("components.DataIntakeDoctorDialog.breakdown.unit_badge", { unit: scope.row.extractedUnit }) }}
                                                    </span>
                                                </div>
                                            </template>
                                        </el-table-column>
                                        <el-table-column :label="$t('components.DataIntakeDoctorDialog.breakdown.col_type')" width="136">
                                            <template slot-scope="scope">
                                                <span v-if="scope.row.rescuedNumeric" class="pv-type-chip is-rescued">
                                                    {{ $t("components.DataIntakeDoctorDialog.preview.text_to_num") }}
                                                </span>
                                                <span
                                                    v-else-if="scope.row.rawType && scope.row.cleanedType && scope.row.rawType !== scope.row.cleanedType"
                                                    class="pv-type-chip is-num"
                                                >
                                                    {{ shortTypeLabel(scope.row.rawType) }} &rarr; {{ shortTypeLabel(scope.row.cleanedType) }}
                                                </span>
                                                <span
                                                    v-else
                                                    class="pv-type-chip"
                                                    :class="isNumericType(scope.row.cleanedType || scope.row.rawType) ? 'is-num' : 'is-text'"
                                                >
                                                    {{ shortTypeLabel(scope.row.cleanedType || scope.row.rawType) }}
                                                </span>
                                            </template>
                                        </el-table-column>
                                        <el-table-column :label="$t('components.DataIntakeDoctorDialog.breakdown.col_na_pct')" width="128" align="right">
                                            <template slot-scope="scope">
                                                <span class="tabular-num cd-na-text">
                                                    <template v-if="formatPct(scope.row.naBeforePct) !== formatPct(scope.row.naAfterPct)">
                                                        <span class="cd-na-old">{{ formatPct(scope.row.naBeforePct) }}</span>
                                                        &rarr;
                                                        <strong>{{ formatPct(scope.row.naAfterPct) }}</strong>
                                                    </template>
                                                    <template v-else>
                                                        {{ formatPct(scope.row.naAfterPct) }}
                                                    </template>
                                                </span>
                                            </template>
                                        </el-table-column>
                                        <el-table-column :label="$t('components.DataIntakeDoctorDialog.breakdown.col_range_unique')" min-width="145">
                                            <template slot-scope="scope">
                                                <span class="tabular-num cd-range-text">{{ formatColumnRange(scope.row) }}</span>
                                            </template>
                                        </el-table-column>
                                        <el-table-column :label="$t('components.DataIntakeDoctorDialog.breakdown.col_issues')" min-width="170">
                                            <template slot-scope="scope">
                                                <div v-if="Array.isArray(scope.row.issues) && scope.row.issues.length > 0" class="cd-issues-wrap">
                                                    <span v-for="(iss, ii) in scope.row.issues" :key="'cdi_' + ii" class="cd-issue-chip">
                                                        {{ formatColumnIssue(iss) }}
                                                    </span>
                                                </div>
                                                <span v-else class="cd-clean-tag">{{ $t("components.DataIntakeDoctorDialog.breakdown.clean_tag") }}</span>
                                            </template>
                                        </el-table-column>
                                    </el-table>
                                </div>

                                <div v-if="filteredColumns.length > columnPageSize" class="col-pager">
                                    <span class="col-pager-info tabular-num">
                                        {{ $t("components.DataIntakeDoctorDialog.breakdown.pager_showing", { start: columnPageStart, end: columnPageEnd, total: formatCount(filteredColumns.length) }) }}
                                    </span>
                                    <div class="col-pager-btns">
                                        <el-button size="mini" plain :disabled="columnPage <= 1" @click="columnPage = columnPage - 1">{{ $t("components.DataIntakeDoctorDialog.breakdown.pager_prev") }}</el-button>
                                        <span class="col-pager-num tabular-num">{{ columnPage }} / {{ totalColumnPages }}</span>
                                        <el-button size="mini" plain :disabled="columnPage >= totalColumnPages" @click="columnPage = columnPage + 1">{{ $t("components.DataIntakeDoctorDialog.breakdown.pager_next") }}</el-button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </el-tab-pane>
                </el-tabs>
            </div>
        </div>

        <!-- Footer -->
        <div slot="footer" class="doctor-footer">
            <div class="doctor-footer-left">
                <div class="doctor-output-field">
                    <label for="doctor-output-name" class="output-label">{{ $t("components.DataIntakeDoctorDialog.footer.save_as") }}</label>
                    <el-input
                        id="doctor-output-name"
                        v-model="outputFilename"
                        size="small"
                        :disabled="busy || !diagnosis"
                        :placeholder="$t('components.DataIntakeDoctorDialog.footer.filename_placeholder')"
                        class="output-input"
                    ></el-input>
                </div>
                <div class="doctor-export-btns">
                    <el-tooltip
                        :disabled="!downloadCsvDisabledReason"
                        :content="downloadCsvDisabledReason"
                        placement="top"
                    >
                        <span class="btn-tooltip-wrap">
                            <el-button
                                size="small"
                                plain
                                icon="el-icon-download"
                                :disabled="Boolean(downloadCsvDisabledReason)"
                                @click="handleDownloadCsv"
                            >{{ $t("components.DataIntakeDoctorDialog.footer.download_csv") }}</el-button>
                        </span>
                    </el-tooltip>
                    <el-button
                        size="small"
                        plain
                        icon="el-icon-tickets"
                        :disabled="!diagnosis || busy"
                        @click="handleDownloadReport"
                    >{{ $t("components.DataIntakeDoctorDialog.footer.download_report") }}</el-button>
                </div>
            </div>

            <div class="doctor-footer-right">
                <el-button size="small" :disabled="saving" @click="handleCancel">
                    {{ mode === "upload" && queueTotal > 1 ? $t("globals.common.skip") : $t("globals.buttons.cancel") }}
                </el-button>

                <el-tooltip
                    v-if="mode === 'upload'"
                    :disabled="!uploadOriginalDisabledReason"
                    :content="uploadOriginalDisabledReason"
                    placement="top"
                >
                    <span class="btn-tooltip-wrap">
                        <el-button
                            size="small"
                            plain
                            :disabled="Boolean(uploadOriginalDisabledReason)"
                            @click="handleUploadOriginal"
                        >{{ $t("components.DataIntakeDoctorDialog.footer.upload_original") }}</el-button>
                    </span>
                </el-tooltip>

                <el-button
                    size="small"
                    type="primary"
                    :loading="busy"
                    :disabled="primaryDisabled"
                    data-testid="doctor-primary-submit-btn"
                    @click="handlePrimarySubmit"
                >
                    {{ primaryButtonLabel }}
                </el-button>
            </div>
        </div>
    </el-dialog>
</template>

<script>
import axios from "axios";
import responsiveMixin from "@/utils/responsiveMixin";
import { inspectWorkspaceFile } from "@/api/backend";
import {
    MAX_CLIENT_FULL_BYTES,
    getDefaultDoctorOptions,
    normalizeDoctorOptions,
    isExcelFileName,
    formatDelimiterLabel,
    buildDefaultOutputName,
    loadExcelSheet,
    createRawStateFromSample,
    reanalyzeRawState,
    applyCleaningToRawState,
    createCleanedCsvFile,
    buildCleaningAuditReport,
    triggerTextDownload,
} from "@/utils/datasetDoctor";

var MANUAL_OPTIONAL_KEYS = [
    "strip_units",
    "coerce_mixed_numeric",
    "merge_label_variants",
    "standardize_booleans",
    "deduplicate_rows",
    "drop_constant_cols",
    "sanitize_header_chars",
    "transpose",
];

var FIX_HELP_KEYS = {
    bom_detected: "components.DataIntakeDoctorDialog.fix_help.bom_detected",
    legacy_encoding: "components.DataIntakeDoctorDialog.fix_help.legacy_encoding",
    line_endings_or_nul: "components.DataIntakeDoctorDialog.fix_help.line_endings_or_nul",
    preamble_rows: "components.DataIntakeDoctorDialog.fix_help.preamble_rows",
    non_comma_delimiter: "components.DataIntakeDoctorDialog.fix_help.non_comma_delimiter",
    standardize_na: "components.DataIntakeDoctorDialog.fix_help.standardize_na",
    convert_inf: "components.DataIntakeDoctorDialog.fix_help.convert_inf",
    fix_decimal_comma: "components.DataIntakeDoctorDialog.fix_help.fix_decimal_comma",
    strip_thousands: "components.DataIntakeDoctorDialog.fix_help.strip_thousands",
    trim_whitespace: "components.DataIntakeDoctorDialog.fix_help.trim_whitespace",
    fix_headers: "components.DataIntakeDoctorDialog.fix_help.fix_headers",
    drop_empty_rows: "components.DataIntakeDoctorDialog.fix_help.drop_empty_rows",
    drop_empty_cols: "components.DataIntakeDoctorDialog.fix_help.drop_empty_cols",
    fix_ragged_rows: "components.DataIntakeDoctorDialog.fix_help.fix_ragged_rows",
    strip_units: "components.DataIntakeDoctorDialog.fix_help.strip_units",
    censored_policy: "components.DataIntakeDoctorDialog.fix_help.censored_policy",
    coerce_mixed_numeric: "components.DataIntakeDoctorDialog.fix_help.coerce_mixed_numeric",
    sentinel_values: "components.DataIntakeDoctorDialog.fix_help.sentinel_values",
    merge_label_variants: "components.DataIntakeDoctorDialog.fix_help.merge_label_variants",
    standardize_booleans: "components.DataIntakeDoctorDialog.fix_help.standardize_booleans",
    deduplicate_rows: "components.DataIntakeDoctorDialog.fix_help.deduplicate_rows",
    drop_constant_cols: "components.DataIntakeDoctorDialog.fix_help.drop_constant_cols",
    drop_high_na_threshold: "components.DataIntakeDoctorDialog.fix_help.drop_high_na_threshold",
    sanitize_header_chars: "components.DataIntakeDoctorDialog.fix_help.sanitize_header_chars",
    transpose: "components.DataIntakeDoctorDialog.fix_help.transpose",
};

var BOOLEAN_OPTION_KEYS = [
    "standardize_na",
    "convert_inf",
    "fix_decimal_comma",
    "strip_thousands",
    "trim_whitespace",
    "fix_headers",
    "drop_empty_rows",
    "drop_empty_cols",
    "fix_ragged_rows",
    "strip_units",
    "coerce_mixed_numeric",
    "merge_label_variants",
    "standardize_booleans",
    "deduplicate_rows",
    "drop_constant_cols",
    "sanitize_header_chars",
    "transpose",
];

function cloneDoctorOptions(source) {
    var base = Object.assign({}, getDefaultDoctorOptions(), source || {});
    base.custom_na_tokens = Array.isArray(base.custom_na_tokens) ? base.custom_na_tokens.slice() : [];
    base.sentinel_values = Array.isArray(base.sentinel_values) ? base.sentinel_values.slice() : [];
    return base;
}

function parseCustomTokens(rawText) {
    if (typeof rawText !== "string" || rawText.trim() === "") {
        return [];
    }
    var parts = rawText.split(",");
    var out = [];
    var seen = {};
    for (var i = 0; i < parts.length; i++) {
        var tok = parts[i].trim();
        var lower = tok.toLowerCase();
        if (tok && !seen[lower]) {
            seen[lower] = true;
            out.push(tok);
        }
    }
    return out;
}

function ensureCsvExtension(name, fallbackName) {
    var trimmed = String(name || "").trim().replace(/[\\/]+/g, "_");
    if (!trimmed) {
        return buildDefaultOutputName(fallbackName || "dataset.csv", true);
    }
    if (trimmed.toLowerCase().slice(-4) !== ".csv") {
        trimmed = trimmed.replace(/\.(tsv|txt|xlsx|xls)$/i, "") + ".csv";
    }
    return trimmed;
}

export default {
    name: "DataIntakeDoctorDialog",
    mixins: [responsiveMixin],
    props: {
        visible: {
            type: Boolean,
            default: false,
        },
        mode: {
            type: String,
            default: "upload",
        },
        initialResult: {
            type: Object,
            default: null,
        },
        workspaceFile: {
            type: Object,
            default: null,
        },
        queueIndex: {
            type: Number,
            default: 1,
        },
        queueTotal: {
            type: Number,
            default: 1,
        },
        saving: {
            type: Boolean,
            default: false,
        },
        externalError: {
            type: String,
            default: "",
        },
    },
    data: function () {
        var defaults = cloneDoctorOptions();
        return {
            options: defaults,
            autoDelimiterValue: typeof defaults.delimiter === "string" ? defaults.delimiter : "auto",
            rawState: null,
            diagnosis: null,
            preview: null,
            serverDiagnostics: null,
            serverFilename: "",
            serverFilesize: 0,
            localFile: null,

            loading: false,
            sheetLoading: false,
            serverRescanning: false,
            exporting: false,
            loadError: "",
            actionError: "",

            selectedSheet: "",
            skipRowsModel: 0,
            isSkipRowsAuto: true,
            customNaInput: "",
            outputFilename: "",

            activeTab: "issues",
            showChangedRowsOnly: false,
            showMoreTransforms: false,
            expandedExamples: {},

            columnFilter: "all",
            columnSearch: "",
            columnPage: 1,
            columnPageSize: 25,
        };
    },
    created: function () {
        this._customNaTimer = null;
        this._serverRescanTimer = null;
        this._inspectCancelSource = null;
        this._inspectSeq = 0;
        this._sheetSeq = 0;
    },
    beforeDestroy: function () {
        this.clearAsyncWork();
    },
    watch: {
        visible: {
            immediate: true,
            handler: function (isOpen) {
                if (isOpen) {
                    this.initializeSession();
                } else {
                    this.clearAsyncWork();
                }
            },
        },
        initialResult: function (nextVal) {
            if (this.visible && this.mode === "upload" && nextVal) {
                this.initializeSession();
            }
        },
        workspaceFile: function (nextVal, prevVal) {
            if (this.visible && this.mode === "existing" && nextVal) {
                var nextId = nextVal.id || nextVal.fileId;
                var prevId = prevVal ? (prevVal.id || prevVal.fileId) : null;
                if (nextId !== prevId) {
                    this.initializeSession();
                }
            }
        },
        externalError: function (msg) {
            if (msg) {
                this.actionError = msg;
            }
        },
    },
    computed: {
        dialogVisible: {
            get: function () {
                return this.visible;
            },
            set: function (val) {
                if (!val) {
                    this.$emit("update:visible", false);
                }
            },
        },
        dialogWidth: function () {
            return this.isCompact ? "96%" : "90%";
        },
        busy: function () {
            return Boolean(this.saving || this.loading || this.sheetLoading || this.exporting);
        },
        displayFileName: function () {
            if (this.mode === "existing") {
                if (this.serverFilename) {
                    return this.serverFilename;
                }
                if (this.workspaceFile) {
                    return this.workspaceFile.basename || this.workspaceFile.name || ("file_" + (this.workspaceFile.id || ""));
                }
                return "";
            }
            if (this.localFile && this.localFile.name) {
                return this.localFile.name;
            }
            if (this.rawState && this.rawState.fileName) {
                return this.rawState.fileName;
            }
            return "";
        },
        displayFileSize: function () {
            if (this.mode === "existing") {
                return this.serverFilesize || 0;
            }
            if (this.localFile && typeof this.localFile.size === "number") {
                return this.localFile.size;
            }
            if (this.rawState && typeof this.rawState.fileSize === "number") {
                return this.rawState.fileSize;
            }
            return 0;
        },
        isExcel: function () {
            if (this.rawState && this.rawState.sourceKind === "excel") {
                return true;
            }
            return isExcelFileName(this.displayFileName);
        },
        isSampled: function () {
            if (this.rawState && this.rawState.isSampled) {
                return true;
            }
            if (this.mode === "upload" && this.displayFileSize > MAX_CLIENT_FULL_BYTES) {
                return true;
            }
            return this.mode === "existing";
        },
        isLargeUploadSample: function () {
            return Boolean(
                this.mode === "upload" &&
                ((this.rawState && this.rawState.isSampled) || this.displayFileSize > MAX_CLIENT_FULL_BYTES)
            );
        },
        sheetNames: function () {
            if (this.rawState && Array.isArray(this.rawState.sheetNames)) {
                return this.rawState.sheetNames;
            }
            return [];
        },
        diagStats: function () {
            if (!this.diagnosis || typeof this.diagnosis !== "object") {
                return {};
            }
            return this.diagnosis.stats && typeof this.diagnosis.stats === "object"
                ? this.diagnosis.stats
                : this.diagnosis;
        },
        diagIssues: function () {
            if (!this.diagnosis || typeof this.diagnosis !== "object") {
                return {};
            }
            return this.diagnosis.issues && typeof this.diagnosis.issues === "object"
                ? this.diagnosis.issues
                : this.diagnosis;
        },
        formatChips: function () {
            var chips = [];
            var nameLower = String(this.displayFileName || "").toLowerCase();
            var stats = this.diagStats;
            if (this.isExcel) {
                chips.push({ label: nameLower.slice(-4) === ".xls" ? "XLS" : "XLSX", tone: "indigo" });
            } else if (this.diagnosis) {
                var effDelim = stats.delimiter || stats.detectedDelimiter || this.diagnosis.delimiter || this.diagnosis.detectedDelimiter || ",";
                if (effDelim === "\t") {
                    chips.push({ label: "TSV", tone: "blue" });
                } else if (effDelim === ";") {
                    chips.push({ label: this.$t("components.DataIntakeDoctorDialog.format_chips.csv_semicolon"), tone: "amber" });
                } else if (effDelim === "|") {
                    chips.push({ label: this.$t("components.DataIntakeDoctorDialog.format_chips.csv_pipe"), tone: "amber" });
                } else {
                    chips.push({ label: this.$t("components.DataIntakeDoctorDialog.format_chips.csv_comma"), tone: "slate" });
                }
            }
            if (this.diagnosis) {
                var rawEnc = stats.encoding || this.diagnosis.encoding || "";
                var enc = String(rawEnc).toUpperCase();
                var hasBom = Boolean(typeof stats.hasBom === "boolean" ? stats.hasBom : this.diagnosis.hasBom);
                if (enc && enc !== "UTF-8" && enc !== "UTF8" && enc !== "UTF-8-BOM" && enc !== "ASCII" && !this.isExcel) {
                    chips.push({ label: hasBom ? this.$t("components.DataIntakeDoctorDialog.format_chips.encoding_bom", { encoding: enc }) : enc, tone: "amber" });
                } else if (hasBom || enc === "UTF-8-BOM") {
                    chips.push({ label: this.$t("components.DataIntakeDoctorDialog.format_chips.utf8_bom"), tone: "amber" });
                }
                var le = String(stats.lineEndings || this.diagnosis.lineEndings || "").toUpperCase();
                if (le && le !== "LF" && le !== "NONE") {
                    chips.push({ label: le, tone: "slate" });
                }
            }
            var sizeLabel = this.formatByteSize(this.displayFileSize);
            if (sizeLabel) {
                chips.push({ label: sizeLabel, tone: "slate" });
            }
            return chips;
        },
        detectedDelimiterText: function () {
            var stats = this.diagStats;
            var d = this.diagnosis ? (stats.detectedDelimiter || stats.delimiter || this.diagnosis.detectedDelimiter || this.diagnosis.delimiter || ",") : ",";
            if (typeof formatDelimiterLabel === "function") {
                return formatDelimiterLabel(d);
            }
            if (d === "\t") {
                return this.$t("utils.datasetDoctor.delimiters.tab");
            }
            return d;
        },
        detectedSkipRows: function () {
            if (!this.diagnosis) {
                return 0;
            }
            var stats = this.diagStats;
            var val = typeof stats.detectedSkipRows === "number"
                ? stats.detectedSkipRows
                : (typeof this.diagnosis.detectedSkipRows === "number" ? this.diagnosis.detectedSkipRows : 0);
            return val > 0 ? val : 0;
        },
        diagnosisScoreBefore: function () {
            var s = this.diagnosis && typeof this.diagnosis.scoreBefore === "number" ? this.diagnosis.scoreBefore : 0;
            return Math.max(0, Math.min(100, Math.round(s)));
        },
        diagnosisScoreAfter: function () {
            var s = this.diagnosis && typeof this.diagnosis.scoreAfter === "number" ? this.diagnosis.scoreAfter : 0;
            return Math.max(0, Math.min(100, Math.round(s)));
        },
        scoreDelta: function () {
            return this.diagnosisScoreAfter - this.diagnosisScoreBefore;
        },
        scoreBeforeTone: function () {
            return this.getScoreTone(this.diagnosisScoreBefore);
        },
        scoreAfterTone: function () {
            return this.getScoreTone(this.diagnosisScoreAfter);
        },
        scoreAfterLabel: function () {
            if (this.blockingIssues.length > 0 || this.diagnosisScoreAfter < 50) {
                return this.$t("components.DataIntakeDoctorDialog.hero.score_needs_attention");
            }
            if (this.diagnosisScoreAfter < 80) {
                return this.$t("components.DataIntakeDoctorDialog.hero.score_fixable");
            }
            return this.$t("components.DataIntakeDoctorDialog.hero.score_ready");
        },
        rowsBefore: function () {
            if (this.mode === "existing" && this.serverDiagnostics && typeof this.serverDiagnostics.rows_total === "number") {
                return this.serverDiagnostics.rows_total;
            }
            var stats = this.diagStats;
            if (typeof stats.rowsTotal === "number") {
                return stats.rowsTotal;
            }
            return this.diagnosis && typeof this.diagnosis.rowsTotal === "number" ? this.diagnosis.rowsTotal : 0;
        },
        colsBefore: function () {
            if (this.mode === "existing" && this.serverDiagnostics && typeof this.serverDiagnostics.cols_total === "number") {
                return this.serverDiagnostics.cols_total;
            }
            var stats = this.diagStats;
            if (typeof stats.colsTotal === "number") {
                return stats.colsTotal;
            }
            return this.diagnosis && typeof this.diagnosis.colsTotal === "number" ? this.diagnosis.colsTotal : 0;
        },
        rowsAfter: function () {
            var stats = this.diagStats;
            var rawAfter = null;
            if (typeof stats.rowsAfter === "number") {
                rawAfter = stats.rowsAfter;
            } else if (this.diagnosis && this.diagnosis.matrixShapeAfter && typeof this.diagnosis.matrixShapeAfter.rows === "number") {
                rawAfter = this.diagnosis.matrixShapeAfter.rows;
            }
            if (rawAfter !== null) {
                if (this.mode === "existing" && this.serverDiagnostics && typeof this.serverDiagnostics.rows_total === "number" && !this.options.transpose) {
                    var sampleRows = typeof stats.sampleRows === "number"
                        ? stats.sampleRows
                        : (this.rawState && Array.isArray(this.rawState.rows) ? this.rawState.rows.length : rawAfter);
                    var delta = sampleRows - rawAfter;
                    return Math.max(0, this.serverDiagnostics.rows_total - Math.max(0, delta));
                }
                return rawAfter;
            }
            return this.options.transpose ? this.colsBefore : this.rowsBefore;
        },
        colsAfter: function () {
            var stats = this.diagStats;
            if (typeof stats.colsAfter === "number") {
                return stats.colsAfter;
            }
            if (this.diagnosis && this.diagnosis.matrixShapeAfter && typeof this.diagnosis.matrixShapeAfter.cols === "number") {
                return this.diagnosis.matrixShapeAfter.cols;
            }
            return this.options.transpose ? this.rowsBefore : this.colsBefore;
        },
        shapeChanged: function () {
            return this.rowsAfter !== this.rowsBefore || this.colsAfter !== this.colsBefore;
        },
        missingTokens: function () {
            return this.diagnosis && Array.isArray(this.diagnosis.missingTokens) ? this.diagnosis.missingTokens : [];
        },
        totalMissingTokens: function () {
            var sum = 0;
            for (var i = 0; i < this.missingTokens.length; i++) {
                sum += Number(this.missingTokens[i].count) || 0;
            }
            return sum;
        },
        convertingMissingTokens: function () {
            var sum = 0;
            for (var i = 0; i < this.missingTokens.length; i++) {
                if (this.missingTokens[i].willConvert) {
                    sum += Number(this.missingTokens[i].count) || 0;
                }
            }
            return sum;
        },
        rescuedNumericCount: function () {
            var stats = this.diagStats;
            if (typeof stats.rescuedNumericCols === "number") {
                return stats.rescuedNumericCols;
            }
            if (this.diagnosis && typeof this.diagnosis.rescuedNumericCount === "number") {
                return this.diagnosis.rescuedNumericCount;
            }
            var count = 0;
            for (var i = 0; i < this.columnDiagnostics.length; i++) {
                if (this.columnDiagnostics[i].rescuedNumeric) {
                    count++;
                }
            }
            return count;
        },
        blockingIssues: function () {
            return Array.isArray(this.diagIssues.blocking) ? this.diagIssues.blocking : [];
        },
        safeFixIssues: function () {
            return Array.isArray(this.diagIssues.safeFixes) ? this.diagIssues.safeFixes : [];
        },
        optionalFixIssues: function () {
            return Array.isArray(this.diagIssues.optionalFixes) ? this.diagIssues.optionalFixes : [];
        },
        advisoryIssues: function () {
            return Array.isArray(this.diagIssues.advisories) ? this.diagIssues.advisories : [];
        },
        hasSentinelOptionalIssue: function () {
            for (var i = 0; i < this.optionalFixIssues.length; i++) {
                if (this.optionalFixIssues[i] && this.optionalFixIssues[i].optionKey === "sentinel_values") {
                    return true;
                }
            }
            return false;
        },
        detectedSentinels: function () {
            return this.diagnosis && Array.isArray(this.diagnosis.detectedSentinels) ? this.diagnosis.detectedSentinels : [];
        },
        activeSentinelCount: function () {
            return Array.isArray(this.options.sentinel_values) ? this.options.sentinel_values.length : 0;
        },
        hasBlocking: function () {
            return Boolean(this.blockingIssues.length > 0 || (this.diagnosis && this.diagnosis.hasBlocking));
        },
        hasCensoredIssue: function () {
            var all = this.safeFixIssues.concat(this.optionalFixIssues).concat(this.advisoryIssues);
            for (var i = 0; i < all.length; i++) {
                if (this.isCensoredIssueItem(all[i])) {
                    return true;
                }
            }
            return false;
        },
        hasHighNaOptionalIssue: function () {
            for (var i = 0; i < this.optionalFixIssues.length; i++) {
                if (this.optionalFixIssues[i].optionKey === "drop_high_na_threshold") {
                    return true;
                }
            }
            return false;
        },
        hasAnyHighNaColumn: function () {
            for (var i = 0; i < this.columnDiagnostics.length; i++) {
                if (Number(this.columnDiagnostics[i].naAfterPct) > 50 || Number(this.columnDiagnostics[i].naBeforePct) > 50) {
                    return true;
                }
            }
            return false;
        },
        hasOptionalSection: function () {
            return (
                this.optionalFixIssues.length > 0 ||
                this.detectedSentinels.length > 0 ||
                this.hasAnyHighNaColumn
            );
        },
        unlistedManualOptions: function () {
            var present = {};
            var lists = [this.safeFixIssues, this.optionalFixIssues];
            for (var l = 0; l < lists.length; l++) {
                for (var i = 0; i < lists[l].length; i++) {
                    if (lists[l][i].optionKey) {
                        present[lists[l][i].optionKey] = true;
                    }
                }
            }
            var out = [];
            for (var j = 0; j < MANUAL_OPTIONAL_KEYS.length; j++) {
                var key = MANUAL_OPTIONAL_KEYS[j];
                if (!present[key]) {
                    out.push({
                        key: key,
                        label: this.$t("components.DataIntakeDoctorDialog.manual_options." + key),
                        help: FIX_HELP_KEYS[key] ? this.$t(FIX_HELP_KEYS[key]) : "",
                    });
                }
            }
            return out;
        },
        activeFixCount: function () {
            var count = 0;
            for (var i = 0; i < this.safeFixIssues.length; i++) {
                var sf = this.safeFixIssues[i];
                if (!this.isIssueToggleable(sf) || this.options[sf.optionKey]) {
                    count++;
                }
            }
            for (var j = 0; j < this.optionalFixIssues.length; j++) {
                if (this.isOptionalIssueActive(this.optionalFixIssues[j])) {
                    count++;
                }
            }
            if (!this.hasSentinelOptionalIssue && this.activeSentinelCount > 0) {
                count++;
            }
            if (!this.hasHighNaOptionalIssue && Number(this.options.drop_high_na_threshold) > 0) {
                count++;
            }
            if (!this.hasCensoredIssue && this.options.censored_policy && this.options.censored_policy !== "keep") {
                count++;
            }
            for (var k = 0; k < this.unlistedManualOptions.length; k++) {
                if (this.options[this.unlistedManualOptions[k].key]) {
                    count++;
                }
            }
            return count;
        },
        hasActiveChanges: function () {
            return (
                this.activeFixCount > 0 ||
                this.isExcel ||
                this.shapeChanged ||
                this.previewChangedRowCount > 0 ||
                !this.isSkipRowsAuto ||
                (this.options.delimiter !== this.autoDelimiterValue && this.options.delimiter !== ",")
            );
        },
        mlRecommendations: function () {
            return this.diagnosis && this.diagnosis.mlRecommendations && typeof this.diagnosis.mlRecommendations === "object"
                ? this.diagnosis.mlRecommendations
                : { methods: [], details: [], notes: [], assayCues: [] };
        },
        mlMethods: function () {
            return Array.isArray(this.mlRecommendations.methods) ? this.mlRecommendations.methods : [];
        },
        mlDetails: function () {
            if (Array.isArray(this.mlRecommendations.details)) {
                return this.mlRecommendations.details;
            }
            if (Array.isArray(this.mlRecommendations.reasons)) {
                return this.mlRecommendations.reasons;
            }
            return [];
        },
        mlAssayCues: function () {
            if (Array.isArray(this.mlRecommendations.assayCues)) {
                return this.mlRecommendations.assayCues;
            }
            var preset = this.mlRecommendations.suggestedPreset;
            if (preset && typeof preset === "object" && preset.label) {
                return [
                    {
                        key: preset.key || "suggested",
                        label: preset.label,
                        methods: Array.isArray(preset.methods) ? preset.methods : [],
                        reason: preset.tooltip || preset.reason || "",
                    },
                ];
            }
            return [];
        },
        combinedAdvisories: function () {
            var list = [];
            var notes = Array.isArray(this.mlRecommendations.notes) ? this.mlRecommendations.notes : [];
            for (var i = 0; i < notes.length; i++) {
                var n = notes[i];
                if (!n) {
                    continue;
                }
                var sev = String(n.severity || "info").toLowerCase();
                var noteTitle = n.title;
                if (!noteTitle && n.type) {
                    var noteTypeKey = "components.DataIntakeDoctorDialog.advisor.note_types." + String(n.type);
                    if (this.$te && this.$te(noteTypeKey)) {
                        noteTitle = this.$t(noteTypeKey);
                    } else {
                        var pretty = String(n.type).replace(/_/g, " ");
                        noteTitle = pretty.charAt(0).toUpperCase() + pretty.slice(1);
                    }
                }
                list.push({
                    tone: sev === "warning" || sev === "warn" || sev === "error" ? "warning" : "info",
                    title: noteTitle || this.$t("components.DataIntakeDoctorDialog.advisor.statistical_note_fallback"),
                    text: n.text || n.message || "",
                    examples: [],
                    notAutoEdited: false,
                });
            }
            for (var j = 0; j < this.advisoryIssues.length; j++) {
                var adv = this.advisoryIssues[j];
                if (!adv) {
                    continue;
                }
                var idLower = String(adv.id || "").toLowerCase();
                var titleLower = String(adv.title || "").toLowerCase();
                var isGeneDate = idLower.indexOf("gene") !== -1 || titleLower.indexOf("date") !== -1;
                list.push({
                    tone: isGeneDate || adv.severity === "warning" ? "warning" : "info",
                    title: adv.title || this.$t("components.DataIntakeDoctorDialog.advisor.advisory_fallback"),
                    text: adv.plainWhy || adv.recommendation || "",
                    examples: this.issueExamples(adv).length > 0 ? this.issueExamples(adv) : this.issueColumns(adv),
                    notAutoEdited: isGeneDate,
                });
            }
            return list;
        },
        hasAdvisorContent: function () {
            return (
                this.mlMethods.length > 0 ||
                this.mlAssayCues.length > 0 ||
                this.mlDetails.length > 0 ||
                this.combinedAdvisories.length > 0
            );
        },
        previewColumnMeta: function () {
            if (!this.preview) {
                return [];
            }
            var rawCols = Array.isArray(this.preview.columnMeta)
                ? this.preview.columnMeta
                : (Array.isArray(this.preview.columns) ? this.preview.columns : []);
            return rawCols.map(function (c) {
                if (!c || typeof c !== "object") {
                    return { origName: "", cleanedName: "", rawType: "text", cleanedType: "text", rescuedNumeric: false, dropped: false, dropReason: "" };
                }
                var orig = typeof c.origName !== "undefined" ? c.origName : (typeof c.originalName !== "undefined" ? c.originalName : c.cleanedName);
                return Object.assign({}, c, {
                    origName: orig === null || typeof orig === "undefined" ? "" : String(orig),
                    cleanedName: c.cleanedName === null || typeof c.cleanedName === "undefined" ? "" : String(c.cleanedName),
                });
            });
        },
        previewRows: function () {
            return this.preview && Array.isArray(this.preview.rows) ? this.preview.rows : [];
        },
        previewTotalRows: function () {
            if (this.preview && typeof this.preview.totalPreviewRows === "number") {
                return this.preview.totalPreviewRows;
            }
            if (this.preview && typeof this.preview.shownRows === "number") {
                return this.preview.shownRows;
            }
            return this.previewRows.length;
        },
        previewChangedRowCount: function () {
            if (this.preview && typeof this.preview.changedRowCount === "number") {
                return this.preview.changedRowCount;
            }
            var count = 0;
            for (var i = 0; i < this.previewRows.length; i++) {
                if (this.previewRows[i] && (this.previewRows[i].hasChanges || this.previewRows[i].dropped)) {
                    count++;
                }
            }
            return count;
        },
        displayedPreviewRows: function () {
            if (!this.showChangedRowsOnly) {
                return this.previewRows;
            }
            return this.previewRows.filter(function (row) {
                return row && (row.hasChanges || row.dropped);
            });
        },
        columnDiagnostics: function () {
            return this.diagnosis && Array.isArray(this.diagnosis.columnDiagnostics) ? this.diagnosis.columnDiagnostics : [];
        },
        columnFilterOptions: function () {
            var cols = this.columnDiagnostics;
            var withIssues = 0;
            var rescued = 0;
            var textMixed = 0;
            for (var i = 0; i < cols.length; i++) {
                var c = cols[i];
                if (Array.isArray(c.issues) && c.issues.length > 0) {
                    withIssues++;
                }
                if (c.rescuedNumeric) {
                    rescued++;
                }
                if (!this.isNumericType(c.cleanedType || c.rawType) || String(c.rawType || "").toLowerCase() === "mixed") {
                    textMixed++;
                }
            }
            return [
                { key: "all", label: this.$t("components.DataIntakeDoctorDialog.breakdown.filter_all"), count: cols.length },
                { key: "issues", label: this.$t("components.DataIntakeDoctorDialog.breakdown.filter_issues"), count: withIssues },
                { key: "rescued", label: this.$t("components.DataIntakeDoctorDialog.breakdown.filter_rescued"), count: rescued },
                { key: "text", label: this.$t("components.DataIntakeDoctorDialog.breakdown.filter_text"), count: textMixed },
            ];
        },
        filteredColumns: function () {
            var self = this;
            var q = String(this.columnSearch || "").trim().toLowerCase();
            return this.columnDiagnostics.filter(function (c) {
                if (self.columnFilter === "issues" && (!Array.isArray(c.issues) || c.issues.length === 0)) {
                    return false;
                }
                if (self.columnFilter === "rescued" && !c.rescuedNumeric) {
                    return false;
                }
                if (self.columnFilter === "text" && self.isNumericType(c.cleanedType || c.rawType) && String(c.rawType || "").toLowerCase() !== "mixed") {
                    return false;
                }
                if (q) {
                    var n1 = String(c.originalName || "").toLowerCase();
                    var n2 = String(c.cleanedName || "").toLowerCase();
                    if (n1.indexOf(q) === -1 && n2.indexOf(q) === -1) {
                        return false;
                    }
                }
                return true;
            });
        },
        totalColumnPages: function () {
            return Math.max(1, Math.ceil(this.filteredColumns.length / this.columnPageSize));
        },
        paginatedColumns: function () {
            var start = (this.columnPage - 1) * this.columnPageSize;
            return this.filteredColumns.slice(start, start + this.columnPageSize);
        },
        columnPageStart: function () {
            if (this.filteredColumns.length === 0) {
                return 0;
            }
            return (this.columnPage - 1) * this.columnPageSize + 1;
        },
        columnPageEnd: function () {
            return Math.min(this.filteredColumns.length, this.columnPage * this.columnPageSize);
        },
        downloadCsvDisabledReason: function () {
            if (!this.diagnosis) {
                return this.$t("components.DataIntakeDoctorDialog.disabled_reasons.inspect_first");
            }
            if (this.busy) {
                return this.$t("components.DataIntakeDoctorDialog.disabled_reasons.wait_processing");
            }
            if (this.isSampled) {
                return this.$t("components.DataIntakeDoctorDialog.disabled_reasons.sampled_download");
            }
            if (this.hasBlocking) {
                return this.$t("components.DataIntakeDoctorDialog.disabled_reasons.blocking_download");
            }
            return "";
        },
        uploadOriginalDisabledReason: function () {
            if (this.busy) {
                return this.$t("components.DataIntakeDoctorDialog.disabled_reasons.wait_processing");
            }
            if (this.isExcel) {
                return this.$t("components.DataIntakeDoctorDialog.disabled_reasons.excel_must_convert");
            }
            if ((this.hasBlocking || (this.diagnosis && this.diagnosis.canUploadOriginal === false)) && !this.isLargeUploadSample) {
                return this.$t("components.DataIntakeDoctorDialog.disabled_reasons.blocking_upload");
            }
            return "";
        },
        primaryDisabled: function () {
            if (this.busy || !this.diagnosis) {
                return true;
            }
            if (this.mode === "upload" && this.isLargeUploadSample) {
                return false;
            }
            return this.hasBlocking;
        },
        primaryButtonLabel: function () {
            if (this.mode === "existing") {
                return this.$t("components.DataIntakeDoctorDialog.footer.save_cleaned_copy");
            }
            if (this.isLargeUploadSample) {
                return this.$t("components.DataIntakeDoctorDialog.footer.upload_clean_server");
            }
            return this.hasActiveChanges
                ? this.$t("components.DataIntakeDoctorDialog.footer.apply_upload")
                : this.$t("components.DataIntakeDoctorDialog.footer.upload_csv");
        },
    },
    methods: {
        clearAsyncWork: function () {
            if (this._customNaTimer) {
                clearTimeout(this._customNaTimer);
                this._customNaTimer = null;
            }
            if (this._serverRescanTimer) {
                clearTimeout(this._serverRescanTimer);
                this._serverRescanTimer = null;
            }
            if (this._inspectCancelSource) {
                this._inspectCancelSource.cancel("Data Doctor closed or superseded");
                this._inspectCancelSource = null;
            }
        },
        resetUiState: function () {
            var defaults = cloneDoctorOptions();
            this.options = defaults;
            this.autoDelimiterValue = typeof defaults.delimiter === "string" ? defaults.delimiter : "auto";
            this.rawState = null;
            this.diagnosis = null;
            this.preview = null;
            this.serverDiagnostics = null;
            this.serverFilename = "";
            this.serverFilesize = 0;
            this.localFile = null;
            this.loading = false;
            this.sheetLoading = false;
            this.serverRescanning = false;
            this.exporting = false;
            this.loadError = "";
            this.actionError = this.externalError || "";
            this.selectedSheet = "";
            this.skipRowsModel = 0;
            this.isSkipRowsAuto = true;
            this.customNaInput = "";
            this.outputFilename = "";
            this.activeTab = "issues";
            this.showChangedRowsOnly = false;
            this.showMoreTransforms = false;
            this.expandedExamples = {};
            this.columnFilter = "all";
            this.columnSearch = "";
            this.columnPage = 1;
        },
        initializeSession: function () {
            this.clearAsyncWork();
            this.resetUiState();

            if (this.mode === "existing") {
                if (!this.workspaceFile || !(this.workspaceFile.id || this.workspaceFile.fileId)) {
                    this.loadError = this.$t("components.DataIntakeDoctorDialog.errors.no_workspace_file");
                    return;
                }
                var wsName = this.workspaceFile.basename || this.workspaceFile.name || "dataset.csv";
                this.serverFilename = wsName;
                this.outputFilename = buildDefaultOutputName(wsName, true);
                this.fetchServerInspection(false);
                return;
            }

            if (!this.initialResult) {
                this.loadError = this.$t("components.DataIntakeDoctorDialog.errors.no_initial_result");
                return;
            }
            if (this.initialResult.error) {
                this.localFile = this.initialResult.file || null;
                this.loadError = String(this.initialResult.error);
                return;
            }
            this.localFile = this.initialResult.file || null;
            this.rawState = this.initialResult.rawState || null;
            this.diagnosis = this.initialResult.diagnosis || null;
            this.preview = this.initialResult.preview || null;
            if (this.rawState && this.rawState.activeSheet) {
                this.selectedSheet = this.rawState.activeSheet;
            } else if (this.sheetNames.length > 0) {
                this.selectedSheet = this.sheetNames[0];
            }
            var initialSkip = this.detectedSkipRows > 0
                ? this.detectedSkipRows
                : (typeof this.diagStats.skipRows === "number" ? this.diagStats.skipRows : 0);
            this.skipRowsModel = Math.max(0, Math.min(50, initialSkip));
            this.isSkipRowsAuto = true;
            this.outputFilename = buildDefaultOutputName(this.displayFileName || "dataset.csv", true);
            this.seedDefaultExpandedExamples();
        },
        seedDefaultExpandedExamples: function () {
            var expanded = {};
            if (this.safeFixIssues.length > 0 && this.safeFixIssues.length <= 2) {
                for (var i = 0; i < this.safeFixIssues.length; i++) {
                    expanded[this.issueKey("safe", this.safeFixIssues[i], i)] = true;
                }
            }
            this.expandedExamples = expanded;
        },
        buildNormalizedOptions: function () {
            var copy = cloneDoctorOptions(this.options);
            return typeof normalizeDoctorOptions === "function" ? normalizeDoctorOptions(copy) : copy;
        },
        buildServerInspectOptions: function () {
            var opts = this.buildNormalizedOptions();
            var payload = {
                delimiter: opts.delimiter,
                custom_na_tokens: opts.custom_na_tokens,
            };
            if (!this.isSkipRowsAuto) {
                payload.skip_rows = this.skipRowsModel;
            }
            return payload;
        },
        fetchServerInspection: function (isRescan) {
            var fileId = this.workspaceFile ? (this.workspaceFile.id || this.workspaceFile.fileId) : null;
            if (!fileId) {
                return;
            }
            if (this._inspectCancelSource) {
                this._inspectCancelSource.cancel("Superseded file inspect request");
                this._inspectCancelSource = null;
            }
            var source = axios.CancelToken.source();
            this._inspectCancelSource = source;
            var seq = (this._inspectSeq || 0) + 1;
            this._inspectSeq = seq;

            if (isRescan) {
                this.serverRescanning = true;
            } else {
                this.loading = true;
            }
            this.loadError = "";
            this.actionError = "";

            var self = this;
            inspectWorkspaceFile(fileId, this.buildServerInspectOptions(), {
                cancelToken: source.token,
                silentError: true,
            })
                .then(function (response) {
                    if (seq !== self._inspectSeq) {
                        return;
                    }
                    self._inspectCancelSource = null;
                    var data = response && response.data ? response.data : null;
                    if (!data || data.success !== true) {
                        var errMsg = data && data.message
                            ? (Array.isArray(data.message) ? data.message.join("; ") : String(data.message))
                            : self.$t("components.DataIntakeDoctorDialog.errors.server_inspect_failed");
                        if (isRescan) {
                            self.actionError = errMsg;
                        } else {
                            self.loadError = errMsg;
                        }
                        self.loading = false;
                        self.serverRescanning = false;
                        return;
                    }

                    self.serverFilename = data.filename || self.serverFilename;
                    self.serverFilesize = Number(data.filesize) || 0;
                    self.serverDiagnostics = data.diagnostics && typeof data.diagnostics === "object" ? data.diagnostics : null;
                    if (!self.outputFilename && self.serverFilename) {
                        self.outputFilename = buildDefaultOutputName(self.serverFilename, true);
                    }

                    var sampleObj = data.sample && typeof data.sample === "object" ? data.sample : {};
                    var sampleHeaders = Array.isArray(sampleObj.headers) ? sampleObj.headers : [];
                    var sampleRows = Array.isArray(sampleObj.rows) ? sampleObj.rows : [];
                    var built = createRawStateFromSample(
                        self.serverFilename,
                        self.serverFilesize,
                        sampleHeaders,
                        sampleRows,
                        self.serverDiagnostics,
                        self.buildNormalizedOptions()
                    );
                    if (built && built.rawState) {
                        self.rawState = built.rawState;
                        self.diagnosis = self.mergeServerDiagnostics(built.diagnosis);
                        self.preview = built.preview || null;
                    } else {
                        self.rawState = built;
                        self.runLocalReanalyze();
                    }

                    if (self.isSkipRowsAuto && self.serverDiagnostics && typeof self.serverDiagnostics.detected_skip_rows === "number") {
                        self.skipRowsModel = Math.max(0, Math.min(50, self.serverDiagnostics.detected_skip_rows));
                    } else if (self.isSkipRowsAuto) {
                        self.skipRowsModel = Math.max(0, Math.min(50, self.detectedSkipRows));
                    }

                    if (!isRescan) {
                        self.seedDefaultExpandedExamples();
                    }
                    self.loading = false;
                    self.serverRescanning = false;
                })
                .catch(function (error) {
                    if (axios.isCancel(error)) {
                        return;
                    }
                    if (seq !== self._inspectSeq) {
                        return;
                    }
                    self._inspectCancelSource = null;
                    var msg = self.$t("components.DataIntakeDoctorDialog.errors.server_inspect_request_failed");
                    if (error && error.response && error.response.data && error.response.data.message) {
                        var rm = error.response.data.message;
                        msg = Array.isArray(rm) ? rm.join("; ") : String(rm);
                    }
                    if (isRescan) {
                        self.actionError = msg;
                    } else {
                        self.loadError = msg;
                    }
                    self.loading = false;
                    self.serverRescanning = false;
                });
        },
        mergeServerDiagnostics: function (diag) {
            if (!diag || this.mode !== "existing" || !this.serverDiagnostics) {
                return diag;
            }
            var sd = this.serverDiagnostics;
            var merged = Object.assign({}, diag);
            var stats = Object.assign({}, diag.stats && typeof diag.stats === "object" ? diag.stats : {});
            if (sd.encoding && (!stats.encoding || String(stats.encoding).toUpperCase() === "UTF-8")) {
                stats.encoding = sd.encoding;
            }
            if (typeof sd.has_bom === "boolean") {
                stats.hasBom = Boolean(stats.hasBom || sd.has_bom);
            }
            if (sd.line_endings && (!stats.lineEndings || String(stats.lineEndings).toUpperCase() === "LF")) {
                stats.lineEndings = sd.line_endings;
            }
            if (sd.detected_delimiter && !stats.detectedDelimiter) {
                stats.detectedDelimiter = sd.detected_delimiter;
            }
            if (typeof sd.detected_skip_rows === "number" && sd.detected_skip_rows > 0 && !stats.detectedSkipRows) {
                stats.detectedSkipRows = sd.detected_skip_rows;
            }
            if (typeof sd.rows_total === "number" && sd.rows_total > (stats.rowsTotal || 0)) {
                stats.rowsTotal = sd.rows_total;
            }
            if (typeof sd.cols_total === "number" && sd.cols_total > (stats.colsTotal || 0)) {
                stats.colsTotal = sd.cols_total;
            }
            merged.stats = stats;
            return merged;
        },
        runLocalReanalyze: function () {
            if (!this.rawState) {
                return;
            }
            this.actionError = "";
            try {
                var opts = this.buildNormalizedOptions();
                var res = reanalyzeRawState(this.rawState, opts);
                if (res) {
                    if (res.rawState) {
                        this.rawState = res.rawState;
                    }
                    this.diagnosis = this.mergeServerDiagnostics(res.diagnosis);
                    this.preview = res.preview || null;
                }
                if (this.columnPage > this.totalColumnPages) {
                    this.columnPage = 1;
                }
            } catch (err) {
                this.actionError = err && err.message ? err.message : this.$t("components.DataIntakeDoctorDialog.errors.reanalyze_failed");
            }
        },
        scheduleServerRescan: function () {
            if (this.mode !== "existing") {
                return;
            }
            if (this._serverRescanTimer) {
                clearTimeout(this._serverRescanTimer);
            }
            var self = this;
            this._serverRescanTimer = setTimeout(function () {
                self._serverRescanTimer = null;
                self.fetchServerInspection(true);
            }, 350);
        },
        triggerServerInspectNow: function () {
            if (this.mode !== "existing") {
                return;
            }
            if (this._serverRescanTimer) {
                clearTimeout(this._serverRescanTimer);
                this._serverRescanTimer = null;
            }
            this.fetchServerInspection(Boolean(this.diagnosis));
        },
        handleOptionChanged: function () {
            this.runLocalReanalyze();
        },
        handleParsingOptionChange: function () {
            if (this.mode === "existing") {
                this.scheduleServerRescan();
            } else {
                this.runLocalReanalyze();
                if (this.isSkipRowsAuto) {
                    this.skipRowsModel = Math.max(0, Math.min(50, this.detectedSkipRows));
                }
            }
        },
        handleSkipRowsChange: function (val) {
            var num = parseInt(val, 10);
            if (!isFinite(num) || num < 0) {
                num = 0;
            }
            if (num > 50) {
                num = 50;
            }
            this.skipRowsModel = num;
            this.isSkipRowsAuto = false;
            this.options.skip_rows = num;
            if (this.mode === "existing") {
                this.scheduleServerRescan();
            } else {
                this.runLocalReanalyze();
            }
        },
        handleCustomNaInput: function () {
            if (this._customNaTimer) {
                clearTimeout(this._customNaTimer);
            }
            var self = this;
            this._customNaTimer = setTimeout(function () {
                self._customNaTimer = null;
                self.options.custom_na_tokens = parseCustomTokens(self.customNaInput);
                self.runLocalReanalyze();
                if (self.mode === "existing") {
                    self.scheduleServerRescan();
                }
            }, 250);
        },
        handleSheetChange: function (sheetName) {
            if (!this.rawState || !sheetName) {
                return;
            }
            var seq = (this._sheetSeq || 0) + 1;
            this._sheetSeq = seq;
            this.sheetLoading = true;
            this.actionError = "";
            var self = this;
            var opts = this.buildNormalizedOptions();
            Promise.resolve(loadExcelSheet(this.rawState, sheetName, opts))
                .then(function (res) {
                    if (seq !== self._sheetSeq) {
                        return;
                    }
                    if (res && res.rawState) {
                        self.rawState = res.rawState;
                        self.diagnosis = res.diagnosis || null;
                        self.preview = res.preview || null;
                    } else if (res) {
                        self.rawState = res;
                        self.runLocalReanalyze();
                    }
                    self.selectedSheet = sheetName;
                    if (self.isSkipRowsAuto) {
                        self.skipRowsModel = Math.max(0, Math.min(50, self.detectedSkipRows));
                    }
                    self.seedDefaultExpandedExamples();
                    self.sheetLoading = false;
                })
                .catch(function (err) {
                    if (seq !== self._sheetSeq) {
                        return;
                    }
                    self.actionError = err && err.message ? err.message : self.$t("components.DataIntakeDoctorDialog.errors.sheet_load_failed");
                    self.sheetLoading = false;
                });
        },
        selectAllSafeFixes: function () {
            for (var i = 0; i < this.safeFixIssues.length; i++) {
                var key = this.safeFixIssues[i].optionKey;
                if (key && this.hasBooleanOption(key)) {
                    this.options[key] = true;
                }
            }
            this.runLocalReanalyze();
        },
        resetDefaultOptions: function () {
            var fresh = cloneDoctorOptions();
            var keepDelim = this.options.delimiter;
            var keepSkip = this.options.skip_rows;
            fresh.delimiter = keepDelim;
            fresh.skip_rows = keepSkip;
            fresh.custom_na_tokens = parseCustomTokens(this.customNaInput);
            this.options = fresh;
            this.runLocalReanalyze();
        },
        isSentinelSelected: function (value) {
            var list = Array.isArray(this.options.sentinel_values) ? this.options.sentinel_values : [];
            var target = String(value);
            for (var i = 0; i < list.length; i++) {
                if (String(list[i]) === target) {
                    return true;
                }
            }
            return false;
        },
        toggleSentinelValue: function (value, checked) {
            var list = Array.isArray(this.options.sentinel_values) ? this.options.sentinel_values.slice() : [];
            var target = String(value);
            var next = list.filter(function (v) {
                return String(v) !== target;
            });
            if (checked) {
                var num = Number(value);
                next.push(isFinite(num) ? num : value);
            }
            this.options.sentinel_values = next;
            this.runLocalReanalyze();
        },
        hasBooleanOption: function (key) {
            return BOOLEAN_OPTION_KEYS.indexOf(key) !== -1;
        },
        isIssueToggleable: function (issue) {
            return Boolean(issue && issue.optionKey && this.hasBooleanOption(issue.optionKey));
        },
        isCensoredIssueItem: function (issue) {
            if (!issue) {
                return false;
            }
            return issue.optionKey === "censored_policy" || String(issue.id || "").toLowerCase().indexOf("censor") !== -1;
        },
        isOptionalIssueActive: function (issue) {
            if (!issue) {
                return false;
            }
            if (this.isIssueToggleable(issue)) {
                return Boolean(this.options[issue.optionKey]);
            }
            if (this.isCensoredIssueItem(issue)) {
                return Boolean(this.options.censored_policy && this.options.censored_policy !== "keep");
            }
            if (issue.optionKey === "sentinel_values") {
                return this.activeSentinelCount > 0;
            }
            if (issue.optionKey === "drop_high_na_threshold") {
                return Number(this.options.drop_high_na_threshold) > 0;
            }
            return false;
        },
        issueKey: function (prefix, issue, idx) {
            return prefix + "_" + (issue && issue.id ? issue.id : idx);
        },
        isExamplesExpanded: function (key) {
            return Boolean(this.expandedExamples[key]);
        },
        toggleExamples: function (key) {
            var next = Object.assign({}, this.expandedExamples);
            next[key] = !next[key];
            this.expandedExamples = next;
        },
        issueColumns: function (issue) {
            return issue && Array.isArray(issue.columns) ? issue.columns : [];
        },
        issueExamples: function (issue) {
            return issue && Array.isArray(issue.examples) ? issue.examples : [];
        },
        getLabelMergePairs: function (issue) {
            if (!issue || !issue.detailMap) {
                return [];
            }
            var pairs = [];
            if (Array.isArray(issue.detailMap)) {
                for (var a = 0; a < issue.detailMap.length; a++) {
                    var item = issue.detailMap[a];
                    if (item && typeof item === "object" && typeof item.from !== "undefined" && typeof item.to !== "undefined") {
                        pairs.push({
                            from: String(item.from),
                            to: String(item.to),
                            column: item.column ? String(item.column) : "",
                        });
                    }
                }
                return pairs;
            }
            if (typeof issue.detailMap !== "object") {
                return [];
            }
            var keys = Object.keys(issue.detailMap);
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                var val = issue.detailMap[k];
                if (val && typeof val === "object" && !Array.isArray(val)) {
                    var subKeys = Object.keys(val);
                    for (var j = 0; j < subKeys.length; j++) {
                        pairs.push({ from: subKeys[j], to: String(val[subKeys[j]]) });
                    }
                } else {
                    pairs.push({ from: k, to: String(val) });
                }
            }
            return pairs;
        },
        getFixHelpText: function (issue) {
            if (!issue || typeof issue !== "object") {
                return "";
            }
            var lookup = (issue.optionKey && FIX_HELP_KEYS[issue.optionKey]) || (issue.id && FIX_HELP_KEYS[issue.id]) || "";
            return lookup ? this.$t(lookup) : "";
        },
        formatByteSize: function (bytes) {
            var n = Number(bytes);
            if (!isFinite(n) || n <= 0) {
                return "";
            }
            if (n < 1024) {
                return this.$t("components.DataIntakeDoctorDialog.units.bytes", { value: n });
            }
            if (n < 1024 * 1024) {
                return this.$t("components.DataIntakeDoctorDialog.units.kilobytes", { value: (n / 1024).toFixed(1) });
            }
            return this.$t("components.DataIntakeDoctorDialog.units.megabytes", { value: (n / (1024 * 1024)).toFixed(1) });
        },
        formatTokenCategory: function (category) {
            var code = String(category || "missing");
            var key = "components.DataIntakeDoctorDialog.breakdown.token_categories." + code;
            if (this.$te && this.$te(key)) {
                return this.$t(key);
            }
            return code.replace(/_/g, " ");
        },
        formatDropReason: function (reason) {
            if (!reason) {
                return "";
            }
            var code = String(reason);
            var key = "components.DataIntakeDoctorDialog.preview.drop_reasons." + code;
            if (this.$te && this.$te(key)) {
                return this.$t(key);
            }
            return code.replace(/_/g, " ");
        },
        formatColumnIssue: function (iss) {
            var raw = typeof iss === "string" ? iss : (iss && (iss.label || iss.title || iss.id) ? String(iss.label || iss.title || iss.id) : "");
            if (!raw) {
                return "";
            }
            if (raw.indexOf("unit:") === 0) {
                return this.$t("components.DataIntakeDoctorDialog.breakdown.column_issues.unit", { unit: raw.slice(5) });
            }
            var key = "components.DataIntakeDoctorDialog.breakdown.column_issues." + raw;
            if (this.$te && this.$te(key)) {
                return this.$t(key);
            }
            var pretty = raw.replace(/_/g, " ");
            return pretty.charAt(0).toUpperCase() + pretty.slice(1);
        },
        formatExample: function (ex) {
            if (ex === null || typeof ex === "undefined") {
                return "";
            }
            if (typeof ex === "string" || typeof ex === "number") {
                return String(ex);
            }
            var parts = [];
            if (typeof ex.row !== "undefined") {
                parts.push(this.$t("components.DataIntakeDoctorDialog.examples.row", { row: ex.row }));
            } else if (typeof ex.line !== "undefined") {
                parts.push(this.$t("components.DataIntakeDoctorDialog.examples.line", { line: ex.line }));
            }
            if (ex.column || ex.col) {
                parts.push(String(ex.column || ex.col));
            }
            var prefix = parts.length > 0 ? parts.join(" \u00b7 ") + ": " : "";
            if (typeof ex.before !== "undefined" && typeof ex.after !== "undefined") {
                return prefix + '"' + ex.before + '" \u2192 ' + ex.after;
            }
            if (typeof ex.raw !== "undefined") {
                return prefix + '"' + ex.raw + '"';
            }
            if (typeof ex.text !== "undefined") {
                return prefix + String(ex.text);
            }
            return prefix + JSON.stringify(ex);
        },
        getSheetOptionLabel: function (sheetName) {
            var meta = this.rawState && this.rawState.sheetMeta ? this.rawState.sheetMeta : null;
            var info = null;
            if (Array.isArray(meta)) {
                for (var i = 0; i < meta.length; i++) {
                    if (meta[i] && meta[i].name === sheetName) {
                        info = meta[i];
                        break;
                    }
                }
            } else if (meta && typeof meta === "object" && meta[sheetName]) {
                info = meta[sheetName];
            }
            if (info && typeof info.rows === "number" && typeof info.cols === "number") {
                return sheetName + " (" + info.rows + "\u00d7" + info.cols + ")";
            }
            return sheetName;
        },
        getMethodReason: function (method) {
            for (var i = 0; i < this.mlDetails.length; i++) {
                if (this.mlDetails[i] && this.mlDetails[i].method === method) {
                    return this.mlDetails[i].reason || "";
                }
            }
            return "";
        },
        getScoreTone: function (score) {
            if (score >= 80) {
                return "emerald";
            }
            if (score >= 50) {
                return "amber";
            }
            return "rose";
        },
        isNumericType: function (typeStr) {
            var t = String(typeStr || "").toLowerCase();
            return t === "numeric" || t === "number" || t === "integer" || t === "int" || t === "float" || t === "double";
        },
        shortTypeLabel: function (typeStr) {
            var t = String(typeStr || "").toLowerCase();
            if (t === "numeric" || t === "number" || t === "float" || t === "double") {
                return this.$t("components.DataIntakeDoctorDialog.types.num");
            }
            if (t === "integer" || t === "int") {
                return this.$t("components.DataIntakeDoctorDialog.types.int");
            }
            if (t === "boolean" || t === "bool" || t === "logical") {
                return this.$t("components.DataIntakeDoctorDialog.types.bool");
            }
            if (t === "empty") {
                return this.$t("components.DataIntakeDoctorDialog.types.empty");
            }
            if (t === "mixed") {
                return this.$t("components.DataIntakeDoctorDialog.types.mixed");
            }
            if (t === "categorical" || t === "factor") {
                return this.$t("components.DataIntakeDoctorDialog.types.cat");
            }
            return this.$t("components.DataIntakeDoctorDialog.types.text");
        },
        formatCount: function (val) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "0";
            }
            return n.toLocaleString();
        },
        formatPct: function (val) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "0.0%";
            }
            return n.toFixed(1) + "%";
        },
        formatCompactNum: function (val) {
            var n = Number(val);
            if (!isFinite(n)) {
                return "";
            }
            if (Math.abs(n) >= 10000 || (Math.abs(n) > 0 && Math.abs(n) < 0.01)) {
                return n.toExponential(2);
            }
            return Number(n.toFixed(3)).toString();
        },
        formatColumnRange: function (col) {
            if (!col) {
                return "\u2014";
            }
            if (this.isNumericType(col.cleanedType || col.rawType) && typeof col.min === "number" && typeof col.max === "number" && isFinite(col.min) && isFinite(col.max)) {
                return this.formatCompactNum(col.min) + " \u2013 " + this.formatCompactNum(col.max);
            }
            if (typeof col.uniqueCount === "number" && isFinite(col.uniqueCount)) {
                return this.$t("components.DataIntakeDoctorDialog.breakdown.unique_count", { count: this.formatCount(col.uniqueCount) });
            }
            return "\u2014";
        },
        formatCellDisplay: function (val) {
            if (val === null || typeof val === "undefined" || val === "") {
                return "\u2205";
            }
            var s = String(val);
            return s.length > 48 ? s.slice(0, 45) + "\u2026" : s;
        },
        formatTokenDisplay: function (token) {
            if (token === "") {
                return this.$t("components.DataIntakeDoctorDialog.breakdown.empty_token");
            }
            return String(token);
        },
        setColumnFilter: function (key) {
            this.columnFilter = key;
            this.columnPage = 1;
        },
        handleDownloadCsv: function () {
            if (this.downloadCsvDisabledReason) {
                return;
            }
            this.exporting = true;
            this.actionError = "";
            try {
                var opts = this.buildNormalizedOptions();
                var outName = ensureCsvExtension(this.outputFilename, this.displayFileName);
                var cleaned = applyCleaningToRawState(this.rawState, opts);
                if (cleaned && typeof cleaned.csvText === "string") {
                    triggerTextDownload(outName, cleaned.csvText, "text/csv;charset=utf-8");
                    this.exporting = false;
                    return;
                }
                var fileObj = createCleanedCsvFile(cleaned.headers || [], cleaned.rows || [], outName);
                var reader = new FileReader();
                var self = this;
                reader.onload = function () {
                    triggerTextDownload(outName, String(reader.result || ""), "text/csv;charset=utf-8");
                    self.exporting = false;
                };
                reader.onerror = function () {
                    self.actionError = self.$t("components.DataIntakeDoctorDialog.errors.serialize_csv_failed");
                    self.exporting = false;
                };
                reader.readAsText(fileObj);
            } catch (err) {
                this.actionError = err && err.message ? err.message : this.$t("components.DataIntakeDoctorDialog.errors.generate_csv_failed");
                this.exporting = false;
            }
        },
        handleDownloadReport: function () {
            if (!this.diagnosis) {
                return;
            }
            try {
                var opts = this.buildNormalizedOptions();
                var outName = ensureCsvExtension(this.outputFilename, this.displayFileName);
                var summary = (this.diagnosis && this.diagnosis.summary)
                    ? this.diagnosis.summary
                    : (this.preview && this.preview.summary ? this.preview.summary : {});
                var report = buildCleaningAuditReport(this.displayFileName, outName, this.diagnosis, summary, opts);
                var reportName = outName.replace(/\.csv$/i, "") + "_cleaning_report.txt";
                triggerTextDownload(reportName, report, "text/plain;charset=utf-8");
            } catch (err) {
                this.actionError = err && err.message ? err.message : this.$t("components.DataIntakeDoctorDialog.errors.generate_report_failed");
            }
        },
        handleBeforeClose: function (done) {
            if (this.saving) {
                return;
            }
            this.$emit("cancel");
            done();
        },
        handleCancel: function () {
            if (this.saving) {
                return;
            }
            this.$emit("cancel");
            this.$emit("update:visible", false);
        },
        handleDialogClosed: function () {
            this.clearAsyncWork();
        },
        handleUploadOriginal: function () {
            if (this.uploadOriginalDisabledReason) {
                return;
            }
            this.$emit("upload-original", {
                originalFile: this.localFile,
                diagnosis: this.diagnosis,
            });
        },
        handlePrimarySubmit: function () {
            if (this.primaryDisabled) {
                return;
            }
            var opts = this.buildNormalizedOptions();
            var outName = ensureCsvExtension(this.outputFilename, this.displayFileName);
            this.outputFilename = outName;
            this.actionError = "";

            if (this.mode === "existing") {
                this.$emit("apply-clean-existing", {
                    fileId: this.workspaceFile.id || this.workspaceFile.fileId,
                    outputName: outName,
                    options: opts,
                    diagnosis: this.diagnosis,
                });
                return;
            }

            if (this.isLargeUploadSample) {
                this.$emit("apply-upload-server", {
                    originalFile: this.localFile,
                    outputName: outName,
                    options: opts,
                    diagnosis: this.diagnosis,
                });
                return;
            }

            this.exporting = true;
            try {
                var cleaned = applyCleaningToRawState(this.rawState, opts);
                var cleanedFile = createCleanedCsvFile(cleaned.headers || [], cleaned.rows || [], outName);
                var summary = cleaned && cleaned.summary
                    ? cleaned.summary
                    : (this.diagnosis && this.diagnosis.summary ? this.diagnosis.summary : {});
                var finalDiag = cleaned && cleaned.diagnosis ? cleaned.diagnosis : this.diagnosis;
                this.exporting = false;
                this.$emit("apply-upload", {
                    file: cleanedFile,
                    originalFile: this.localFile,
                    outputName: outName,
                    options: opts,
                    summary: summary,
                    diagnosis: finalDiag,
                });
            } catch (err) {
                this.exporting = false;
                this.actionError = err && err.message ? err.message : this.$t("components.DataIntakeDoctorDialog.errors.build_csv_failed");
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss">
.pandora-data-doctor-dialog {
    max-width: 1180px;
    border-radius: 14px;
    overflow: hidden;
    margin-bottom: 3vh !important;
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.22);

    *,
    *::before,
    *::after {
        box-sizing: border-box;
    }

    .tabular-num {
        font-variant-numeric: tabular-nums;
    }

    .el-dialog__header {
        padding: 14px 44px 13px 18px;
        background: #ffffff;
        border-bottom: 1px solid #e2e8f0;
    }

    .el-dialog__headerbtn {
        top: 15px;
        right: 16px;
        font-size: 18px;
    }

    .el-dialog__body {
        padding: 14px 18px 16px;
        background: #ffffff;
        max-height: 76vh;
        overflow-y: auto;
        overflow-x: hidden;
    }

    .el-dialog__footer {
        padding: 11px 18px 14px;
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
    }

    /* Header */
    .doctor-header-main {
        display: flex;
        align-items: flex-start;
        gap: 11px;
        min-width: 0;
    }

    .doctor-header-badge {
        flex: 0 0 auto;
        width: 34px;
        height: 34px;
        border-radius: 9px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #2563eb;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 17px;
        margin-top: 1px;
    }

    .doctor-header-text {
        min-width: 0;
        flex: 1 1 auto;
    }

    .doctor-title-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
    }

    .doctor-title {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.25;
        letter-spacing: -0.01em;
    }

    .doctor-queue-pill {
        display: inline-flex;
        align-items: center;
        padding: 1px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        background: #0f172a;
        color: #f8fafc;
    }

    .doctor-mode-pill {
        display: inline-flex;
        align-items: center;
        padding: 1px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #047857;
    }

    .doctor-subtitle-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        margin-top: 3px;
        min-width: 0;
    }

    .doctor-filename {
        font-size: 12.5px;
        font-weight: 500;
        color: #475569;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-width: 420px;
    }

    .doctor-format-chips {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 4px;
    }

    .doctor-fmt-chip {
        display: inline-flex;
        align-items: center;
        padding: 1px 6px;
        border-radius: 5px;
        font-size: 10.5px;
        font-weight: 700;
        letter-spacing: 0.01em;
        background: #f1f5f9;
        color: #334155;
        border: 1px solid #e2e8f0;

        &.is-indigo {
            background: #eef2ff;
            color: #4338ca;
            border-color: #c7d2fe;
        }
        &.is-blue {
            background: #eff6ff;
            color: #1d4ed8;
            border-color: #bfdbfe;
        }
        &.is-amber {
            background: #fffbeb;
            color: #b45309;
            border-color: #fde68a;
        }
    }

    /* State cards */
    .doctor-state-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 48px 20px;
        border-radius: 12px;
        border: 1px dashed #cbd5e1;
        background: #f8fafc;
        gap: 8px;

        &.is-error {
            background: #fff1f2;
            border-color: #fecdd3;
        }

        .doctor-state-spinner,
        .doctor-state-icon {
            font-size: 28px;
            color: #2563eb;
        }

        &.is-error .doctor-state-icon {
            color: #e11d48;
        }

        .doctor-state-title {
            font-size: 15px;
            font-weight: 700;
            color: #0f172a;
        }

        .doctor-state-desc {
            font-size: 13px;
            color: #475569;
            max-width: 480px;
            line-height: 1.5;
        }

        .doctor-state-actions {
            margin-top: 6px;
        }
    }

    .doctor-content {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
    }

    /* Info / error banners */
    .doctor-banner {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 9px 12px;
        border-radius: 9px;
        font-size: 12.5px;
        line-height: 1.45;
        border: 1px solid #e2e8f0;

        &.is-info {
            background: #eff6ff;
            border-color: #bfdbfe;
            color: #1e40af;
        }

        &.is-neutral {
            background: #f8fafc;
            border-color: #e2e8f0;
            color: #475569;
        }

        &.is-error {
            background: #fff1f2;
            border-color: #fecdd3;
            color: #9f1239;
        }

        .doctor-banner-icon {
            font-size: 15px;
            margin-top: 1px;
            flex: 0 0 auto;
        }

        .doctor-banner-text {
            flex: 1 1 auto;
            min-width: 0;
            word-break: break-word;
        }

        .doctor-banner-close {
            flex: 0 0 auto;
            background: transparent;
            border: 0;
            color: inherit;
            cursor: pointer;
            padding: 0 2px;
            font-size: 14px;
            opacity: 0.75;

            &:hover {
                opacity: 1;
            }
        }
    }

    /* Hero strip */
    .doctor-hero {
        display: grid;
        grid-template-columns: minmax(230px, 275px) minmax(0, 1fr);
        gap: 10px;
        min-width: 0;
    }

    .doctor-score-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 13px;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
        background: #f8fafc;
        min-width: 0;

        &.tone-emerald {
            background: #f0fdf4;
            border-color: #bbf7d0;
        }
        &.tone-amber {
            background: #fffbeb;
            border-color: #fde68a;
        }
        &.tone-rose {
            background: #fff1f2;
            border-color: #fecdd3;
        }
    }

    .doctor-score-ring {
        flex: 0 0 auto;
        width: 56px;
        height: 56px;
        border-radius: 999px;
        background: #ffffff;
        border: 4px solid #cbd5e1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        line-height: 1;

        &.tone-emerald {
            border-color: #059669;
            .score-num { color: #047857; }
        }
        &.tone-amber {
            border-color: #d97706;
            .score-num { color: #b45309; }
        }
        &.tone-rose {
            border-color: #e11d48;
            .score-num { color: #be123c; }
        }

        .score-num {
            font-size: 18px;
            font-weight: 800;
            letter-spacing: -0.02em;
        }

        .score-denom {
            font-size: 9.5px;
            font-weight: 600;
            color: #64748b;
            margin-top: 1px;
        }
    }

    .doctor-score-meta {
        min-width: 0;
        flex: 1 1 auto;

        .score-label {
            font-size: 13.5px;
            font-weight: 700;
            color: #0f172a;
            line-height: 1.2;
        }

        .score-progression {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 4px;
            margin-top: 4px;
            font-size: 12px;
            font-weight: 700;
            color: #0f172a;
        }

        .score-before-pill {
            padding: 0 5px;
            border-radius: 4px;
            font-size: 11px;
            background: #e2e8f0;
            color: #334155;

            &.tone-rose { background: #ffe4e6; color: #be123c; }
            &.tone-amber { background: #fef3c7; color: #b45309; }
            &.tone-emerald { background: #d1fae5; color: #047857; }
        }

        .score-arrow {
            color: #64748b;
        }

        .score-delta {
            font-size: 10.5px;
            padding: 0 5px;
            border-radius: 999px;

            &.is-up {
                background: #d1fae5;
                color: #047857;
            }
            &.is-down {
                background: #ffe4e6;
                color: #be123c;
            }
        }

        .score-caption {
            margin-top: 2px;
            font-size: 11px;
            color: #64748b;
        }
    }

    .doctor-kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
        min-width: 0;
    }

    .doctor-kpi-card {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
        background: #ffffff;
        display: flex;
        flex-direction: column;
        justify-content: center;
        min-width: 0;

        .kpi-label {
            font-size: 11px;
            font-weight: 600;
            color: #64748b;
            text-transform: uppercase;
            letter-spacing: 0.03em;
        }

        .kpi-value {
            margin-top: 3px;
            font-size: 17px;
            font-weight: 800;
            color: #0f172a;
            line-height: 1.2;
            letter-spacing: -0.015em;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;

            &.is-emerald { color: #047857; }
            &.is-amber { color: #b45309; }
            &.is-rose { color: #be123c; }
            &.is-blue { color: #1d4ed8; }
        }

        .kpi-sub {
            margin-top: 2px;
            font-size: 11px;
            color: #64748b;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;

            &.is-changed { color: #2563eb; font-weight: 600; }
            &.is-emerald { color: #059669; font-weight: 600; }
        }
    }

    /* Parsing controls strip */
    .doctor-controls-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 8px 12px;
        padding: 10px 12px;
        border-radius: 10px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        min-width: 0;
    }

    .doctor-ctrl {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
        flex: 0 0 auto;

        &.is-grow {
            flex: 1 1 180px;
        }

        &.is-attention {
            .doctor-ctrl-label {
                color: #92400e;
            }
            .el-input__inner {
                border-color: #f59e0b;
                background-color: #fffbeb;
            }
        }

        &.doctor-ctrl-action {
            margin-left: auto;
        }

        .doctor-ctrl-label {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            font-size: 11px;
            font-weight: 600;
            color: #475569;
            margin: 0;
        }

        .ctrl-auto-tag {
            padding: 0 5px;
            border-radius: 999px;
            font-size: 9.5px;
            font-weight: 700;
            background: #dbeafe;
            color: #1d4ed8;
            text-transform: uppercase;
        }

        .ctrl-attention-dot {
            width: 7px;
            height: 7px;
            border-radius: 999px;
            background: #f59e0b;
            display: inline-block;
        }

        .doctor-ctrl-input {
            &.is-xs { width: 88px; }
            &.is-md { width: 186px; }
            &.is-lg { width: 192px; }
            &.is-full { width: 100%; }
        }
    }

    /* Tabs */
    .doctor-tabs {
        min-width: 0;

        .el-tabs__header {
            margin-bottom: 12px;
        }

        .el-tabs__nav-wrap {
            overflow-x: auto;
        }

        .el-tabs__item {
            font-weight: 600;
            font-size: 13px;
            color: #475569;
            height: 36px;
            line-height: 36px;

            &.is-active {
                color: #2563eb;
            }
        }

        .el-tabs__active-bar {
            background-color: #2563eb;
        }
    }

    .doctor-tab-label {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }

    .tab-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;
        line-height: 1;

        &.is-rose { background: #ffe4e6; color: #be123c; }
        &.is-blue { background: #dbeafe; color: #1d4ed8; }
        &.is-emerald { background: #d1fae5; color: #047857; }
    }

    .doctor-tab-pane-body {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-width: 0;
    }

    /* Sections & issue cards */
    .doctor-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
    }

    .doctor-section-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 4px 10px;
    }

    .doctor-section-title {
        margin: 0;
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        display: inline-flex;
        align-items: center;
        gap: 6px;

        &.is-rose { color: #be123c; }
        &.is-safe { color: #047857; }
        &.is-optional { color: #92400e; }
    }

    .doctor-section-hint {
        font-size: 11.5px;
        color: #64748b;
    }

    .doctor-section-links {
        display: inline-flex;
        align-items: center;
        gap: 4px;

        .el-button--text {
            padding: 0 2px;
            font-size: 12px;
            font-weight: 600;
        }

        .link-sep {
            color: #cbd5e1;
        }
    }

    .doctor-issue-list {
        display: flex;
        flex-direction: column;
        gap: 7px;
    }

    .doctor-issue-card {
        border: 1px solid #e2e8f0;
        border-left-width: 3px;
        border-radius: 9px;
        padding: 10px 12px;
        background: #ffffff;
        transition: border-color 0.15s ease, background-color 0.15s ease;

        &.is-blocking {
            border-color: #fecdd3;
            border-left-color: #e11d48;
            background: #fff1f2;
        }

        &.is-safe {
            border-left-color: #059669;

            &.is-unchecked {
                border-left-color: #cbd5e1;
                background: #f8fafc;
            }
        }

        &.is-optional {
            border-left-color: #cbd5e1;
            background: #fcfcfd;

            &.is-enabled {
                border-color: #bfdbfe;
                border-left-color: #2563eb;
                background: #f8fbff;
            }
        }
    }

    .issue-card-top {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        min-width: 0;
    }

    .issue-control-slot {
        flex: 0 0 auto;
        padding-top: 1px;
        min-width: 18px;
        display: flex;
        justify-content: center;
    }

    .issue-status-icon {
        flex: 0 0 auto;
        font-size: 16px;
        margin-top: 1px;
        &.is-rose { color: #e11d48; }
    }

    .issue-auto-badge {
        display: inline-flex;
        align-items: center;
        padding: 1px 6px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        background: #d1fae5;
        color: #047857;
    }

    .issue-inline-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #d97706;
        margin-top: 5px;
    }

    .issue-card-main {
        flex: 1 1 auto;
        min-width: 0;
    }

    .issue-title-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .issue-title {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
        line-height: 1.3;
    }

    .issue-count-pill {
        display: inline-flex;
        align-items: center;
        padding: 0 7px;
        height: 18px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;

        &.is-rose { background: #ffe4e6; color: #be123c; }
        &.is-blue { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
        &.is-amber { background: #fef3c7; color: #92400e; }
    }

    .issue-shape-pill {
        display: inline-flex;
        align-items: center;
        padding: 1px 7px;
        border-radius: 5px;
        font-size: 11px;
        font-weight: 700;
        background: #eef2ff;
        color: #4338ca;
        border: 1px solid #c7d2fe;
    }

    .issue-desc {
        margin: 3px 0 0;
        font-size: 12.25px;
        line-height: 1.45;
        color: #475569;
        word-break: break-word;
    }

    .issue-rec {
        margin: 3px 0 0;
        font-size: 12px;
        line-height: 1.4;
        color: #334155;
    }

    .issue-inline-control {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 7px;

        .inline-ctrl-label {
            font-size: 12px;
            font-weight: 600;
            color: #334155;
        }
    }

    .issue-col-tags,
    .issue-merge-chips {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
        margin-top: 6px;
    }

    .issue-col-pill {
        display: inline-flex;
        align-items: center;
        padding: 1px 6px;
        border-radius: 5px;
        font-size: 11px;
        font-weight: 500;
        background: #f1f5f9;
        color: #334155;
        border: 1px solid #e2e8f0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .issue-col-more {
        font-size: 11px;
        font-weight: 600;
        color: #64748b;
    }

    .merge-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border-radius: 6px;
        font-size: 11px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

        .merge-from {
            color: #b45309;
            text-decoration: line-through;
        }

        .merge-to {
            color: #047857;
            font-weight: 700;
        }
    }

    .issue-examples-wrap {
        margin-top: 6px;
    }

    .issue-examples-toggle {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 0;
        border: 0;
        background: transparent;
        font-size: 11.5px;
        font-weight: 600;
        color: #2563eb;
        cursor: pointer;

        &:hover {
            color: #1d4ed8;
            text-decoration: underline;
        }
    }

    .issue-examples-box {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-top: 5px;
    }

    .issue-example-chip {
        max-width: 100%;
        padding: 2px 7px;
        border-radius: 5px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        font-size: 11px;
        color: #1e293b;
        overflow-x: auto;

        code {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 11px;
            white-space: nowrap;
        }
    }

    .sentinel-checkbox-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 7px;
    }

    .sentinel-pill-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 9px;
        border-radius: 7px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        margin: 0;

        &.is-checked {
            border-color: #2563eb;
            background: #eff6ff;
        }

        .sentinel-code {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-weight: 700;
            color: #0f172a;
        }

        .sentinel-meta {
            font-size: 11px;
            color: #64748b;
            margin-left: 2px;
        }

        .sentinel-cols {
            font-size: 11px;
            color: #64748b;
        }
    }

    /* Clean card */
    .doctor-clean-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 16px;
        border-radius: 10px;
        background: #ecfdf5;
        border: 1px solid #a7f3d0;

        .clean-icon {
            font-size: 26px;
            color: #059669;
            flex: 0 0 auto;
        }

        .clean-title {
            font-size: 14px;
            font-weight: 700;
            color: #065f46;
        }

        .clean-desc {
            margin-top: 2px;
            font-size: 12.5px;
            color: #047857;
        }
    }

    /* More transforms disclosure */
    .doctor-more-transforms {
        border-top: 1px dashed #e2e8f0;
        padding-top: 8px;
    }

    .more-transforms-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 0;
        border: 0;
        background: transparent;
        font-size: 12px;
        font-weight: 600;
        color: #475569;
        cursor: pointer;

        &:hover {
            color: #0f172a;
        }
    }

    .more-transforms-panel {
        margin-top: 8px;
        padding: 10px 12px;
        border-radius: 8px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
        gap: 8px 12px;
        align-items: center;

        .manual-opt-item {
            margin: 0;
            font-weight: 500;
        }

        .manual-opt-select {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 12px;
            color: #334155;

            .el-select {
                width: 135px;
            }
        }
    }

    /* Advisor panel */
    .doctor-advisor-card {
        padding: 12px 14px;
        border-radius: 10px;
        background: #f5f7ff;
        border: 1px solid #c7d2fe;
        display: flex;
        flex-direction: column;
        gap: 9px;
    }

    .advisor-head {
        display: flex;
        align-items: flex-start;
        gap: 9px;
    }

    .advisor-badge {
        flex: 0 0 auto;
        width: 28px;
        height: 28px;
        border-radius: 7px;
        background: #e0e7ff;
        color: #4338ca;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
    }

    .advisor-title {
        margin: 0;
        font-size: 13px;
        font-weight: 700;
        color: #1e1b4b;
    }

    .advisor-sub {
        margin: 1px 0 0;
        font-size: 11.5px;
        color: #4338ca;
    }

    .advisor-methods-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;

        .advisor-row-label {
            font-size: 11.5px;
            font-weight: 600;
            color: #3730a3;
        }
    }

    .advisor-chips {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 5px;
    }

    .advisor-method-chip {
        padding: 2px 7px;
        border-radius: 5px;
        background: #ffffff;
        border: 1px solid #a5b4fc;
        color: #3730a3;
        font-size: 11.5px;
        font-weight: 700;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        cursor: default;
    }

    .advisor-assay-chip {
        padding: 2px 8px;
        border-radius: 999px;
        background: #e0e7ff;
        color: #312e81;
        font-size: 11px;
        font-weight: 600;
    }

    .advisor-detail-list {
        margin: 0;
        padding-left: 18px;
        font-size: 12px;
        color: #312e81;
        line-height: 1.45;
        display: flex;
        flex-direction: column;
        gap: 3px;

        .detail-code {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-weight: 700;
            margin-right: 4px;
        }
    }

    .advisor-notes-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .advisor-note-item {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 12px;
        line-height: 1.4;
        background: #ffffff;
        border: 1px solid #c7d2fe;
        color: #312e81;

        &.is-warning {
            background: #fffbeb;
            border-color: #fde68a;
            color: #92400e;
        }

        > i {
            margin-top: 2px;
            flex: 0 0 auto;
        }
    }

    .advisor-note-body {
        min-width: 0;
        flex: 1 1 auto;
    }

    .advisor-note-title-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .advisory-only-tag {
        padding: 0 6px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        background: #fef3c7;
        border: 1px solid #fcd34d;
        color: #92400e;
    }

    .advisor-note-text {
        margin-top: 2px;
    }

    /* Before -> After Preview Tab */
    .preview-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
    }

    .preview-legend {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
    }

    .legend-chip {
        padding: 1px 7px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 600;
        border: 1px solid transparent;

        &.is-changed {
            background: #ecfdf5;
            color: #047857;
            border-color: #a7f3d0;
        }
        &.is-na {
            background: #eff6ff;
            color: #1d4ed8;
            border-color: #bfdbfe;
        }
        &.is-unresolved {
            background: #fff1f2;
            color: #be123c;
            border-color: #fecdd3;
        }
        &.is-dropped {
            background: #f1f5f9;
            color: #64748b;
            border-color: #cbd5e1;
            text-decoration: line-through;
        }
    }

    .preview-cap-note {
        font-size: 11.5px;
        color: #64748b;
    }

    .preview-empty-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 36px 16px;
        border-radius: 10px;
        border: 1px dashed #cbd5e1;
        background: #f8fafc;
        color: #475569;
        font-size: 13px;
        text-align: center;

        i {
            font-size: 22px;
            color: #64748b;
        }
    }

    .doctor-preview-scroll {
        width: 100%;
        max-width: 100%;
        max-height: 410px;
        overflow: auto;
        border: 1px solid #e2e8f0;
        border-radius: 9px;
        background: #ffffff;
        -webkit-overflow-scrolling: touch;
    }

    .doctor-diff-table {
        border-collapse: separate;
        border-spacing: 0;
        width: max-content;
        min-width: 100%;
        font-size: 12px;

        th,
        td {
            padding: 6px 9px;
            border-right: 1px solid #e2e8f0;
            border-bottom: 1px solid #e2e8f0;
            white-space: nowrap;
            vertical-align: middle;
            text-align: left;
            max-width: 240px;
        }

        thead th {
            position: sticky;
            top: 0;
            z-index: 3;
            background: #f8fafc;
            border-bottom: 1px solid #cbd5e1;
            vertical-align: top;

            &.is-col-dropped {
                background: #f1f5f9;
                opacity: 0.72;
            }
            &.is-col-rescued {
                background: #f0fdf4;
            }
        }

        .col-rownum {
            position: sticky;
            left: 0;
            z-index: 2;
            width: 44px;
            min-width: 44px;
            text-align: center;
            background: #f8fafc;
            color: #64748b;
            font-weight: 600;
            border-right: 1px solid #cbd5e1;

            &.is-corner {
                z-index: 4;
            }
        }

        .pv-th-inner {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 2px;
        }

        .pv-col-name {
            font-weight: 700;
            color: #0f172a;
            max-width: 190px;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .pv-col-orig {
            font-size: 10.5px;
            font-weight: 400;
            color: #b45309;
            text-decoration: line-through;
            max-width: 190px;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        tbody tr.is-row-dropped td {
            background: #f8fafc;
            color: #94a3b8;
            text-decoration: line-through;
        }

        .row-drop-dot {
            color: #e11d48;
            font-weight: 800;
            margin-left: 2px;
        }

        td.is-cell-changed {
            background: #f0fdf4;
        }

        td.is-cell-na {
            background: #eff6ff;
        }

        td.is-cell-unresolved {
            background: #fff1f2;
        }

        td.is-cell-dropped {
            background: #f1f5f9;
            color: #94a3b8;
        }

        .diff-old {
            color: #b45309;
            text-decoration: line-through;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 11.5px;
        }

        .diff-arrow {
            color: #64748b;
            margin: 0 4px;
            font-size: 11px;
        }

        .diff-new {
            font-weight: 700;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 11.5px;

            &.is-changed { color: #047857; }
            &.is-na { color: #1d4ed8; }
        }

        .diff-unresolved {
            display: inline-flex;
            align-items: center;
            gap: 3px;
            padding: 0 5px;
            border-radius: 4px;
            background: #ffe4e6;
            color: #be123c;
            font-weight: 600;
            font-size: 11.5px;
        }

        .diff-dropped {
            text-decoration: line-through;
            color: #94a3b8;
        }
    }

    .pv-type-chip {
        display: inline-flex;
        align-items: center;
        padding: 0 5px;
        border-radius: 4px;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.5;

        &.is-num {
            background: #eff6ff;
            color: #1d4ed8;
            border: 1px solid #bfdbfe;
        }
        &.is-text {
            background: #f1f5f9;
            color: #475569;
            border: 1px solid #e2e8f0;
        }
        &.is-rescued {
            background: #d1fae5;
            color: #047857;
            border: 1px solid #6ee7b7;
        }
        &.is-dropped {
            background: #e2e8f0;
            color: #475569;
        }
    }

    /* Breakdown Tab */
    .breakdown-empty-note {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 10px 12px;
        border-radius: 8px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        font-size: 12.5px;
        color: #475569;

        i { color: #059669; }
    }

    .doctor-mini-table-wrap,
    .doctor-el-table-wrap {
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }

    .doctor-mini-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;

        th,
        td {
            padding: 7px 10px;
            border-bottom: 1px solid #e2e8f0;
            text-align: left;

            &.is-right {
                text-align: right;
            }
        }

        thead th {
            background: #f8fafc;
            font-weight: 700;
            color: #334155;
            font-size: 11.5px;
            white-space: nowrap;
        }

        tbody tr:last-child td {
            border-bottom: 0;
        }

        .token-chip {
            padding: 1px 6px;
            border-radius: 4px;
            background: #f1f5f9;
            border: 1px solid #cbd5e1;
            color: #0f172a;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 11.5px;
        }

        .token-cat {
            text-transform: capitalize;
            color: #475569;
        }

        .token-cols {
            color: #475569;
            min-width: 140px;
        }
    }

    .status-pill {
        display: inline-flex;
        align-items: center;
        padding: 1px 7px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;

        &.is-emerald {
            background: #d1fae5;
            color: #047857;
        }
        &.is-muted {
            background: #f1f5f9;
            color: #64748b;
        }
    }

    .col-explorer-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .col-filter-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
    }

    .col-filter-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 9px;
        border-radius: 999px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #475569;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;

        &:hover {
            border-color: #93c5fd;
            color: #1d4ed8;
        }

        &.is-active {
            background: #eff6ff;
            border-color: #2563eb;
            color: #1d4ed8;
        }

        .pill-count {
            font-size: 10.5px;
            opacity: 0.85;
        }
    }

    .col-search-input {
        width: 210px;
        max-width: 100%;
    }

    .cd-name-cell {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 3px 6px;
    }

    .cd-clean-name {
        font-weight: 600;
        color: #0f172a;
        word-break: break-word;
    }

    .cd-orig-name {
        font-size: 10.5px;
        color: #b45309;
        text-decoration: line-through;
    }

    .cd-unit-pill {
        padding: 0 5px;
        border-radius: 4px;
        font-size: 10px;
        background: #eef2ff;
        color: #4338ca;
    }

    .cd-na-old {
        color: #94a3b8;
        text-decoration: line-through;
    }

    .cd-issues-wrap {
        display: flex;
        flex-wrap: wrap;
        gap: 3px;
    }

    .cd-issue-chip {
        padding: 0 6px;
        border-radius: 4px;
        font-size: 10.5px;
        background: #fef3c7;
        color: #92400e;
        border: 1px solid #fde68a;
    }

    .cd-clean-tag {
        font-size: 11px;
        font-weight: 600;
        color: #059669;
    }

    .col-pager {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
        color: #475569;

        .col-pager-btns {
            display: inline-flex;
            align-items: center;
            gap: 8px;
        }

        .col-pager-num {
            font-weight: 600;
        }
    }

    /* Footer */
    .doctor-footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px 12px;
        text-align: left;
    }

    .doctor-footer-left,
    .doctor-footer-right {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-width: 0;

        .el-button {
            margin-left: 0 !important;
        }
    }

    .doctor-output-field {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;

        .output-label {
            font-size: 12px;
            font-weight: 600;
            color: #475569;
            white-space: nowrap;
            margin: 0;
        }

        .output-input {
            width: 245px;
            max-width: 100%;
        }
    }

    .doctor-export-btns {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
    }

    .btn-tooltip-wrap {
        display: inline-flex;
    }
}

@media (max-width: 960px) {
    .pandora-data-doctor-dialog {
        .doctor-hero {
            grid-template-columns: 1fr;
        }
        .doctor-kpi-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }
}

@media (max-width: 640px) {
    .pandora-data-doctor-dialog {
        width: 96% !important;
        max-width: 96vw;
        border-radius: 10px;

        .el-dialog__header {
            padding: 12px 38px 10px 12px;
        }

        .el-dialog__body {
            padding: 10px 12px 14px;
            max-height: 74vh;
        }

        .el-dialog__footer {
            padding: 10px 12px 12px;
        }

        .doctor-title {
            font-size: 14.5px;
        }

        .doctor-filename {
            max-width: 100%;
        }

        .doctor-controls-bar {
            padding: 9px 10px;
            gap: 8px;
        }

        .doctor-ctrl {
            flex: 1 1 calc(50% - 4px);

            &.is-grow,
            &.doctor-ctrl-action {
                flex: 1 1 100%;
                margin-left: 0;
            }

            .doctor-ctrl-input {
                &.is-xs,
                &.is-md,
                &.is-lg,
                &.is-full {
                    width: 100%;
                }
            }
        }

        .col-search-input {
            width: 100%;
        }

        .doctor-footer {
            flex-direction: column;
            align-items: stretch;
        }

        .doctor-footer-left,
        .doctor-footer-right {
            width: 100%;
            flex-direction: column;
            align-items: stretch;
        }

        .doctor-output-field {
            width: 100%;
            flex-direction: column;
            align-items: stretch;
            gap: 3px;

            .output-input {
                width: 100%;
            }
        }

        .doctor-export-btns {
            width: 100%;

            .btn-tooltip-wrap,
            > .el-button {
                flex: 1 1 calc(50% - 3px);
            }

            .btn-tooltip-wrap .el-button {
                width: 100%;
            }
        }

        .doctor-footer-right {
            .btn-tooltip-wrap,
            > .el-button {
                width: 100%;
            }

            .btn-tooltip-wrap .el-button {
                width: 100%;
            }
        }
    }
}
</style>
