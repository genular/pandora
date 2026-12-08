<template>
    <div class="app-container">
        <div v-if="missingFileId !== null" class="analysis-missing-file">
            <el-alert
                type="warning"
                show-icon
                :closable="false"
                title="Dataset not available"
                :description="missingFileMessage"
            ></el-alert>
            <div class="analysis-missing-file-actions">
                <el-button type="primary" size="small" icon="el-icon-folder-opened" @click="goToWorkspace">
                    Go to Workspace
                </el-button>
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
            <nav class="analysis-stepper" aria-label="Analysis setup steps">
                <div
                    class="stepper-step"
                    :class="{ 'is-done': stepVariablesDone, 'is-active': !stepVariablesDone }"
                >
                    <span class="stepper-badge" aria-hidden="true">
                        <i v-if="stepVariablesDone" class="el-icon-check"></i>
                        <span v-else>1</span>
                    </span>
                    <span class="stepper-text">
                        <span class="stepper-label">Configure Variables</span>
                        <span v-if="stepVariablesDone" class="stepper-meta">
                            {{ selectedOutcome.length }} outcome{{ selectedOutcome.length === 1 ? "" : "s" }}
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
                        <span class="stepper-label">Choose ML Algorithms</span>
                        <span v-if="stepModelsDone" class="stepper-meta">
                            {{ selectedPackages.length }} selected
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
                        <span class="stepper-label">Validate &amp; Queue</span>
                        <span v-if="stepReadyToValidate" class="stepper-meta">Ready</span>
                    </span>
                </div>
            </nav>
            <file-details></file-details>
            <package-selection :preselectPackages="preselectPackages"></package-selection>
            <start-button></start-button>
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
            <span v-html="errorDialogMessage"></span>
            <span slot="footer" class="dialog-footer">
                <template v-if="errorDialogType === 'server_error'">
                    <el-button @click="cancelInitFeatures">{{ $t("views.apps.supervised_learning.analysis.index.dialog.buttons.cancel") }}</el-button>
                    <el-button type="primary" @click="reinitializeInitFeatures">{{ $t("views.apps.supervised_learning.analysis.index.dialog.buttons.try_again") }}</el-button>
                </template>
                <template v-else-if="errorDialogType === 'general_error'">
                    <el-button @click="errorDialogVisible = false">{{ $t("views.apps.supervised_learning.analysis.index.dialog.buttons.select_another") }}</el-button>
                </template>
                <span v-else>undefined error</span>
            </span>
        </el-dialog>
    </div>
</template>
<script>
import { createHashFromArrayID } from "@/utils/helpers";
import { replaceRouteQuery, parsePositiveInt } from "@/utils/viewState";
import { readFilesInUserDirectory as ApiReadFilesInUserDirectory } from "@/api/backend";
import { FileDetails, PackageSelection, StartButton } from "./components";
import htmlentities from "@/utils/3rdparty/htmlentities";

function buildSelectedFileRecord(file) {
    if (!file || typeof file !== "object") {
        return null;
    }
    var id = parsePositiveInt(file.id);
    var itemType = parseInt(file.item_type, 10) || 1;
    if (id === null || itemType === 3) {
        return null;
    }
    var rawExt = file.extension ? String(file.extension) : "";
    var cleanExt = rawExt.replace(/^\./, "");
    var dispName = file.display_filename ? String(file.display_filename) : "";
    var fullName = dispName;
    if (rawExt) {
        var dotExt = rawExt.charAt(0) === "." ? rawExt : "." + rawExt;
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

function computePackageDisabled(pkg, uniqueCount) {
    if (!pkg || typeof pkg !== "object") {
        return true;
    }
    var isClassification = pkg.classification === true || pkg.classification === 1 || pkg.classification === "1";
    if (uniqueCount < 2) {
        return true;
    }
    if (uniqueCount === 2) {
        return isClassification ? false : true;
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

function mapPackagesDisabledImmutably(list, uniqueCount) {
    if (!Array.isArray(list) || list.length === 0) {
        return { changed: false, next: [] };
    }
    var changed = false;
    var next = list.map(function (pkg) {
        var nextDisabled = computePackageDisabled(pkg, uniqueCount);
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
        StartButton,
    },
    data() {
        return {
            loadingCount: 0,
            hydratingFile: false,
            missingFileId: null,
            missingFileMessage: "",
            errorDialogVisible: false,
            errorDialogMessage: "",
            errorDialogType: "server_error",
            preselectPackages: [],
        };
    },
    computed: {
        isLoading() {
            return this.loadingCount > 0;
        },
        avaliablePackages: {
            get() {
                return this.$store.getters.pandoraAvaliablePackages;
            },
            set(value) {
                this.$store.dispatch("setSimonAvaliablePackages", value);
            },
        },
        selectedPackages: {
            get() {
                return this.$store.getters.pandoraSelectedPackages;
            },
            set(value) {
                this.$store.dispatch("setSimonSelectedPackages", value);
            },
        },
        selectedFiles: {
            get() {
                return this.$store.getters.selectedFiles;
            },
            set(value) {
                this.$store.dispatch("setSelectedFiles", value);
            },
        },
        selectedFilesHash: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedFileHash;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedFileHash", value);
            },
        },
        /** Current Selected Outcome */
        selectedOutcome: {
            get() {
                return this.$store.getters.pandoraAnalysisSelectedOutcome;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisSelectedOutcome", value);
            },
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
            return hasOutcome && hasPredictors;
        },
        stepModelsDone() {
            return Array.isArray(this.selectedPackages) && this.selectedPackages.length > 0;
        },
        stepReadyToValidate() {
            return this.stepVariablesDone && this.stepModelsDone;
        },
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
        this.hydratingFile = false;
    },
    beforeDestroy() {
        this._fileHydrateSeq = (this._fileHydrateSeq || 0) + 1;
        this.hydratingFile = false;
        this.loadingCount = 0;
    },
    methods: {
        goToWorkspace() {
            this.$router.push({
                path: "/workspace/index",
            });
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
        ensureFileAndInit(isActivated) {
            var seq = (this._fileHydrateSeq || 0) + 1;
            this._fileHydrateSeq = seq;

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
                            this.missingFileMessage = "Dataset #" + queryFileId + " could not be found in your workspace. It may have been deleted or moved.";
                            return;
                        }
                        if (!isCsvFileRecord(record)) {
                            this.missingFileId = queryFileId;
                            this.missingFileMessage = "Dataset #" + queryFileId + " is not a supported CSV file. Please select a CSV dataset in Workspace.";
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
                        this.missingFileMessage = "Dataset #" + queryFileId + " could not be loaded from your workspace. Please return to Workspace and select a dataset.";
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
                if (!hasPackages || this.selectedFilesHash !== currentHash) {
                    this.initFeatures(!hasPackages);
                }
            }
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
                path: "/workspace/index",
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
            /** Get selected CSV file Details needed in FileDetails sub-component */
            if (this.selectedFilesHash !== selectedFilesHash) {
                console.log("read new features: " + this.selectedFilesHash);
                this.loadingStart();

                this.$store.dispatch("setSimonAnalysisSelectedFileHash", selectedFilesHash);
                /** Get Features for selected file from back-end */
                this.$store.dispatch("setSimonAnalysisFeatures", this.selectedFiles).then(
                    (response) => {
                        this.loadingEnd();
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
                        }
                    },
                    (error) => {
                        console.log("Error Response: ", error);
                        this.loadingEnd();
                        this.selectedFilesHash = "";
                        this.errorDialogVisible = true;
                        this.errorDialogMessage = this.$t("views.apps.supervised_learning.analysis.index.dialog.messages.error_read");
                        this.errorDialogType = "server_error";
                    }
                );
            }
        },
        checkIsValidOutcome(selectedOutcomes) {
            let unique_count = 0;
            if (Array.isArray(selectedOutcomes) && selectedOutcomes.length > 0) {
                for (let i = 0; i < selectedOutcomes.length; i++) {
                    var outcome = selectedOutcomes[i];
                    var outcomeUnique = 2;
                    if (outcome && "unique_count" in outcome && typeof outcome.unique_count !== "undefined") {
                        if (outcome.unique_count !== false) {
                            outcomeUnique = outcome.unique_count;
                        } else {
                            // Fall-back for old versions where this is not calculated
                            outcomeUnique = 2;
                        }
                    } else {
                        // Fall-back for old versions where this is not calculated
                        outcomeUnique = 2;
                    }

                    if (outcomeUnique < 2) {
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
        },
        filterPackages(unique_count) {
            // Enable custom packages based on unique outcome values without mutating frozen Vuex entries
            var availRes = mapPackagesDisabledImmutably(this.avaliablePackages, unique_count);
            if (availRes.changed) {
                this.$store.dispatch("setSimonAvaliablePackages", availRes.next);
            }

            var selRes = mapPackagesDisabledImmutably(this.selectedPackages, unique_count);
            if (selRes.changed) {
                this.$store.dispatch("setSimonSelectedPackages", selRes.next);
            }
        },
    },
    watch: {
        selectedOutcome: function (selectedOutcomes) {
            this.checkIsValidOutcome(selectedOutcomes);
        },
        selectedFiles: function (newFiles) {
            if (this.missingFileId === null && Array.isArray(newFiles) && newFiles.length > 0) {
                this.syncFileQuery();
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
            }
        },
    },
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
