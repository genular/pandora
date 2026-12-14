<template>
    <div class="app-container">
        <div v-if="missingFileId !== null" class="analysis-missing-file">
            <el-alert
                type="warning"
                show-icon
                :closable="false"
                :title="$t('views.apps.supervised_learning.analysis.index.missing_file.title')"
                :description="missingFileMessage"
            ></el-alert>
            <div class="analysis-missing-file-actions">
                <el-button type="primary" size="small" icon="el-icon-folder-opened" @click="goToWorkspace">
                    {{ $t("views.apps.supervised_learning.analysis.index.missing_file.go_to_workspace") }}
                </el-button>
            </div>
        </div>
        <div
            v-else-if="hydratingCloneConfig"
            class="analysis-content-wrap"
            v-loading="true"
            :element-loading-text="$t('globals.page_loading')"
        ></div>
        <div v-else-if="cloneLoadError !== null" class="analysis-missing-file">
            <pandora-recovery-card
                :error="cloneLoadError"
                :context="cloneErrorContext"
                :dismissible="true"
                @action="handleCloneLoadErrorAction"
                @dismiss="dismissCloneLoadError"
            />
        </div>
        <div v-else-if="cloneSourceMissingConfig !== null" class="analysis-clone-missing-card">
            <el-alert
                type="warning"
                show-icon
                :closable="false"
                :title="$t('views.apps.supervised_learning.analysis.index.clone_missing.title', { id: cloneSourceMissingConfig.queueID || cloneSourceMissingConfig.queueId })"
                :description="$t('views.apps.supervised_learning.analysis.index.clone_missing.description', {
                    file: cloneMissingSourceFileLabel,
                    name: cloneSourceMissingConfig.queueName || ('#' + String(cloneSourceMissingConfig.queueID || cloneSourceMissingConfig.queueId))
                })"
            ></el-alert>
            <div class="clone-replacement-body">
                <label class="clone-replacement-label">
                    {{ $t("views.apps.supervised_learning.analysis.index.clone_missing.select_label") }}
                </label>
                <div v-if="loadingReplacementFiles" class="clone-replacement-loading">
                    <i class="el-icon-loading" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.supervised_learning.analysis.index.clone_missing.loading_files") }}</span>
                </div>
                <div v-else-if="replacementCsvFiles.length === 0" class="clone-replacement-empty">
                    <i class="el-icon-info" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.supervised_learning.analysis.index.clone_missing.no_csv_files") }}</span>
                </div>
                <el-select
                    v-else
                    v-model="selectedReplacementFileId"
                    filterable
                    size="small"
                    class="clone-replacement-select"
                    :placeholder="$t('views.apps.supervised_learning.analysis.index.clone_missing.select_placeholder')"
                >
                    <el-option
                        v-for="csvItem in replacementCsvFiles"
                        :key="'rep_csv_' + csvItem.id"
                        :value="csvItem.id"
                        :label="csvItem.basename"
                    >
                        <span class="clone-rep-opt-name">{{ csvItem.basename }}</span>
                        <span v-if="csvItem.metaSummary" class="clone-rep-opt-meta">{{ csvItem.metaSummary }}</span>
                    </el-option>
                </el-select>
                <div class="clone-replacement-actions">
                    <help-tooltip
                        :content="$t('views.apps.supervised_learning.analysis.index.clone_missing.apply_tooltip')"
                        :aria-label="$t('views.apps.supervised_learning.analysis.index.clone_missing.apply_button')"
                        placement="top"
                        :max-width="280"
                        :wrap-focusable="true"
                    >
                        <el-button
                            type="primary"
                            size="small"
                            icon="el-icon-check"
                            :disabled="!selectedReplacementFileId || loadingReplacementFiles"
                            @click="applyCloneReplacementFile"
                        >
                            {{ $t("views.apps.supervised_learning.analysis.index.clone_missing.apply_button") }}
                        </el-button>
                    </help-tooltip>
                    <el-button size="small" plain icon="el-icon-folder-opened" @click="goToWorkspace">
                        {{ $t("views.apps.supervised_learning.analysis.index.missing_file.go_to_workspace") }}
                    </el-button>
                    <el-button size="small" type="text" @click="dismissMissingClone">
                        {{ $t("views.apps.supervised_learning.analysis.index.clone_missing.dismiss_button") }}
                    </el-button>
                </div>
            </div>
        </div>
        <div
            v-else-if="hydratingFile && selectedFiles.length === 0"
            class="analysis-content-wrap"
            v-loading="true"
            :element-loading-text="$t('globals.page_loading')"
        ></div>
        <div
            v-else-if="selectedFiles.length > 0"
            class="analysis-content-wrap"
            v-loading="isLoading"
            :element-loading-text="$t('globals.page_loading')"
        >
            <div v-if="activeCloneBanner !== null" class="analysis-clone-banner" role="status" aria-live="polite">
                <div class="acb-main">
                    <span class="acb-icon" aria-hidden="true">
                        <i class="el-icon-document-copy"></i>
                    </span>
                    <div class="acb-copy">
                        <div class="acb-title-row">
                            <span class="acb-title">{{ cloneBannerTitle }}</span>
                            <span v-if="activeCloneBanner.suggestedFixSummary" class="acb-fix-pill">
                                <i class="el-icon-magic-stick" aria-hidden="true"></i>
                                <span>{{ $t("views.apps.supervised_learning.analysis.index.clone_banner.suggested_fix", { fix: activeCloneBanner.suggestedFixSummary }) }}</span>
                            </span>
                            <span v-if="activeCloneBanner.replacementFileName" class="acb-replacement-pill">
                                <i class="el-icon-files" aria-hidden="true"></i>
                                <span>{{ $t("views.apps.supervised_learning.analysis.index.clone_banner.replacement_file", { file: activeCloneBanner.replacementFileName }) }}</span>
                            </span>
                        </div>
                        <p v-if="activeCloneBanner.capNotice" class="acb-note">
                            <i class="el-icon-info" aria-hidden="true"></i>
                            <span>{{ activeCloneBanner.capNotice }}</span>
                        </p>
                        <p v-if="activeCloneBanner.unmappedColumns && activeCloneBanner.unmappedColumns.length > 0" class="acb-warn">
                            <i class="el-icon-warning-outline" aria-hidden="true"></i>
                            <span>{{ cloneBannerUnmappedText }}</span>
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    class="acb-dismiss"
                    :aria-label="$t('views.apps.supervised_learning.analysis.index.clone_banner.dismiss_aria')"
                    @click="activeCloneBanner = null"
                >
                    <i class="el-icon-close" aria-hidden="true"></i>
                </button>
            </div>
            <nav class="analysis-stepper" :aria-label="$t('views.apps.supervised_learning.analysis.index.stepper.aria_label')">
                <div
                    class="stepper-step"
                    :class="{ 'is-done': stepVariablesDone, 'is-active': !stepVariablesDone }"
                >
                    <span class="stepper-badge" aria-hidden="true">
                        <i v-if="stepVariablesDone" class="el-icon-check"></i>
                        <span v-else>1</span>
                    </span>
                    <span class="stepper-text">
                        <span class="stepper-label">{{ $t("views.apps.supervised_learning.analysis.index.stepper.configure_variables") }}</span>
                        <span v-if="stepVariablesDone" class="stepper-meta">
                            {{ $tc("views.apps.supervised_learning.analysis.index.stepper.outcomes_count", selectedOutcome.length, { count: selectedOutcome.length }) }}
                        </span>
                    </span>
                </div>
                <span class="stepper-connector" :class="{ 'is-done': stepVariablesDone }" aria-hidden="true"></span>
                <div
                    class="stepper-step"
                    :class="{ 'is-done': stepModelsDone, 'is-active': stepVariablesDone && !stepModelsDone }"
                >
                    <span class="stepper-badge" aria-hidden="true">
                        <i v-if="stepModelsDone" class="el-icon-check"></i>
                        <span v-else>2</span>
                    </span>
                    <span class="stepper-text">
                        <span class="stepper-label">{{ $t("views.apps.supervised_learning.analysis.index.stepper.choose_algorithms") }}</span>
                        <span v-if="stepModelsDone" class="stepper-meta">
                            {{ $t("views.apps.supervised_learning.analysis.index.stepper.selected_count", { count: selectedPackages.length }) }}
                        </span>
                    </span>
                </div>
                <span class="stepper-connector" :class="{ 'is-done': stepReadyToValidate }" aria-hidden="true"></span>
                <div
                    class="stepper-step"
                    :class="{ 'is-ready': stepReadyToValidate }"
                >
                    <span class="stepper-badge" aria-hidden="true">
                        <i v-if="stepReadyToValidate" class="el-icon-check"></i>
                        <span v-else>3</span>
                    </span>
                    <span class="stepper-text">
                        <span class="stepper-label">{{ $t("views.apps.supervised_learning.analysis.index.stepper.validate_and_queue") }}</span>
                        <span v-if="stepReadyToValidate" class="stepper-meta">{{ $t("views.apps.supervised_learning.analysis.index.stepper.ready") }}</span>
                    </span>
                </div>
            </nav>
            <file-details ref="fileDetails" :hydrating="isLoading || isHydratingSetup" @apply-preset-hint="handlePendingPresetHint"></file-details>
            <package-selection :preselectPackages="preselectPackages"></package-selection>
            <start-button @focus-outcome="handleFocusOutcome"></start-button>
        </div>
        <el-dialog
            :title="$t('views.apps.supervised_learning.analysis.index.dialog.title')"
            :visible.sync="errorDialogVisible"
            width="30%"
            center
            :close-on-click-modal="false"
            :close-on-press-escape="false"
            :show-close="false"
        >
            <span v-html="safeErrorDialogMessage"></span>
            <span slot="footer" class="dialog-footer">
                <template v-if="errorDialogType === 'server_error'">
                    <el-button @click="cancelInitFeatures">{{ $t("views.apps.supervised_learning.analysis.index.dialog.buttons.cancel") }}</el-button>
                    <el-button type="primary" @click="reinitializeInitFeatures">{{ $t("views.apps.supervised_learning.analysis.index.dialog.buttons.try_again") }}</el-button>
                </template>
                <template v-else-if="errorDialogType === 'general_error'">
                    <el-button @click="errorDialogVisible = false">{{ $t("views.apps.supervised_learning.analysis.index.dialog.buttons.select_another") }}</el-button>
                </template>
                <span v-else>{{ $t("views.apps.supervised_learning.analysis.index.dialog.messages.error_unknown") }}</span>
            </span>
        </el-dialog>
    </div>
</template>
<script>
import { createHashFromArrayID, normalizeArray, removeDuplicateObjectsByKey, orderBy } from "@/utils/helpers";
import { replaceRouteQuery, parsePositiveInt } from "@/utils/viewState";
import {
    readFilesInUserDirectory as ApiReadFilesInUserDirectory,
    fetchQueueConfig as ApiFetchQueueConfig
} from "@/api/backend";
import { getActivePersistenceUser, loadPredictiveDraft } from "@/utils/workspacePersistence";
import { FileDetails, PackageSelection, StartButton } from "./components";
import htmlentities from "@/utils/3rdparty/htmlentities";
import { sanitizeHtml } from "@/utils/sanitize";

var PENDING_OUTCOME_HINT_KEY = "pandora:pendingAnalysisOutcome";
var VALID_OUTCOME_MODES = { classification: true, regression: true, survival: true };
var VALID_IMBALANCE_MODES = { none: true, down: true, up: true, smote: true };
var VALID_BATCH_MODES = { none: true, eb_combat: true, location_only: true, ols_residualize: true, combat_plus_ols: true };

function buildSelectedFileRecord(file) {
    if (!file || typeof file !== "object") {
        return null;
    }
    var id = parsePositiveInt(
        typeof file.id !== "undefined"
            ? file.id
            : typeof file.file_id !== "undefined"
            ? file.file_id
            : file.fileId
    );
    var itemType = parseInt(file.item_type, 10) || 1;
    if (id === null || itemType === 3) {
        return null;
    }
    var rawExt = file.extension ? String(file.extension) : "";
    var cleanExt = rawExt.replace(/^\./, "") || "csv";
    var dispName =
        typeof file.display_filename === "string" && file.display_filename.trim() !== ""
            ? file.display_filename.trim()
            : typeof file.basename === "string" && file.basename.trim() !== ""
            ? file.basename.trim()
            : typeof file.filename === "string" && file.filename.trim() !== ""
            ? file.filename.trim()
            : "dataset_" + String(id);
    var fullName = dispName;
    if (cleanExt) {
        var dotExt = "." + cleanExt;
        if (dispName.toLowerCase().slice(-dotExt.length) !== dotExt.toLowerCase()) {
            fullName = dispName + dotExt;
        }
    }
    return {
        id: id,
        basename: fullName,
        extension: cleanExt,
        item_type: itemType,
    };
}

function buildLiveFeatureLookup(avail) {
    var byOrigExact = Object.create(null);
    var byOrigLower = Object.create(null);
    var byRemExact = Object.create(null);
    var byRemLower = Object.create(null);
    var list = Array.isArray(avail) ? avail : [];
    for (var i = 0; i < list.length; i++) {
        var f = list[i];
        if (!f || typeof f !== "object") {
            continue;
        }
        var orig = typeof f.original === "string" ? f.original.trim() : "";
        var rem = typeof f.remapped === "string" ? f.remapped.trim() : "";
        if (orig) {
            if (!byOrigExact[orig]) {
                byOrigExact[orig] = f;
            }
            var origL = orig.toLowerCase();
            if (!byOrigLower[origL]) {
                byOrigLower[origL] = f;
            }
        }
        if (rem) {
            if (!byRemExact[rem]) {
                byRemExact[rem] = f;
            }
            var remL = rem.toLowerCase();
            if (!byRemLower[remL]) {
                byRemLower[remL] = f;
            }
        }
    }
    return {
        byOrigExact: byOrigExact,
        byOrigLower: byOrigLower,
        byRemExact: byRemExact,
        byRemLower: byRemLower,
    };
}

function resolveFeatureEntry(entry, lookup) {
    if (entry === null || typeof entry === "undefined") {
        return { matched: null, skippedAll: false, displayName: "" };
    }
    var orig = "";
    var rem = "";
    if (typeof entry === "string") {
        orig = entry.trim();
        rem = orig;
    } else if (typeof entry === "object") {
        orig = typeof entry.original === "string" ? entry.original.trim() : "";
        rem = typeof entry.remapped === "string" ? entry.remapped.trim() : "";
    }
    if (!orig && !rem) {
        return { matched: null, skippedAll: false, displayName: "" };
    }
    if (rem.toUpperCase() === "ALL") {
        return { matched: null, skippedAll: true, displayName: "" };
    }
    var hit =
        (orig && lookup.byOrigExact[orig]) ||
        (orig && lookup.byOrigLower[orig.toLowerCase()]) ||
        (rem && lookup.byRemExact[rem]) ||
        (rem && lookup.byRemLower[rem.toLowerCase()]) ||
        (orig && lookup.byRemExact[orig]) ||
        (orig && lookup.byRemLower[orig.toLowerCase()]) ||
        (rem && lookup.byOrigExact[rem]) ||
        (rem && lookup.byOrigLower[rem.toLowerCase()]) ||
        null;
    return {
        matched: hit,
        skippedAll: false,
        displayName: orig || rem,
    };
}

function remapFeatureList(rawList, lookup, unmappedOut, unmappedSeen, maxItems) {
    var list = Array.isArray(rawList) ? rawList : rawList ? [rawList] : [];
    var out = [];
    var seenPos = Object.create(null);
    for (var i = 0; i < list.length; i++) {
        var res = resolveFeatureEntry(list[i], lookup);
        if (res.skippedAll) {
            continue;
        }
        if (res.matched) {
            var posKey = String(res.matched.position);
            if (!seenPos[posKey]) {
                seenPos[posKey] = true;
                out.push(res.matched);
                if (typeof maxItems === "number" && maxItems > 0 && out.length >= maxItems) {
                    break;
                }
            }
        } else if (res.displayName && Array.isArray(unmappedOut)) {
            var uKey = res.displayName.toLowerCase();
            if (!unmappedSeen[uKey]) {
                unmappedSeen[uKey] = true;
                unmappedOut.push(res.displayName);
            }
        }
    }
    return out;
}

function normalizePreProcessList(rawList, addList) {
    var base = Array.isArray(rawList) ? rawList : [];
    var extra = Array.isArray(addList) ? addList : [];
    var out = [];
    var seen = Object.create(null);
    var i;
    for (i = 0; i < base.length; i++) {
        var item = typeof base[i] === "string" ? base[i].trim() : "";
        if (item && !seen[item]) {
            seen[item] = true;
            out.push(item);
        }
    }
    for (i = 0; i < extra.length; i++) {
        var addItem = typeof extra[i] === "string" ? extra[i].trim() : "";
        if (!addItem) {
            continue;
        }
        if (addItem === "medianImpute") {
            out = out.filter(function (v) {
                return v !== "bagImpute" && v !== "knnImpute";
            });
            delete seen.bagImpute;
            delete seen.knnImpute;
        }
        if (!seen[addItem]) {
            seen[addItem] = true;
            out.push(addItem);
        }
    }
    return out;
}

function normalizeCvConfigSafe(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    var method = src.method === "cv" ? "cv" : "repeatedcv";
    var folds = Math.round(Number(src.folds));
    if (!isFinite(folds) || folds <= 0) {
        folds = 10;
    } else if (folds < 3) {
        folds = 3;
    } else if (folds > 10) {
        folds = 10;
    }
    var repeats = 1;
    if (method !== "cv") {
        repeats = Math.round(Number(src.repeats));
        if (!isFinite(repeats) || repeats <= 0) {
            repeats = 2;
        } else if (repeats > 5) {
            repeats = 5;
        }
    }
    return {
        method: method,
        folds: folds,
        repeats: repeats,
    };
}

function hasPendingOutcomeHintForFile(fileId) {
    if (!fileId) {
        return false;
    }
    try {
        var raw = window.sessionStorage.getItem(PENDING_OUTCOME_HINT_KEY);
        if (!raw) {
            return false;
        }
        var parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") {
            return false;
        }
        if (parsed.ts && Date.now() - Number(parsed.ts) > 60000) {
            return false;
        }
        return String(parsed.fileId) === String(fileId);
    } catch (e) {
        return false;
    }
}

function isCsvFileRecord(record) {
    if (!record) {
        return false;
    }
    var ext = String(record.extension || "").replace(/^\./, "").toLowerCase();
    if (ext === "csv") {
        return true;
    }
    return /\.csv$/i.test(String(record.basename || ""));
}

var HANDOFF_PRESET_IDS = {
    fast_baseline: ["rpart", "lda", "glmnet", "nb", "rf"],
    interpretable: ["glm", "glmnet", "bayesglm", "lda", "rpart", "C5.0"],
    tree_boosting: ["rf", "ranger", "xgbTree", "gbm", "C5.0", "rpart"],
};

function checkPkgBoolFlag(val) {
    return val === true || val === 1 || val === "1";
}

function computePackageDisabled(pkg, outcomeMode, uniqueCount) {
    if (!pkg || typeof pkg !== "object") {
        return true;
    }
    var mode = outcomeMode ? String(outcomeMode).toLowerCase() : "classification";
    if (mode === "regression") {
        if (!checkPkgBoolFlag(pkg.regression)) {
            return true;
        }
        return uniqueCount < 5;
    }
    if (mode === "survival") {
        if (!checkPkgBoolFlag(pkg.survival)) {
            return true;
        }
        return uniqueCount !== 2;
    }
    var isClassification = checkPkgBoolFlag(pkg.classification);
    if (uniqueCount < 2) {
        return true;
    }
    if (uniqueCount === 2) {
        return !isClassification;
    }
    // Disable Two class models when multiclass outcome selected
    if (uniqueCount > 2 && uniqueCount <= 702) {
        if (isClassification) {
            return Array.isArray(pkg.tags) && pkg.tags.indexOf("Two Class Only") !== -1;
        }
        return true;
    }
    return true;
}

function mapPackagesDisabledImmutably(list, outcomeMode, uniqueCount) {
    if (!Array.isArray(list) || list.length === 0) {
        return { changed: false, next: [] };
    }
    var changed = false;
    var next = list.map(function (pkg) {
        var nextDisabled = computePackageDisabled(pkg, outcomeMode, uniqueCount);
        if (pkg && pkg.disabled !== nextDisabled) {
            changed = true;
            return Object.assign({}, pkg, { disabled: nextDisabled });
        }
        return pkg;
    });
    return { changed: changed, next: next };
}

export default {
    name: "analysis",
    components: {
        FileDetails,
        PackageSelection,
        StartButton
    },
    data() {
        return {
            loadingCount: 0,
            hydratingFile: false,
            hydratingCloneConfig: false,
            isHydratingSetup: false,
            missingFileId: null,
            missingFileMessage: "",
            cloneLoadError: null,
            cloneLoadQueueId: null,
            cloneSourceMissingConfig: null,
            loadingReplacementFiles: false,
            replacementCsvFiles: [],
            selectedReplacementFileId: null,
            activeCloneBanner: null,
            errorDialogVisible: false,
            errorDialogMessage: "",
            errorDialogType: "server_error",
            preselectPackages: []
        };
    },
    computed: {
        isLoading() {
            return this.loadingCount > 0;
        },
        pendingCloneAnalysisConfig: function () {
            return this.$store.getters.pendingCloneAnalysisConfig || null;
        },
        cloneErrorContext: function () {
            return {
                view: "predictive_setup",
                queueId: this.cloneLoadQueueId,
                allowRetry: true,
                allowAskAssistant: true,
            };
        },
        cloneMissingSourceFileLabel: function () {
            var cfg = this.cloneSourceMissingConfig;
            var sf = cfg && cfg.sourceFile ? cfg.sourceFile : null;
            if (sf && (sf.basename || sf.display_filename)) {
                return sf.basename || sf.display_filename;
            }
            if (sf && sf.id) {
                return "#" + String(sf.id);
            }
            return this.$t("globals.common.unknown");
        },
        cloneBannerTitle: function () {
            var b = this.activeCloneBanner;
            if (!b) {
                return "";
            }
            if (b.queueName && String(b.queueName).trim() !== "") {
                return this.$t("views.apps.supervised_learning.analysis.index.clone_banner.title", {
                    id: b.queueID,
                    name: b.queueName,
                });
            }
            return this.$t("views.apps.supervised_learning.analysis.index.clone_banner.title_no_name", {
                id: b.queueID,
            });
        },
        cloneBannerUnmappedText: function () {
            var b = this.activeCloneBanner;
            var cols = b && Array.isArray(b.unmappedColumns) ? b.unmappedColumns : [];
            if (cols.length === 0) {
                return "";
            }
            var preview = cols.slice(0, 8).join(", ");
            if (cols.length > 8) {
                preview += " (+" + String(cols.length - 8) + ")";
            }
            return this.$tc("views.apps.supervised_learning.analysis.index.clone_banner.unmapped_warning", cols.length, {
                count: cols.length,
                columns: preview,
            });
        },
        safeErrorDialogMessage() {
            return sanitizeHtml(this.errorDialogMessage);
        },
        avaliablePackages: {
            get() {
                return this.$store.getters.pandoraAvaliablePackages;
            },
            set(value) {
                this.$store.dispatch("setSimonAvaliablePackages", value);
            }
        },
        selectedPackages: {
            get() {
                return this.$store.getters.pandoraSelectedPackages;
            },
            set(value) {
                this.$store.dispatch("setSimonSelectedPackages", value);
            }
        },
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            }
        },
        selectedFilesHash: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedFileHash;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedFileHash", value);
            }
        },
        outcomeMode() {
            return this.$store.getters.pandoraAnalysisOutcomeMode || "classification";
        },
        survivalTimeColumn() {
            return this.$store.getters.pandoraAnalysisSurvivalTimeColumn || [];
        },
        avaliableFeatures() {
            return this.$store.getters.pandoraAnalysisAvaliableFeatures || [];
        },
        /** Current Selected Outcome */
        selectedOutcome: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedOutcome;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", value);
            }
        },
        selectedFeatures() {
            return this.$store.getters.pandoraAnalysisSelectedFeatures || [];
        },
        filterFeatures() {
            return Boolean(this.$store.getters.pandoraAnalysisFilterFeatures);
        },
        stepVariablesDone() {
            var hasOutcome = Array.isArray(this.selectedOutcome) && this.selectedOutcome.length > 0;
            var hasPredictors = this.filterFeatures || (Array.isArray(this.selectedFeatures) && this.selectedFeatures.length > 0);
            var hasSurvivalTime = this.outcomeMode !== "survival" || (Array.isArray(this.survivalTimeColumn) && this.survivalTimeColumn.length > 0);
            return hasOutcome && hasPredictors && hasSurvivalTime;
        },
        stepModelsDone() {
            return Array.isArray(this.selectedPackages) && this.selectedPackages.length > 0;
        },
        stepReadyToValidate() {
            return this.stepVariablesDone && this.stepModelsDone;
        }
    },
    created() {
        this._isLoadingFeatures = false;
        this._hasMounted = false;
        this._fileHydrateSeq = 0;
        this._cloneFetchSeq = 0;
        this._pendingPresetHint = null;
        this._lastAppliedPresetHintKey = "";
        this._pendingClonePackages = null;
    },
    mounted() {
        console.log("mounted: analysis");
        this._hasMounted = true;
        this._fileHydrateSeq = 0;
        this.ensureFileAndInit(false);
    },
    activated() {
        if (this._hasMounted) {
            this._hasMounted = false;
            return;
        }
        this.ensureFileAndInit(true);
    },
    deactivated() {
        this._hasMounted = false;
        this._fileHydrateSeq = (this._fileHydrateSeq || 0) + 1;
        this._cloneFetchSeq = (this._cloneFetchSeq || 0) + 1;
        this.hydratingFile = false;
        this.hydratingCloneConfig = false;
    },
    beforeDestroy() {
        this._fileHydrateSeq = (this._fileHydrateSeq || 0) + 1;
        this._cloneFetchSeq = (this._cloneFetchSeq || 0) + 1;
        this.hydratingFile = false;
        this.hydratingCloneConfig = false;
        this.isHydratingSetup = false;
        this.loadingCount = 0;
    },
    methods: {
        goToWorkspace() {
            this.$router.push({
                path: "/workspace/index",
            });
        },
        handleFocusOutcome: function () {
            if (this.$refs.fileDetails && typeof this.$refs.fileDetails.focusOutcomeSelect === "function") {
                this.$refs.fileDetails.focusOutcomeSelect();
            }
        },
        syncFileQuery() {
            if (!this.$route || this.$route.path !== "/apps/supervised-learning/start-analysis") {
                return;
            }
            var first = Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
            var fileId = first ? parsePositiveInt(first.id) : null;
            if (fileId !== null) {
                replaceRouteQuery(this.$router, this.$route, { file: String(fileId) });
            }
        },
        lookupFileByIdInDirectory(directory, targetId) {
            return ApiReadFilesInUserDirectory({
                selectedDirectory: directory,
                settings: { sort_by: "created", sort: true },
            }).then(function (response) {
                if (response && response.data && response.data.success === true && Array.isArray(response.data.message)) {
                    var list = response.data.message;
                    for (var i = 0; i < list.length; i++) {
                        var item = list[i];
                        if (item && parsePositiveInt(item.id) === targetId && parseInt(item.item_type, 10) !== 3) {
                            return buildSelectedFileRecord(item);
                        }
                    }
                }
                return null;
            });
        },
        listCsvFilesInDirectory: function (directory) {
            return ApiReadFilesInUserDirectory({
                selectedDirectory: directory,
                settings: { sort_by: "created", sort: true },
            })
                .then(function (response) {
                    if (response && response.data && response.data.success === true && Array.isArray(response.data.message)) {
                        return response.data.message;
                    }
                    return [];
                })
                .catch(function () {
                    return [];
                });
        },
        loadReplacementCsvFiles: function () {
            var self = this;
            this.loadingReplacementFiles = true;
            this.replacementCsvFiles = [];
            this.selectedReplacementFileId = null;

            var primaryDir = this.$store.getters.workspace_current_directory || "uploads";
            var calls = [this.listCsvFilesInDirectory(primaryDir)];
            if (primaryDir !== "uploads") {
                calls.push(this.listCsvFilesInDirectory("uploads"));
            }

            Promise.all(calls).then(function (lists) {
                var seen = Object.create(null);
                var csvOptions = [];
                for (var l = 0; l < lists.length; l++) {
                    var rows = Array.isArray(lists[l]) ? lists[l] : [];
                    for (var i = 0; i < rows.length; i++) {
                        var raw = rows[i];
                        if (!raw || typeof raw !== "object" || parseInt(raw.item_type, 10) === 3) {
                            continue;
                        }
                        var rec = buildSelectedFileRecord(raw);
                        if (!rec || !isCsvFileRecord(rec) || seen[String(rec.id)]) {
                            continue;
                        }
                        seen[String(rec.id)] = true;
                        var rowsCnt = parsePositiveInt(raw.rows_total);
                        var colsCnt = parsePositiveInt(raw.columns_total);
                        var metaParts = [];
                        if (rowsCnt !== null) {
                            metaParts.push(String(rowsCnt) + " " + self.$t("globals.common.rows").toLowerCase());
                        }
                        if (colsCnt !== null) {
                            metaParts.push(String(colsCnt) + " " + self.$t("globals.common.columns").toLowerCase());
                        }
                        csvOptions.push(
                            Object.assign({}, rec, {
                                metaSummary: metaParts.join(" · "),
                            })
                        );
                    }
                }
                self.replacementCsvFiles = csvOptions;
                if (csvOptions.length > 0) {
                    self.selectedReplacementFileId = csvOptions[0].id;
                }
                self.loadingReplacementFiles = false;
            });
        },
        applyCloneReplacementFile: function () {
            var cfg = this.cloneSourceMissingConfig;
            if (!cfg || !this.selectedReplacementFileId) {
                return;
            }
            var picked = null;
            for (var i = 0; i < this.replacementCsvFiles.length; i++) {
                if (String(this.replacementCsvFiles[i].id) === String(this.selectedReplacementFileId)) {
                    picked = this.replacementCsvFiles[i];
                    break;
                }
            }
            if (!picked) {
                return;
            }
            var cleanRec = {
                id: picked.id,
                basename: picked.basename,
                extension: picked.extension,
                item_type: picked.item_type,
            };
            var updatedClone = Object.assign({}, cfg, {
                _replacementFileRecord: cleanRec,
            });
            this.cloneSourceMissingConfig = null;
            this.$store.dispatch("setPendingCloneAnalysisConfig", updatedClone);
            this.selectedFiles = [cleanRec];
            this.syncFileQuery();
            this.initFeatures();
        },
        dismissMissingClone: function () {
            this.cloneSourceMissingConfig = null;
            this.replacementCsvFiles = [];
            this.selectedReplacementFileId = null;
            this.$store.dispatch("setPendingCloneAnalysisConfig", null);
            if (this.$route && this.$route.path === "/apps/supervised-learning/start-analysis") {
                replaceRouteQuery(this.$router, this.$route, { cloneQueue: "" });
            }
            if (this.getPrimarySelectedFileId() !== null) {
                this.initFeatures(false);
            }
        },
        dismissCloneLoadError: function () {
            this.cloneLoadError = null;
            this.cloneLoadQueueId = null;
            if (this.$route && this.$route.path === "/apps/supervised-learning/start-analysis") {
                replaceRouteQuery(this.$router, this.$route, { cloneQueue: "" });
            }
            if (this.getPrimarySelectedFileId() !== null) {
                this.initFeatures(false);
            }
        },
        handleCloneLoadErrorAction: function (action) {
            if (!action || !action.id) {
                return;
            }
            if (action.id === "retry" && this.cloneLoadQueueId) {
                action.handled = true;
                var qid = this.cloneLoadQueueId;
                this.cloneLoadError = null;
                this.hydrateCloneConfigFromRoute(qid);
            }
        },
        hydrateCloneConfigFromRoute: function (queueId) {
            var qid = parsePositiveInt(queueId);
            if (qid === null) {
                return;
            }
            var cSeq = (this._cloneFetchSeq || 0) + 1;
            this._cloneFetchSeq = cSeq;
            this.hydratingCloneConfig = true;
            this.cloneLoadError = null;
            this.cloneLoadQueueId = qid;
            this.cloneSourceMissingConfig = null;
            this.missingFileId = null;
            this.missingFileMessage = "";

            var self = this;
            ApiFetchQueueConfig(qid, { silentError: true })
                .then(function (response) {
                    if (cSeq !== self._cloneFetchSeq) {
                        return;
                    }
                    self.hydratingCloneConfig = false;
                    var body = response && response.data && typeof response.data === "object" ? response.data : null;
                    var rawConfig =
                        body && body.success === true
                            ? body.config || body.message || body.data || null
                            : null;
                    if (!rawConfig || typeof rawConfig !== "object") {
                        var failErr = new Error(
                            self.$t("views.apps.supervised_learning.analysis.index.messages.clone_load_failed", { id: qid })
                        );
                        failErr.response = response;
                        self.cloneLoadError = failErr;
                        return;
                    }
                    var clonePayload = Object.assign({}, rawConfig, {
                        queueID: qid,
                        queueId: qid,
                        requestedAt: Date.now(),
                    });
                    var rawSourceFile =
                        clonePayload.sourceFile && typeof clonePayload.sourceFile === "object"
                            ? clonePayload.sourceFile
                            : clonePayload.source_file && typeof clonePayload.source_file === "object"
                            ? clonePayload.source_file
                            : null;
                    if (rawSourceFile && !clonePayload.sourceFile) {
                        clonePayload.sourceFile = rawSourceFile;
                    }
                    self.$store.dispatch("setPendingCloneAnalysisConfig", clonePayload);
                    var sourceExists = Boolean(rawSourceFile && rawSourceFile.exists === true);
                    var srcRec = sourceExists ? buildSelectedFileRecord(rawSourceFile) : null;
                    if (sourceExists && srcRec) {
                        self.selectedFiles = [srcRec];
                    }
                    self.ensureFileAndInit(false);
                })
                .catch(function (error) {
                    if (cSeq !== self._cloneFetchSeq) {
                        return;
                    }
                    self.hydratingCloneConfig = false;
                    self.cloneLoadError = error;
                });
        },
        ensureFileAndInit(isActivated) {
            var seq = (this._fileHydrateSeq || 0) + 1;
            this._fileHydrateSeq = seq;

            var queryCloneId = this.$route && this.$route.query ? parsePositiveInt(this.$route.query.cloneQueue) : null;
            var pendingClone = this.$store.getters.pendingCloneAnalysisConfig;
            var pendingCloneId = pendingClone ? parsePositiveInt(pendingClone.queueID || pendingClone.queueId) : null;

            if (queryCloneId !== null && (pendingClone === null || pendingCloneId !== queryCloneId)) {
                this.hydrateCloneConfigFromRoute(queryCloneId);
                return;
            }

            if (pendingClone && typeof pendingClone === "object") {
                this.cloneLoadError = null;
                this.missingFileId = null;
                this.missingFileMessage = "";
                var replacementRec =
                    pendingClone._replacementFileRecord && typeof pendingClone._replacementFileRecord === "object"
                        ? pendingClone._replacementFileRecord
                        : null;
                var rawSource =
                    pendingClone.sourceFile && typeof pendingClone.sourceFile === "object"
                        ? pendingClone.sourceFile
                        : null;
                var sourceExists = Boolean(rawSource && rawSource.exists === true);
                var targetRec = replacementRec || (sourceExists ? buildSelectedFileRecord(rawSource) : null);

                if (!targetRec) {
                    this.hydratingFile = false;
                    this.cloneSourceMissingConfig = pendingClone;
                    this.loadReplacementCsvFiles();
                    return;
                }

                this.cloneSourceMissingConfig = null;
                var curSelected = Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
                var curSelectedId = curSelected ? parsePositiveInt(curSelected.id) : null;
                if (curSelectedId !== targetRec.id) {
                    this.selectedFiles = [targetRec];
                }
                this.syncFileQuery();
                this.initFeatures();
                return;
            }

            this.cloneSourceMissingConfig = null;

            var queryFileId = this.$route && this.$route.query ? parsePositiveInt(this.$route.query.file) : null;
            var firstSelected = Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
            var currentFileId = firstSelected ? parsePositiveInt(firstSelected.id) : null;

            if (queryFileId !== null && queryFileId !== currentFileId) {
                this.hydratingFile = true;
                this.missingFileId = null;
                this.missingFileMessage = "";
                var primaryDir = this.$store.getters.workspace_current_directory || "uploads";

                this.lookupFileByIdInDirectory(primaryDir, queryFileId)
                    .then((found) => {
                        if (seq !== this._fileHydrateSeq) {
                            return null;
                        }
                        if (found || primaryDir === "uploads") {
                            return found;
                        }
                        return this.lookupFileByIdInDirectory("uploads", queryFileId);
                    })
                    .then((record) => {
                        if (seq !== this._fileHydrateSeq) {
                            return;
                        }
                        this.hydratingFile = false;
                        if (!record) {
                            this.missingFileId = queryFileId;
                            this.missingFileMessage = this.$t("views.apps.supervised_learning.analysis.index.missing_file.not_found", { id: queryFileId });
                            return;
                        }
                        if (!isCsvFileRecord(record)) {
                            this.missingFileId = queryFileId;
                            this.missingFileMessage = this.$t("views.apps.supervised_learning.analysis.index.missing_file.not_csv", { id: queryFileId });
                            return;
                        }
                        this.missingFileId = null;
                        this.missingFileMessage = "";
                        this.selectedFiles = [record];
                        this.syncFileQuery();
                        this.initFeatures();
                    })
                    .catch((error) => {
                        if (seq !== this._fileHydrateSeq) {
                            return;
                        }
                        console.log("Failed to hydrate dataset #" + queryFileId + ":", error);
                        this.hydratingFile = false;
                        this.missingFileId = queryFileId;
                        this.missingFileMessage = this.$t("views.apps.supervised_learning.analysis.index.missing_file.load_failed", { id: queryFileId });
                    });
                return;
            }

            this.hydratingFile = false;
            this.missingFileId = null;
            this.missingFileMessage = "";

            if (currentFileId === null) {
                return;
            }

            this.syncFileQuery();
            if (!isActivated) {
                this.initFeatures();
            } else {
                var currentHash = createHashFromArrayID(this.selectedFiles);
                var hasPackages = this.avaliablePackages.length > 0 || this.selectedPackages.length > 0;
                if (!hasPackages || this.selectedFilesHash !== currentHash || this.avaliableFeatures.length === 0) {
                    this.initFeatures(!hasPackages);
                } else if (!this._isLoadingFeatures && !this.hydratingFile) {
                    this.runPostFeaturesHydration(currentFileId, false);
                }
            }
        },
        getPrimarySelectedFileId() {
            var first = Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
            return first ? parsePositiveInt(first.id) : null;
        },
        triggerChildHandoffConsumption() {
            this.$nextTick(() => {
                if (this.$refs.fileDetails && typeof this.$refs.fileDetails.consumePendingOutcomeHint === "function") {
                    this.$refs.fileDetails.consumePendingOutcomeHint(true);
                }
            });
        },
        handlePendingPresetHint(hint) {
            if (!hint || typeof hint !== "object" || !hint.presetKey) {
                return;
            }
            var dedupKey = String(hint.fileId || "") + ":" + String(hint.presetKey) + ":" + String(hint.ts || 0);
            if (this._lastAppliedPresetHintKey === dedupKey) {
                return;
            }
            this._pendingPresetHint = {
                fileId: hint.fileId,
                presetKey: String(hint.presetKey),
                dedupKey: dedupKey,
            };
            this.applyPendingPresetHintIfReady();
        },
        applyPendingPresetHintIfReady() {
            var hint = this._pendingPresetHint;
            if (!hint || !hint.presetKey) {
                return false;
            }
            var activeFileId = this.getPrimarySelectedFileId();
            if (hint.fileId !== null && typeof hint.fileId !== "undefined" && activeFileId !== null && String(hint.fileId) !== String(activeFileId)) {
                this._pendingPresetHint = null;
                return false;
            }
            var presetIds = HANDOFF_PRESET_IDS[hint.presetKey];
            if (!Array.isArray(presetIds) || presetIds.length === 0) {
                this._pendingPresetHint = null;
                return false;
            }
            var availList = Array.isArray(this.avaliablePackages) ? this.avaliablePackages : [];
            var selList = Array.isArray(this.selectedPackages) ? this.selectedPackages : [];
            if (availList.length === 0 && selList.length === 0) {
                return false;
            }
            var outcomes = Array.isArray(this.selectedOutcome) ? this.selectedOutcome : [];
            if (outcomes.length === 0) {
                return false;
            }
            var mode = this.outcomeMode || "classification";
            var uniqueCount = 0;
            for (var o = 0; o < outcomes.length; o++) {
                var out = outcomes[o];
                var defUnique = mode === "regression" ? 10 : 2;
                var u = defUnique;
                if (out && typeof out.unique_count !== "undefined" && out.unique_count !== null && out.unique_count !== false) {
                    var parsedU = Number(out.unique_count);
                    if (isFinite(parsedU)) {
                        u = parsedU;
                    }
                }
                if (u > uniqueCount) {
                    uniqueCount = u;
                }
            }
            var allPkgs = removeDuplicateObjectsByKey(availList.concat(selList), "id").map(function (pkg) {
                var nextDisabled = computePackageDisabled(pkg, mode, uniqueCount);
                return pkg && pkg.disabled !== nextDisabled ? Object.assign({}, pkg, { disabled: nextDisabled }) : pkg;
            });
            var targetLower = Object.create(null);
            for (var t = 0; t < presetIds.length; t++) {
                targetLower[String(presetIds[t]).toLowerCase()] = t;
            }
            var matched = [];
            var remaining = [];
            for (var i = 0; i < allPkgs.length; i++) {
                var p = allPkgs[i];
                var iid = p && p.internal_id ? String(p.internal_id).toLowerCase() : "";
                var mth = p && p.method ? String(p.method).toLowerCase() : "";
                var lbl = p && p.label ? String(p.label).toLowerCase() : "";
                var isMatch =
                    (iid && typeof targetLower[iid] !== "undefined") ||
                    (mth && typeof targetLower[mth] !== "undefined") ||
                    (lbl && typeof targetLower[lbl] !== "undefined");
                if (isMatch && p && !p.disabled) {
                    matched.push(p);
                } else {
                    remaining.push(p);
                }
            }
            this._pendingPresetHint = null;
            this._lastAppliedPresetHintKey = hint.dedupKey;
            if (matched.length === 0) {
                return false;
            }
            this.avaliablePackages = orderBy(remaining.slice(), "internal_id");
            this.selectedPackages = matched;
            return true;
        },
        applyPendingSimonPanelHandoff(targetFileId) {
            if (this._isLoadingFeatures) {
                return false;
            }
            var pending = this.$store.getters.pendingSimonPanelHandoff;
            if (!pending || typeof pending !== "object") {
                return false;
            }
            var activeFileId = parsePositiveInt(targetFileId) || this.getPrimarySelectedFileId();
            var pendingFileId = parsePositiveInt(pending.fileId || pending.ufid);
            if (pendingFileId && activeFileId && Number(pendingFileId) !== Number(activeFileId)) {
                return false;
            }
            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (avail.length === 0) {
                return false;
            }

            var byRemapped = Object.create(null);
            var byOriginal = Object.create(null);
            for (var i = 0; i < avail.length; i++) {
                var feat = avail[i];
                if (!feat || typeof feat !== "object") {
                    continue;
                }
                if (feat.remapped) {
                    byRemapped[String(feat.remapped)] = feat;
                    byRemapped[String(feat.remapped).toLowerCase()] = feat;
                }
                if (feat.original) {
                    byOriginal[String(feat.original)] = feat;
                    byOriginal[String(feat.original).toLowerCase()] = feat;
                }
            }

            if (pending.outcomeMode) {
                var nextMode = String(pending.outcomeMode).toLowerCase();
                if (nextMode === "classification" || nextMode === "regression" || nextMode === "survival") {
                    this.$store.dispatch("setSimonAnalysisOutcomeMode", nextMode);
                }
            }

            var matchedFeatures = [];
            var seenPos = Object.create(null);
            var primaryNames = normalizeArray(pending.panelFeatures);
            var fallbackNames = normalizeArray(pending.featureRemappedNames);
            var names = primaryNames.length > 0 ? primaryNames : fallbackNames;
            for (var n = 0; n < names.length; n++) {
                var rawName = String(names[n] || "").trim();
                if (!rawName) {
                    continue;
                }
                var hit = byRemapped[rawName] || byRemapped[rawName.toLowerCase()] || byOriginal[rawName] || byOriginal[rawName.toLowerCase()] || null;
                if (hit && !seenPos[String(hit.position)]) {
                    seenPos[String(hit.position)] = true;
                    matchedFeatures.push(hit);
                }
            }

            var primaryObjs = normalizeArray(pending.panelFeatureObjects);
            var fallbackObjs = normalizeArray(pending.featureObjects);
            var featObjs = primaryObjs.length > 0 ? primaryObjs : fallbackObjs;
            if (matchedFeatures.length === 0 && featObjs.length > 0) {
                for (var f = 0; f < featObjs.length; f++) {
                    var fo = featObjs[f];
                    if (!fo || typeof fo !== "object") {
                        continue;
                    }
                    var hitObj =
                        (fo.remapped && (byRemapped[String(fo.remapped)] || byRemapped[String(fo.remapped).toLowerCase()])) ||
                        (fo.original && (byOriginal[String(fo.original)] || byOriginal[String(fo.original).toLowerCase()])) ||
                        fo;
                    if (hitObj && typeof hitObj.position !== "undefined" && !seenPos[String(hitObj.position)]) {
                        seenPos[String(hitObj.position)] = true;
                        matchedFeatures.push(hitObj);
                    }
                }
            }

            var rawOutcome = pending.outcomeObject;
            if (Array.isArray(rawOutcome)) {
                rawOutcome = rawOutcome.length > 0 ? rawOutcome[0] : null;
            }
            var matchedOutcome = null;
            if (typeof rawOutcome === "string" && rawOutcome.trim()) {
                var outKey = rawOutcome.trim();
                matchedOutcome = byRemapped[outKey] || byRemapped[outKey.toLowerCase()] || byOriginal[outKey] || byOriginal[outKey.toLowerCase()] || null;
            } else if (rawOutcome && typeof rawOutcome === "object") {
                matchedOutcome =
                    (rawOutcome.remapped && (byRemapped[String(rawOutcome.remapped)] || byRemapped[String(rawOutcome.remapped).toLowerCase()])) ||
                    (rawOutcome.original && (byOriginal[String(rawOutcome.original)] || byOriginal[String(rawOutcome.original).toLowerCase()])) ||
                    rawOutcome;
            }
            if (matchedOutcome) {
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", [matchedOutcome]);
            }

            if (matchedFeatures.length > 0) {
                var curExcl = Array.isArray(this.$store.getters.pandoraAnalysisExcludeFeatures) ? this.$store.getters.pandoraAnalysisExcludeFeatures : [];
                if (curExcl.length > 0) {
                    var filteredExcl = curExcl.filter(function(ex) {
                        return !ex || !seenPos[String(ex.position)];
                    });
                    if (filteredExcl.length !== curExcl.length) {
                        this.$store.dispatch("setSimonAnalysisExcludeFeatures", filteredExcl);
                    }
                }
                this.$store.dispatch("setSimonAnalysisFilterFeatures", false);
                this.$store.dispatch("setSimonAnalysisSelectedFeatures", matchedFeatures);
            } else if (pending.enableAllPredictors === true) {
                this.$store.dispatch("setSimonAnalysisFilterFeatures", true);
            }

            var ppList = normalizeArray(pending.preProcess)
                .map(function(p) {
                    return String(p || "").trim();
                })
                .filter(function(p) {
                    return Boolean(p);
                });
            if (ppList.length > 0) {
                this.$store.dispatch("setSimonAnalysisSelectedPreProcess", ppList);
            }

            this.$store.dispatch("setPendingSimonPanelHandoff", null);
            var panelK = Number(pending.selectedPanelK || pending.k || pending.optimalK1SE || matchedFeatures.length);
            if (matchedFeatures.length > 0) {
                this.$message.success(
                    this.$tc("views.apps.supervised_learning.analysis.index.messages.panel_handoff_loaded", matchedFeatures.length, {
                        k: panelK,
                        count: matchedFeatures.length
                    })
                );
            }
            return true;
        },
        runPostFeaturesHydration: function (activeFileId, justReset) {
            if (this._isLoadingFeatures) {
                return;
            }
            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (avail.length === 0) {
                return;
            }
            var pendingClone = this.$store.getters.pendingCloneAnalysisConfig;
            if (pendingClone && typeof pendingClone === "object" && this.cloneSourceMissingConfig === null) {
                if (this.applyPendingCloneAnalysisConfig(activeFileId)) {
                    return;
                }
            }
            if (this.applyPendingSimonPanelHandoff(activeFileId)) {
                this.triggerChildHandoffConsumption();
                return;
            }
            if (!hasPendingOutcomeHintForFile(activeFileId)) {
                var isAtDefaultState =
                    (!Array.isArray(this.selectedOutcome) || this.selectedOutcome.length === 0) &&
                    (!Array.isArray(this.selectedFeatures) || this.selectedFeatures.length === 0) &&
                    !this.filterFeatures;
                if (justReset === true || isAtDefaultState) {
                    this.restorePredictiveDraftForFile(activeFileId);
                }
            }
            this.triggerChildHandoffConsumption();
        },
        applyPendingClonePackagesIfReady: function () {
            var pendingPkgs = this._pendingClonePackages;
            if (!pendingPkgs || typeof pendingPkgs !== "object") {
                return false;
            }
            var availList = Array.isArray(this.avaliablePackages) ? this.avaliablePackages : [];
            var selList = Array.isArray(this.selectedPackages) ? this.selectedPackages : [];
            if (availList.length === 0 && selList.length === 0) {
                return false;
            }
            var pkgIds = Array.isArray(pendingPkgs.packageIDs) ? pendingPkgs.packageIDs : [];
            var pkgInternals = Array.isArray(pendingPkgs.packageInternalIDs) ? pendingPkgs.packageInternalIDs : [];
            if (pkgIds.length === 0 && pkgInternals.length === 0) {
                this._pendingClonePackages = null;
                return false;
            }

            var mode = this.outcomeMode || "classification";
            var outcomes = Array.isArray(this.selectedOutcome) ? this.selectedOutcome : [];
            var uniqueCount = 0;
            for (var o = 0; o < outcomes.length; o++) {
                var out = outcomes[o];
                var defUnique = mode === "regression" ? 10 : 2;
                var u = defUnique;
                if (out && typeof out.unique_count !== "undefined" && out.unique_count !== null && out.unique_count !== false) {
                    var parsedU = Number(out.unique_count);
                    if (isFinite(parsedU)) {
                        u = parsedU;
                    }
                }
                if (u > uniqueCount) {
                    uniqueCount = u;
                }
            }

            var allPkgs = removeDuplicateObjectsByKey(availList.concat(selList), "id").map(function (pkg) {
                var nextDisabled = computePackageDisabled(pkg, mode, uniqueCount);
                return pkg && pkg.disabled !== nextDisabled ? Object.assign({}, pkg, { disabled: nextDisabled }) : pkg;
            });

            var idSet = Object.create(null);
            var i;
            for (i = 0; i < pkgIds.length; i++) {
                var pid = parsePositiveInt(pkgIds[i]);
                if (pid !== null) {
                    idSet[String(pid)] = true;
                }
            }
            var internalSet = Object.create(null);
            for (i = 0; i < pkgInternals.length; i++) {
                var iid = typeof pkgInternals[i] === "string" ? pkgInternals[i].trim().toLowerCase() : "";
                if (iid) {
                    internalSet[iid] = true;
                }
            }

            var matched = [];
            var remaining = [];
            for (i = 0; i < allPkgs.length; i++) {
                var p = allPkgs[i];
                if (!p || typeof p !== "object") {
                    continue;
                }
                var pIdStr = typeof p.id !== "undefined" && p.id !== null ? String(p.id) : "";
                var pIntLower = typeof p.internal_id === "string" ? p.internal_id.trim().toLowerCase() : "";
                var hit = (pIdStr && idSet[pIdStr] === true) || (pIntLower && internalSet[pIntLower] === true);
                if (hit) {
                    matched.push(p);
                } else {
                    remaining.push(p);
                }
            }

            this._pendingClonePackages = null;
            if (matched.length === 0) {
                return false;
            }
            this.avaliablePackages = orderBy(remaining.slice(), "internal_id");
            this.selectedPackages = matched;
            return true;
        },
        applyPendingCloneAnalysisConfig: function () {
            var clone = this.$store.getters.pendingCloneAnalysisConfig;
            if (!clone || typeof clone !== "object") {
                return false;
            }
            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (avail.length === 0) {
                return false;
            }

            this.isHydratingSetup = true;
            var lookup = buildLiveFeatureLookup(avail);
            var selOpts = clone.selectedOptions && typeof clone.selectedOptions === "object" ? clone.selectedOptions : {};
            var fix = clone.suggestedFix && typeof clone.suggestedFix === "object" ? clone.suggestedFix : null;

            var unmappedColumns = [];
            var unmappedSeen = Object.create(null);

            var mappedOutcome = remapFeatureList(selOpts.outcome, lookup, unmappedColumns, unmappedSeen);
            var mappedClasses = remapFeatureList(selOpts.classes, lookup, unmappedColumns, unmappedSeen);
            var mappedFormula = remapFeatureList(selOpts.formula, lookup, unmappedColumns, unmappedSeen);
            var rawTime = typeof selOpts.time_series !== "undefined" ? selOpts.time_series : selOpts.timeSeriesDate;
            var mappedTimeSeries = remapFeatureList(rawTime, lookup, unmappedColumns, unmappedSeen, 1);
            var mappedSurvivalTime = remapFeatureList(selOpts.survivalTimeColumn, lookup, unmappedColumns, unmappedSeen, 1);
            var mappedGroup = remapFeatureList(selOpts.groupColumn, lookup, unmappedColumns, unmappedSeen, 1);
            var mappedBatch = remapFeatureList(selOpts.batchColumn, lookup, unmappedColumns, unmappedSeen, 1);
            var mappedCovariates = remapFeatureList(selOpts.residualizeCovariates, lookup, unmappedColumns, unmappedSeen, 8);
            var mappedExclude = remapFeatureList(selOpts.excludeFeatures, lookup, unmappedColumns, unmappedSeen);

            var effectiveFilterFeatures =
                clone.filterFeatures === true ||
                String(clone.featureSelectionMode || "").toUpperCase() === "ALL";
            var mappedFeatures = effectiveFilterFeatures
                ? []
                : remapFeatureList(selOpts.features, lookup, unmappedColumns, unmappedSeen);

            var rawMode = typeof selOpts.outcomeMode === "string" ? selOpts.outcomeMode.toLowerCase().trim() : "classification";
            var outcomeMode = VALID_OUTCOME_MODES[rawMode] ? rawMode : "classification";
            var extraction = Boolean(clone.extraction);
            var backwardSelection = Boolean(clone.backwardSelection);

            var rawLimit = Number(clone.modelProcessingTimeLimit);
            var timeLimit = isFinite(rawLimit) && rawLimit > 0 ? Math.max(1, Math.min(120, Math.round(rawLimit))) : 5;

            var rawSplit = Number(selOpts.partitionSplit);
            var partitionSplit = isFinite(rawSplit) && rawSplit >= 50 && rawSplit <= 95 ? Math.round(rawSplit) : 75;

            var rawImb = typeof selOpts.imbalanceSampling === "string" ? selOpts.imbalanceSampling.toLowerCase().trim() : "none";
            var imbalanceSampling = VALID_IMBALANCE_MODES[rawImb] ? rawImb : "none";
            var permuteLabels = Boolean(selOpts.permuteLabels);

            var rawBatchMethod = typeof selOpts.batchAdjustMethod === "string" ? selOpts.batchAdjustMethod.toLowerCase().trim() : "none";
            var batchAdjustMethod = VALID_BATCH_MODES[rawBatchMethod] ? rawBatchMethod : "none";

            var cvConfig = normalizeCvConfigSafe(selOpts.cvConfig);
            var preProcess = normalizePreProcessList(selOpts.preProcess, []);
            if (preProcess.length === 0 && !Array.isArray(selOpts.preProcess)) {
                preProcess = ["center", "scale"];
            }

            var capNotice = "";
            var fixSummary = "";
            if (fix) {
                if (typeof fix.summary === "string" && fix.summary.trim() !== "") {
                    fixSummary = fix.summary.trim();
                }
                if (typeof fix.outcomeMode === "string") {
                    var fixMode = fix.outcomeMode.toLowerCase().trim();
                    if (VALID_OUTCOME_MODES[fixMode]) {
                        outcomeMode = fixMode;
                    }
                }
                if (typeof fix.timeLimitMultiplier === "number" && isFinite(fix.timeLimitMultiplier) && fix.timeLimitMultiplier > 0) {
                    timeLimit = Math.max(1, Math.min(120, Math.round(timeLimit * fix.timeLimitMultiplier)));
                }
                if (Array.isArray(fix.addPreProcess) && fix.addPreProcess.length > 0) {
                    preProcess = normalizePreProcessList(preProcess, fix.addPreProcess);
                }
                if (fix.cvConfig && typeof fix.cvConfig === "object") {
                    cvConfig = normalizeCvConfigSafe(fix.cvConfig);
                }
                if (Array.isArray(fix.groupColumn) && fix.groupColumn.length === 0) {
                    mappedGroup = [];
                }
                if (fix.clearExcludeFeatures === true) {
                    mappedExclude = [];
                }
                if (typeof fix.filterFeatures === "boolean") {
                    effectiveFilterFeatures = fix.filterFeatures;
                }
                var capCount = parsePositiveInt(fix.capTopFeatures);
                if (capCount !== null) {
                    if (!effectiveFilterFeatures && mappedFeatures.length > capCount) {
                        mappedFeatures = mappedFeatures.slice(0, capCount);
                    } else if (effectiveFilterFeatures && avail.length > capCount) {
                        capNotice = this.$t("views.apps.supervised_learning.analysis.index.clone_banner.cap_notice", {
                            count: capCount,
                        });
                    }
                }
            }

            if (outcomeMode !== "classification") {
                imbalanceSampling = "none";
                permuteLabels = false;
            }
            if (backwardSelection) {
                permuteLabels = false;
            }

            // Dispatch outcomeMode BEFORE selectedOutcome so checkIsValidOutcome validates under the right mode
            this.$store.dispatch("setSimonAnalysisOutcomeMode", outcomeMode);
            this.$store.dispatch("setSimonAnalysisFilterExtraction", extraction);
            this.$store.dispatch("setSimonAnalysisBackwardSelection", backwardSelection);
            this.$store.dispatch("setSimonAnalysisModelProcessingTimeLimit", timeLimit);
            this.$store.dispatch("setSimonAnalysisSelectedPartitionSplit", partitionSplit);
            this.$store.dispatch("setSimonAnalysisSelectedPreProcess", preProcess);
            this.$store.dispatch("setSimonAnalysisImbalanceSampling", imbalanceSampling);
            this.$store.dispatch("setSimonAnalysisPermuteLabels", permuteLabels);
            this.$store.dispatch("setSimonCvConfig", cvConfig);
            this.$store.dispatch("setSimonBatchAdjustMethod", batchAdjustMethod);
            this.$store.dispatch("setSimonAnalysisSelectedOutcome", mappedOutcome);
            this.$store.dispatch("setSimonAnalysisSelectedClasses", mappedClasses);
            this.$store.dispatch("setSimonAnalysisSelectedFormula", mappedFormula);
            this.$store.dispatch("setSimonAnalysisTimeSeriesDate", mappedTimeSeries);
            this.$store.dispatch("setSimonAnalysisSurvivalTimeColumn", mappedSurvivalTime);
            this.$store.dispatch("setSimonAnalysisGroupColumn", mappedGroup);
            this.$store.dispatch("setSimonBatchColumn", mappedBatch);
            this.$store.dispatch("setSimonResidualizeCovariates", mappedCovariates);
            this.$store.dispatch("setSimonAnalysisFilterFeatures", effectiveFilterFeatures);

            this._pendingClonePackages = {
                packageIDs: Array.isArray(clone.packageIDs) ? clone.packageIDs.slice() : [],
                packageInternalIDs: Array.isArray(clone.packageInternalIDs) ? clone.packageInternalIDs.slice() : [],
            };
            this.applyPendingClonePackagesIfReady();

            var hasStudyDesignBatch =
                mappedBatch.length > 0 ||
                batchAdjustMethod !== "none" ||
                mappedCovariates.length > 0;
            var hasCustomCv =
                cvConfig.method !== "repeatedcv" ||
                Number(cvConfig.folds) !== 10 ||
                Number(cvConfig.repeats) !== 2;
            var hasOtherStudyDesign =
                mappedGroup.length > 0 ||
                mappedTimeSeries.length > 0 ||
                permuteLabels === true ||
                imbalanceSampling !== "none";

            var sectionsToExpand = [];
            if (hasStudyDesignBatch) {
                sectionsToExpand.push("batch");
            }
            if (hasCustomCv) {
                sectionsToExpand.push("cv");
            }
            if (hasOtherStudyDesign && sectionsToExpand.length === 0) {
                sectionsToExpand = ["batch", "cv"];
            }

            var replacementName =
                clone._replacementFileRecord && clone._replacementFileRecord.basename
                    ? clone._replacementFileRecord.basename
                    : "";
            var bannerInfo = {
                queueID: clone.queueID || clone.queueId,
                queueName: clone.queueName || "",
                suggestedFixSummary: fixSummary,
                unmappedColumns: unmappedColumns,
                capNotice: capNotice,
                replacementFileName: replacementName,
            };

            var self = this;
            this.$nextTick(function () {
                if (effectiveFilterFeatures) {
                    var allSwitch = {
                        original: self.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.all_columns"),
                        position: -1,
                        remapped: "ALL",
                    };
                    self.$store.dispatch("setSimonAnalysisSelectedFeatures", [allSwitch]);
                    self.$store.dispatch("setSimonAnalysisExcludeFeatures", mappedExclude);
                } else {
                    self.$store.dispatch("setSimonAnalysisExcludeFeatures", []);
                    self.$store.dispatch("setSimonAnalysisSelectedFeatures", mappedFeatures);
                }

                self.applyPendingClonePackagesIfReady();

                if (
                    sectionsToExpand.length > 0 &&
                    self.$refs.fileDetails &&
                    typeof self.$refs.fileDetails.expandAdvancedForStudyDesign === "function"
                ) {
                    self.$refs.fileDetails.expandAdvancedForStudyDesign(sectionsToExpand);
                }

                self.activeCloneBanner = bannerInfo;
                self.$store.dispatch("setPendingCloneAnalysisConfig", null);
                if (self.$route && self.$route.path === "/apps/supervised-learning/start-analysis") {
                    replaceRouteQuery(self.$router, self.$route, { cloneQueue: "" });
                }

                self.$nextTick(function () {
                    self.isHydratingSetup = false;
                });
            });

            return true;
        },
        restorePredictiveDraftForFile: function (fileId) {
            var fid = parsePositiveInt(fileId);
            var uid = getActivePersistenceUser();
            if (!fid || uid <= 0) {
                return false;
            }
            var draft = loadPredictiveDraft(uid, fid);
            if (!draft || typeof draft !== "object") {
                return false;
            }
            var avail = Array.isArray(this.avaliableFeatures) ? this.avaliableFeatures : [];
            if (avail.length === 0) {
                return false;
            }

            this.isHydratingSetup = true;
            var lookup = buildLiveFeatureLookup(avail);

            var mappedOutcome = remapFeatureList(draft.selectedOutcome, lookup, null, null);
            var mappedClasses = remapFeatureList(draft.selectedClasses, lookup, null, null);
            var mappedFormula = remapFeatureList(draft.selectedFormula, lookup, null, null);
            var mappedTimeSeries = remapFeatureList(draft.timeSeriesDate, lookup, null, null, 1);
            var mappedSurvivalTime = remapFeatureList(draft.survivalTimeColumn, lookup, null, null, 1);
            var mappedGroup = remapFeatureList(draft.groupColumn, lookup, null, null, 1);
            var mappedBatch = remapFeatureList(draft.batchColumn, lookup, null, null, 1);
            var mappedCovariates = remapFeatureList(draft.residualizeCovariates, lookup, null, null, 8);
            var mappedExclude = remapFeatureList(draft.excludeFeatures, lookup, null, null);

            var draftFilterFeatures = Boolean(
                draft.filterFeatures === true ||
                (draft.filter && typeof draft.filter === "object" && draft.filter.features === true)
            );
            var mappedFeatures = draftFilterFeatures
                ? []
                : remapFeatureList(draft.selectedFeatures, lookup, null, null);

            var rawMode = typeof draft.outcomeMode === "string" ? draft.outcomeMode.toLowerCase().trim() : "classification";
            var outcomeMode = VALID_OUTCOME_MODES[rawMode] ? rawMode : "classification";
            var extraction = Boolean(draft.extraction);
            var backwardSelection = Boolean(draft.backwardSelection);
            var rawLimit = Number(draft.modelProcessingTimeLimit);
            var timeLimit = isFinite(rawLimit) && rawLimit > 0 ? Math.max(1, Math.min(120, Math.round(rawLimit))) : 5;
            var rawSplit = Number(draft.selectedPartitionSplit);
            var partitionSplit = isFinite(rawSplit) && rawSplit >= 50 && rawSplit <= 95 ? Math.round(rawSplit) : 75;
            var rawImb = typeof draft.imbalanceSampling === "string" ? draft.imbalanceSampling.toLowerCase().trim() : "none";
            var imbalanceSampling = VALID_IMBALANCE_MODES[rawImb] ? rawImb : "none";
            var permuteLabels = Boolean(draft.permuteLabels);
            var rawBatchMethod = typeof draft.batchAdjustMethod === "string" ? draft.batchAdjustMethod.toLowerCase().trim() : "none";
            var batchAdjustMethod = VALID_BATCH_MODES[rawBatchMethod] ? rawBatchMethod : "none";
            var cvConfig = normalizeCvConfigSafe(draft.cvConfig);
            var preProcess = Array.isArray(draft.selectedPreProcess)
                ? normalizePreProcessList(draft.selectedPreProcess, [])
                : ["center", "scale"];

            if (outcomeMode !== "classification") {
                imbalanceSampling = "none";
                permuteLabels = false;
            }
            if (backwardSelection) {
                permuteLabels = false;
            }

            this.$store.dispatch("setSimonAnalysisOutcomeMode", outcomeMode);
            this.$store.dispatch("setSimonAnalysisFilterExtraction", extraction);
            this.$store.dispatch("setSimonAnalysisBackwardSelection", backwardSelection);
            this.$store.dispatch("setSimonAnalysisModelProcessingTimeLimit", timeLimit);
            this.$store.dispatch("setSimonAnalysisSelectedPartitionSplit", partitionSplit);
            this.$store.dispatch("setSimonAnalysisSelectedPreProcess", preProcess);
            this.$store.dispatch("setSimonAnalysisImbalanceSampling", imbalanceSampling);
            this.$store.dispatch("setSimonAnalysisPermuteLabels", permuteLabels);
            this.$store.dispatch("setSimonCvConfig", cvConfig);
            this.$store.dispatch("setSimonBatchAdjustMethod", batchAdjustMethod);
            this.$store.dispatch("setSimonAnalysisSelectedOutcome", mappedOutcome);
            this.$store.dispatch("setSimonAnalysisSelectedClasses", mappedClasses);
            this.$store.dispatch("setSimonAnalysisSelectedFormula", mappedFormula);
            this.$store.dispatch("setSimonAnalysisTimeSeriesDate", mappedTimeSeries);
            this.$store.dispatch("setSimonAnalysisSurvivalTimeColumn", mappedSurvivalTime);
            this.$store.dispatch("setSimonAnalysisGroupColumn", mappedGroup);
            this.$store.dispatch("setSimonBatchColumn", mappedBatch);
            this.$store.dispatch("setSimonResidualizeCovariates", mappedCovariates);
            this.$store.dispatch("setSimonAnalysisFilterFeatures", draftFilterFeatures);

            var self = this;
            this.$nextTick(function () {
                if (draftFilterFeatures) {
                    var allSwitch = {
                        original: self.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.all_columns"),
                        position: -1,
                        remapped: "ALL",
                    };
                    self.$store.dispatch("setSimonAnalysisSelectedFeatures", [allSwitch]);
                    self.$store.dispatch("setSimonAnalysisExcludeFeatures", mappedExclude);
                } else {
                    self.$store.dispatch("setSimonAnalysisExcludeFeatures", []);
                    self.$store.dispatch("setSimonAnalysisSelectedFeatures", mappedFeatures);
                }
                self.$nextTick(function () {
                    self.isHydratingSetup = false;
                });
            });

            return true;
        },
        loadingStart() {
            this.loadingCount += 1;
        },
        loadingEnd() {
            this.loadingCount = Math.max(0, this.loadingCount - 1);
        },
        cancelInitFeatures() {
            this.errorDialogVisible = false;
            this.errorDialogMessage = "";
            this.$router.push({
                path: "/workspace/index"
            });
        },
        reinitializeInitFeatures() {
            this.errorDialogVisible = false;
            this.errorDialogMessage = "";
            this.initFeatures(true);
        },
        initPackages() {
            /** Get packages needed in PackageSelection sub-component; apps.js preserves saved selectedPackageIds */
            this.loadingStart();
            this.$store.dispatch("setSimonAvailablePackages", this.selectedFiles).then(
                () => {
                    this.loadingEnd();

                    // Check if we have any packages loaded / returned from R backend
                    if (this.avaliablePackages.length < 1 && this.selectedPackages.length < 1) {
                        this.errorDialogVisible = true;
                        this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_server");
                        this.errorDialogType = "server_error";
                    } else {
                        this.checkIsValidOutcome(this.selectedOutcome);
                        this.applyPendingClonePackagesIfReady();
                    }
                },
                (error) => {
                    console.log("Error Response: ", error);
                    this.loadingEnd();
                    this.errorDialogVisible = true;
                    this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_server");
                    this.errorDialogType = "server_error";
                }
            );
        },
        initFeatures(forcePackages) {
            var shouldReloadPackages = forcePackages !== false || (this.avaliablePackages.length === 0 && this.selectedPackages.length === 0);
            if (shouldReloadPackages) {
                this.initPackages();
            }

            const selectedFilesHash = createHashFromArrayID(this.selectedFiles);
            var activeFileId = this.getPrimarySelectedFileId();
            /** Get selected CSV file Details needed in FileDetails sub-component */
            if (this.selectedFilesHash !== selectedFilesHash) {
                console.log("read new features: " + this.selectedFilesHash);
                this.loadingStart();
                this._isLoadingFeatures = true;

                this.$store.dispatch("setSimonAnalysisSelectedFileHash", selectedFilesHash);
                /** Get Features for selected file from back-end */
                this.$store.dispatch("setSimonAnalysisFeatures", this.selectedFiles).then(
                    (response) => {
                        this.loadingEnd();
                        this._isLoadingFeatures = false;
                        if (Array.isArray(response)) {
                            let sliceEnd = 5;
                            if (response.length < 5) {
                                sliceEnd = response.length;
                            }
                            // Array of invalid features
                            const featuresExample = htmlentities(response.slice(0, sliceEnd).join(", "));

                            this.errorDialogVisible = true;
                            this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_format") + featuresExample;
                            this.errorDialogType = "server_error";
                        } else if (response === true) {
                            this.$nextTick(() => {
                                this.runPostFeaturesHydration(activeFileId, true);
                            });
                        }
                    },
                    (error) => {
                        console.log("Error Response: ", error);
                        this.loadingEnd();
                        this._isLoadingFeatures = false;
                        this.selectedFilesHash = "";
                        this.errorDialogVisible = true;
                        this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_read");
                        this.errorDialogType = "server_error";
                    }
                );
            } else if (!this._isLoadingFeatures && this.avaliableFeatures.length === 0) {
                var self = this;
                this.loadingStart();
                this._isLoadingFeatures = true;
                this.$store.dispatch("hydrateSimonAnalysisFeatures", this.selectedFiles).then(
                    function () {
                        self.loadingEnd();
                        self._isLoadingFeatures = false;
                        self.$nextTick(function () {
                            self.runPostFeaturesHydration(activeFileId, false);
                        });
                    },
                    function () {
                        self.loadingEnd();
                        self._isLoadingFeatures = false;
                    }
                );
            } else if (!this._isLoadingFeatures) {
                this.runPostFeaturesHydration(activeFileId, false);
            }
        },
        checkIsValidOutcome(selectedOutcomes) {
            var mode = this.outcomeMode || "classification";
            let unique_count = 0;
            if (Array.isArray(selectedOutcomes) && selectedOutcomes.length > 0) {
                for (let i = 0; i < selectedOutcomes.length; i++) {
                    var outcome = selectedOutcomes[i];
                    var defaultUnique = mode === "regression" ? 10 : 2;
                    var outcomeUnique = defaultUnique;
                    if (outcome && "unique_count" in outcome && typeof outcome.unique_count !== "undefined") {
                        if (outcome.unique_count !== false && outcome.unique_count !== null) {
                            outcomeUnique = Number(outcome.unique_count);
                            if (!isFinite(outcomeUnique)) {
                                outcomeUnique = defaultUnique;
                            }
                        }
                    }

                    if (mode === "regression") {
                        if (outcomeUnique < 5) {
                            unique_count = outcomeUnique;
                            this.errorDialogVisible = true;
                            this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_regression");
                            this.errorDialogType = "general_error";
                            this.selectedOutcome = [];
                            break;
                        }
                    } else if (mode === "survival") {
                        if (outcomeUnique !== 2) {
                            unique_count = outcomeUnique;
                            this.errorDialogVisible = true;
                            this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_survival");
                            this.errorDialogType = "general_error";
                            this.selectedOutcome = [];
                            break;
                        }
                    } else if (outcomeUnique < 2) {
                        unique_count = outcomeUnique;
                        this.errorDialogVisible = true;
                        this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_classification");
                        this.errorDialogType = "general_error";
                        this.selectedOutcome = [];
                        break;
                    }
                    if (outcomeUnique > unique_count) {
                        unique_count = outcomeUnique;
                    }
                }
            }

            this.filterPackages(unique_count);
            this.applyPendingPresetHintIfReady();
            this.applyPendingClonePackagesIfReady();
        },
        filterPackages(unique_count) {
            var mode = this.outcomeMode || "classification";
            // Enable custom packages based on outcome mode & unique outcome values without mutating frozen Vuex entries
            var availRes = mapPackagesDisabledImmutably(this.avaliablePackages, mode, unique_count);
            if (availRes.changed) {
                this.$store.dispatch("setSimonAvaliablePackages", availRes.next);
            }

            var selRes = mapPackagesDisabledImmutably(this.selectedPackages, mode, unique_count);
            if (selRes.changed) {
                this.$store.dispatch("setSimonSelectedPackages", selRes.next);
            }
        }
    },
    watch: {
        outcomeMode: function() {
            this.checkIsValidOutcome(this.selectedOutcome);
        },
        selectedOutcome: function (selectedOutcomes) {
            this.checkIsValidOutcome(selectedOutcomes);
        },
        selectedFiles: function (newFiles) {
            if (this.missingFileId === null && Array.isArray(newFiles) && newFiles.length > 0) {
                this.syncFileQuery();
            }
        },
        "$route.query.cloneQueue": function (newVal) {
            if (!this.$route || this.$route.path !== "/apps/supervised-learning/start-analysis") {
                return;
            }
            var parsed = parsePositiveInt(newVal);
            if (parsed !== null) {
                this.ensureFileAndInit(false);
            }
        },
        pendingCloneAnalysisConfig: function (newVal) {
            if (!newVal || !this.$route || this.$route.path !== "/apps/supervised-learning/start-analysis") {
                return;
            }
            if (!this._isLoadingFeatures && !this.hydratingCloneConfig) {
                this.ensureFileAndInit(false);
            }
        },
        "$route.query.file": function (newVal) {
            if (!this.$route || this.$route.path !== "/apps/supervised-learning/start-analysis") {
                return;
            }
            var parsed = parsePositiveInt(newVal);
            if (parsed === null) {
                return;
            }
            var first = Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
            var currentId = first ? parsePositiveInt(first.id) : null;
            if (parsed !== currentId && parsed !== this.missingFileId) {
                this.ensureFileAndInit(false);
            } else if (parsed === currentId && !this._isLoadingFeatures && !this.hydratingFile) {
                var currentHash = createHashFromArrayID(this.selectedFiles);
                if (this.selectedFilesHash !== currentHash) {
                    this.initFeatures(false);
                } else {
                    this.runPostFeaturesHydration(currentId, false);
                }
            }
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.analysis-missing-file {
    max-width: 640px;
    margin: 24px auto;
    padding: 16px;
    background-color: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

    .analysis-missing-file-actions {
        margin-top: 14px;
    }
}

.analysis-clone-missing-card {
    max-width: 720px;
    margin: 20px auto;
    padding: 16px 18px;
    background-color: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);

    .clone-replacement-body {
        margin-top: 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .clone-replacement-label {
        font-size: 13px;
        font-weight: 600;
        color: #1e293b;
    }

    .clone-replacement-loading,
    .clone-replacement-empty {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12.5px;
        color: #64748b;
        padding: 6px 0;
    }

    .clone-replacement-select {
        width: 100%;
    }

    .clone-replacement-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 4px;

        .el-button + .el-button {
            margin-left: 0;
        }
    }
}

.clone-rep-opt-name {
    float: left;
    font-weight: 500;
}

.clone-rep-opt-meta {
    float: right;
    color: #94a3b8;
    font-size: 12px;
    margin-left: 12px;
}

.analysis-clone-banner {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
    padding: 10px 14px;
    background: linear-gradient(180deg, #f8fbff 0%, #eff6ff 100%);
    border: 1px solid #bfdbfe;
    border-left: 3px solid #2563eb;
    border-radius: 10px;
    color: #0f172a;

    .acb-main {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        flex: 1;
        min-width: 0;
    }

    .acb-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 7px;
        background: #dbeafe;
        color: #1d4ed8;
        font-size: 14px;
        flex-shrink: 0;
        margin-top: 1px;
    }

    .acb-copy {
        flex: 1;
        min-width: 0;
    }

    .acb-title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px 8px;
    }

    .acb-title {
        font-size: 13px;
        font-weight: 600;
        color: #1e3a8a;
        line-height: 1.35;
    }

    .acb-fix-pill,
    .acb-replacement-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.35;
    }

    .acb-fix-pill {
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #065f46;
    }

    .acb-replacement-pill {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        color: #334155;
    }

    .acb-note,
    .acb-warn {
        margin: 4px 0 0;
        font-size: 12px;
        line-height: 1.4;
        display: flex;
        align-items: flex-start;
        gap: 5px;
        word-break: break-word;

        i {
            margin-top: 2px;
            flex-shrink: 0;
        }
    }

    .acb-note {
        color: #1e40af;
    }

    .acb-warn {
        color: #b45309;
    }

    .acb-dismiss {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        padding: 0;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: #64748b;
        cursor: pointer;
        flex-shrink: 0;

        &:hover,
        &:focus-visible {
            background: rgba(37, 99, 235, 0.1);
            color: #1e3a8a;
        }
    }
}

.analysis-content-wrap {
    min-height: 240px;
}

.analysis-stepper {
    display: flex;
    align-items: center;
    gap: 10px;
    background-color: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px 14px;
    margin-bottom: 14px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    box-sizing: border-box;
    scrollbar-width: none;

    &::-webkit-scrollbar {
        display: none;
    }

    .stepper-step {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        flex: 0 0 auto;
        padding: 4px 10px 4px 6px;
        border-radius: 999px;
        background-color: #f8fafc;
        border: 1px solid #e2e8f0;
        color: #64748b;
        transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;

        .stepper-badge {
            width: 22px;
            height: 22px;
            border-radius: 50%;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 11.5px;
            font-weight: 700;
            flex-shrink: 0;
            background-color: #e2e8f0;
            color: #475569;
            transition: background-color 0.16s ease, color 0.16s ease;
        }

        .stepper-text {
            display: inline-flex;
            align-items: baseline;
            gap: 6px;
            white-space: nowrap;
        }

        .stepper-label {
            font-size: 12.5px;
            font-weight: 600;
            line-height: 1.2;
        }

        .stepper-meta {
            font-size: 11px;
            font-weight: 600;
            padding: 1px 6px;
            border-radius: 999px;
            background-color: rgba(15, 23, 42, 0.06);
            color: inherit;
            line-height: 1.3;
        }

        &.is-active {
            background-color: #eff6ff;
            border-color: #bfdbfe;
            color: #1d4ed8;

            .stepper-badge {
                background-color: #2563eb;
                color: #ffffff;
            }
        }

        &.is-done {
            background-color: #ecfdf5;
            border-color: #a7f3d0;
            color: #065f46;

            .stepper-badge {
                background-color: #10b981;
                color: #ffffff;
            }

            .stepper-meta {
                background-color: #d1fae5;
                color: #047857;
            }
        }

        &.is-ready {
            background-color: #eef2ff;
            border-color: #a5b4fc;
            color: #3730a3;

            .stepper-badge {
                background-color: #4f46e5;
                color: #ffffff;
            }

            .stepper-meta {
                background-color: #e0e7ff;
                color: #3730a3;
            }
        }
    }

    .stepper-connector {
        flex: 1 1 20px;
        min-width: 14px;
        height: 2px;
        border-radius: 2px;
        background-color: #e2e8f0;
        transition: background-color 0.16s ease;

        &.is-done {
            background-color: #6ee7b7;
        }
    }
}

@media only screen and (max-width: 767px) {
    .analysis-stepper {
        gap: 6px;
        padding: 8px 10px;
        margin-bottom: 12px;

        .stepper-step {
            gap: 5px;
            padding: 3px 8px 3px 4px;

            .stepper-badge {
                width: 20px;
                height: 20px;
                font-size: 11px;
            }

            .stepper-label {
                font-size: 11.5px;
            }

            .stepper-meta {
                display: none;
            }
        }

        .stepper-connector {
            min-width: 10px;
            flex: 0 0 10px;
        }
    }
}
</style>
