<template>
    <div class="app-container">
        <div
            v-if="selectedFiles.length > 0"
            class="analysis-content-wrap"
            v-loading="isLoading"
            :element-loading-text="$t('globals.page_loading')"
        >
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
import { FileDetails, PackageSelection, StartButton } from "./components";
import htmlentities from "@/utils/3rdparty/htmlentities";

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
    },
    mounted() {
        console.log("mounted: analysis");
        this._hasMounted = true;
        this.initFeatures();
    },
    activated() {
        if (this._hasMounted) {
            this._hasMounted = false;
            return;
        }
        if (this.selectedFiles.length === 0) {
            return;
        }
        var currentHash = createHashFromArrayID(this.selectedFiles);
        var hasPackages = this.avaliablePackages.length > 0 || this.selectedPackages.length > 0;
        if (!hasPackages || this.selectedFilesHash !== currentHash) {
            this.initFeatures(!hasPackages);
        }
    },
    deactivated() {
        this._hasMounted = false;
    },
    beforeDestroy() {
        this.loadingCount = 0;
    },
    methods: {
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
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.analysis-content-wrap {
    min-height: 240px;
}
</style>
