<template>
    <div class="dashboard-inner-container">
        <panel-group></panel-group>

        <!-- Slim collapsible 3-step onboarding banner -->
        <section v-if="!hideQuickstart" class="quickstart-banner" :aria-label="$t('views.dashboard.admin.quickstart.aria_label')">
            <div class="qs-header">
                <div class="qs-header-left">
                    <span class="qs-header-icon" aria-hidden="true">
                        <i class="el-icon-guide"></i>
                    </span>
                    <div class="qs-header-titles">
                        <span class="qs-title">{{ $t("views.dashboard.admin.quickstart.title") }}</span>
                        <span class="qs-hint">{{ $t("views.dashboard.admin.quickstart.hint") }}</span>
                    </div>
                </div>
                <el-button
                    type="text"
                    size="mini"
                    class="qs-hide-btn"
                    icon="el-icon-close"
                    @click="setQuickstartHidden(true)"
                >{{ $t("views.dashboard.admin.quickstart.hide") }}</el-button>
            </div>

            <div class="qs-steps">
                <!-- Step 1: Select Dataset -->
                <div
                    class="qs-step is-clickable"
                    :class="{ 'is-done': hasSelectedFile }"
                    role="button"
                    tabindex="0"
                    @click="navigateTo('/workspace/index')"
                    @keydown.enter="navigateTo('/workspace/index')"
                    @keydown.space.prevent="navigateTo('/workspace/index')"
                >
                    <span class="qs-step-badge" :class="{ 'is-done': hasSelectedFile }" aria-hidden="true">
                        <i v-if="hasSelectedFile" class="el-icon-check"></i>
                        <template v-else>1</template>
                    </span>
                    <div class="qs-step-content">
                        <div class="qs-step-title-row">
                            <i class="el-icon-folder-opened qs-step-icon" aria-hidden="true"></i>
                            <span class="qs-step-title">{{ $t("views.dashboard.admin.quickstart.step_1_title") }}</span>
                        </div>
                        <div class="qs-step-desc" :title="step1Subtitle">
                            {{ step1Subtitle }}
                        </div>
                    </div>
                    <i class="el-icon-arrow-right qs-step-arrow" aria-hidden="true"></i>
                </div>

                <!-- Step 2: Discover or Train -->
                <div
                    class="qs-step"
                    :class="{ 'is-clickable': !hasSelectedCsv, 'is-ready': hasSelectedCsv }"
                    :role="hasSelectedCsv ? null : 'button'"
                    :tabindex="hasSelectedCsv ? null : 0"
                    @click="handleStep2Click"
                    @keydown.enter="handleStep2Click"
                    @keydown.space.prevent="handleStep2Click"
                >
                    <span class="qs-step-badge" aria-hidden="true">2</span>
                    <div class="qs-step-content">
                        <div class="qs-step-title-row">
                            <i class="el-icon-cpu qs-step-icon" aria-hidden="true"></i>
                            <span class="qs-step-title">{{ $t("views.dashboard.admin.quickstart.step_2_title") }}</span>
                        </div>
                        <div v-if="hasSelectedCsv" class="qs-pill-actions">
                            <button
                                type="button"
                                class="qs-pill qs-pill-discovery"
                                @click.stop="navigateTo('/apps/unsupervised-learning/start-exploration')"
                            >
                                <i class="el-icon-data-line" aria-hidden="true"></i>
                                <span>{{ $t("views.dashboard.admin.quickstart.step_2_discovery") }}</span>
                            </button>
                            <button
                                type="button"
                                class="qs-pill qs-pill-ml"
                                @click.stop="navigateTo('/apps/supervised-learning/start-analysis')"
                            >
                                <i class="el-icon-cpu" aria-hidden="true"></i>
                                <span>{{ $t("views.dashboard.admin.quickstart.step_2_train_ml") }}</span>
                            </button>
                        </div>
                        <div v-else class="qs-step-desc">
                            {{ $t("views.dashboard.admin.quickstart.step_2_empty") }}
                        </div>
                    </div>
                    <i v-if="!hasSelectedCsv" class="el-icon-arrow-right qs-step-arrow" aria-hidden="true"></i>
                </div>

                <!-- Step 3: Explore Results -->
                <div
                    class="qs-step is-clickable"
                    :class="{ 'is-done': hasSelectedQueue }"
                    role="button"
                    tabindex="0"
                    @click="handleStep3Click"
                    @keydown.enter="handleStep3Click"
                    @keydown.space.prevent="handleStep3Click"
                >
                    <span class="qs-step-badge" :class="{ 'is-done': hasSelectedQueue }" aria-hidden="true">
                        <i v-if="hasSelectedQueue" class="el-icon-check"></i>
                        <template v-else>3</template>
                    </span>
                    <div class="qs-step-content">
                        <div class="qs-step-title-row">
                            <i class="el-icon-data-analysis qs-step-icon" aria-hidden="true"></i>
                            <span class="qs-step-title">{{ $t("views.dashboard.admin.quickstart.step_3_title") }}</span>
                        </div>
                        <div class="qs-step-desc" :title="step3Subtitle">
                            {{ step3Subtitle }}
                        </div>
                    </div>
                    <i class="el-icon-arrow-right qs-step-arrow" aria-hidden="true"></i>
                </div>
            </div>
        </section>

        <div v-else class="quickstart-collapsed-bar">
            <button type="button" class="qs-show-link" @click="setQuickstartHidden(false)">
                <i class="el-icon-guide" aria-hidden="true"></i>
                <span>{{ $t("views.dashboard.admin.quickstart.show_guide") }}</span>
            </button>
        </div>

        <el-row>
            <el-col
                ref="queueSection"
                :span="24"
                class="queue-table-col"
                :class="{ 'is-queue-highlighted': highlightQueue }"
            >
                <queue-table>
                    <template slot="toolbar-extra">
                        <el-button
                            class="filter-item tutorial-toolbar-btn"
                            icon="el-icon-question"
                            size="small"
                            type="info"
                            plain
                            @click.prevent.stop="startGuide"
                        >{{ $t("globals.buttons.guide.title") }}</el-button>
                    </template>
                </queue-table>
            </el-col>
        </el-row>

        <quick-tour
            :visible.sync="tourVisible"
            :steps="tourSteps"
            :next-label="tourNextLabel"
            :prev-label="tourPrevLabel"
            :done-label="tourDoneLabel"
            :skip-label="tourSkipLabel"
        />
    </div>
</template>
<script>
import QuickTour from "@/components/QuickTour";
import { buildTourSteps, tutorial } from "./tutorial";
import { PanelGroup, QueueTable } from "./components";

const QUICKSTART_STORAGE_KEY = "pandora-hide-quickstart";

function readQuickstartHidden() {
    try {
        if (typeof window !== "undefined" && window.localStorage) {
            return window.localStorage.getItem(QUICKSTART_STORAGE_KEY) === "true";
        }
    } catch (e) {
        // Ignore storage access errors in private browsing contexts
    }
    return false;
}

export default {
    name: "dashboard-admin",
    components: {
        PanelGroup,
        QueueTable,
        QuickTour,
    },
    data() {
        return {
            tourVisible: false,
            tourSteps: [],
            hideQuickstart: readQuickstartHidden(),
            highlightQueue: false,
        };
    },
    computed: {
        selectedFiles() {
            return this.$store.getters.selectedFiles || [];
        },
        selectedQueueID() {
            return this.$store.getters.pandoraExplorationSelectedQueueID;
        },
        hasSelectedFile() {
            return Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0;
        },
        activeFile() {
            return this.hasSelectedFile ? this.selectedFiles[0] : null;
        },
        hasSelectedCsv() {
            if (!this.activeFile) {
                return false;
            }
            const ext = String(this.activeFile.extension || "").replace(/^\./, "").toLowerCase();
            if (ext === "csv") {
                return true;
            }
            const base = String(this.activeFile.basename || "").toLowerCase();
            return base.slice(-4) === ".csv";
        },
        hasSelectedQueue() {
            return (
                this.selectedQueueID !== null &&
                typeof this.selectedQueueID !== "undefined" &&
                String(this.selectedQueueID).trim() !== ""
            );
        },
        step1Subtitle() {
            if (this.activeFile && this.activeFile.basename) {
                return this.$t("views.dashboard.admin.quickstart.step_1_ready", { filename: this.activeFile.basename });
            }
            return this.$t("views.dashboard.admin.quickstart.step_1_empty");
        },
        step3Subtitle() {
            if (this.hasSelectedQueue) {
                return this.$t("views.dashboard.admin.quickstart.step_3_ready", { id: this.selectedQueueID });
            }
            return this.$t("views.dashboard.admin.quickstart.step_3_empty");
        },
        tourNextLabel() {
            return this.$t("globals.buttons.guide.nextBtnText");
        },
        tourPrevLabel() {
            return this.$t("globals.buttons.guide.prevBtnText");
        },
        tourDoneLabel() {
            return this.$t("globals.buttons.guide.doneBtnText");
        },
        tourSkipLabel() {
            return this.$t("globals.buttons.guide.closeBtnText");
        },
    },
    created() {
        this._queueHighlightTimer = null;
    },
    mounted() {
        console.log("mounted: dashboard");
        this.$root.$on("pandora:start-guide", this.startGuide);
    },
    beforeDestroy() {
        this.$root.$off("pandora:start-guide", this.startGuide);
        if (this._queueHighlightTimer) {
            clearTimeout(this._queueHighlightTimer);
            this._queueHighlightTimer = null;
        }
    },
    methods: {
        tutorial,
        setQuickstartHidden(hidden) {
            this.hideQuickstart = Boolean(hidden);
            try {
                if (typeof window !== "undefined" && window.localStorage) {
                    if (this.hideQuickstart) {
                        window.localStorage.setItem(QUICKSTART_STORAGE_KEY, "true");
                    } else {
                        window.localStorage.removeItem(QUICKSTART_STORAGE_KEY);
                    }
                }
            } catch (e) {
                // Ignore storage write errors
            }
        },
        navigateTo(path) {
            if (path && this.$router && (!this.$route || this.$route.path !== path)) {
                this.$router.push(path);
            }
        },
        handleStep2Click() {
            if (!this.hasSelectedCsv) {
                this.navigateTo("/workspace/index");
            }
        },
        handleStep3Click() {
            if (this.hasSelectedQueue) {
                this.navigateTo("/apps/supervised-learning/start-exploration");
                return;
            }
            const colComp = this.$refs.queueSection;
            const el = colComp && colComp.$el ? colComp.$el : colComp;
            if (el && typeof el.scrollIntoView === "function") {
                try {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                } catch (e) {
                    el.scrollIntoView(true);
                }
            }
            this.highlightQueue = true;
            if (this._queueHighlightTimer) {
                clearTimeout(this._queueHighlightTimer);
            }
            this._queueHighlightTimer = setTimeout(() => {
                this.highlightQueue = false;
                this._queueHighlightTimer = null;
            }, 1800);
            this.$message({
                type: "info",
                message: this.$t("views.dashboard.admin.quickstart.step_3_toast"),
                duration: 3500,
            });
        },
        startGuide() {
            // Rebuild steps lazily so active i18n language labels are always applied
            this.tourSteps = buildTourSteps(this);
            this.tourVisible = false;
            this.$nextTick(() => {
                this.tourVisible = true;
            });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.quickstart-banner {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    margin-bottom: 12px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.qs-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
}

.qs-header-left {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
}

.qs-header-icon {
    flex: 0 0 auto;
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: #eff6ff;
    color: #2563eb;
    border: 1px solid #dbeafe;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
}

.qs-header-titles {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 2px 8px;
    min-width: 0;
}

.qs-title {
    font-size: 13.5px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.3;
}

.qs-hint {
    font-size: 12px;
    color: #64748b;
    line-height: 1.35;
}

.qs-hide-btn {
    flex: 0 0 auto;
    color: #64748b;
    padding: 3px 6px;
    font-size: 12px;
    border-radius: 6px;

    &:hover,
    &:focus {
        color: #0f172a;
        background: #f1f5f9;
    }
}

.qs-steps {
    display: flex;
    align-items: stretch;
    gap: 10px;
}

.qs-step {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;

    &.is-clickable {
        cursor: pointer;

        &:hover,
        &:focus {
            background: #ffffff;
            border-color: #cbd5e1;
            box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);
            outline: none;

            .qs-step-arrow {
                color: #2563eb;
                transform: translateX(2px);
            }
        }
    }

    &.is-done {
        background: #f0fdf4;
        border-color: #bbf7d0;

        &.is-clickable:hover,
        &.is-clickable:focus {
            background: #ecfdf5;
            border-color: #86efac;
        }
    }

    &.is-ready {
        background: #f8fafc;
        border-color: #c7d2fe;
    }
}

.qs-step-badge {
    flex: 0 0 auto;
    width: 24px;
    height: 24px;
    border-radius: 999px;
    background: #e2e8f0;
    color: #334155;
    font-size: 11.5px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-variant-numeric: tabular-nums;

    &.is-done {
        background: #059669;
        color: #ffffff;
        font-size: 12px;
    }
}

.qs-step-content {
    flex: 1 1 auto;
    min-width: 0;
}

.qs-step-title-row {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-bottom: 2px;
}

.qs-step-icon {
    font-size: 13px;
    color: #475569;
    flex: 0 0 auto;
}

.qs-step-title {
    font-size: 12.5px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.qs-step-desc {
    font-size: 11.5px;
    color: #64748b;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.qs-step.is-done .qs-step-desc {
    color: #065f46;
    font-weight: 500;
}

.qs-step-arrow {
    flex: 0 0 auto;
    font-size: 12px;
    color: #94a3b8;
    transition: color 0.18s ease, transform 0.18s ease;
}

.qs-pill-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    margin-top: 3px;
}

.qs-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
    border: 1px solid transparent;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

    &.qs-pill-discovery {
        background: #eef2ff;
        color: #1d4ed8;
        border-color: #c7d2fe;

        &:hover,
        &:focus {
            background: #e0e7ff;
            border-color: #93c5fd;
            outline: none;
        }
    }

    &.qs-pill-ml {
        background: #0f172a;
        color: #ffffff;
        border-color: #0f172a;

        &:hover,
        &:focus {
            background: #1e293b;
            border-color: #1e293b;
            outline: none;
        }
    }
}

.quickstart-collapsed-bar {
    display: flex;
    justify-content: flex-end;
    margin: -2px 0 8px;
}

.qs-show-link {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 0;
    background: transparent;
    color: #64748b;
    font-size: 11.5px;
    font-weight: 500;
    padding: 3px 8px;
    border-radius: 6px;
    cursor: pointer;

    &:hover,
    &:focus {
        color: #2563eb;
        background: #eff6ff;
        outline: none;
    }
}

.queue-table-col {
    margin-bottom: 24px;
    border-radius: 12px;
    transition: box-shadow 0.25s ease;

    &.is-queue-highlighted /deep/ .queue-card-shell {
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.18);
    }
}

@media (max-width: 960px) {
    .qs-steps {
        flex-direction: column;
        gap: 7px;
    }

    .qs-step {
        padding: 9px 11px;
    }
}

@media (max-width: 767px) {
    .quickstart-banner {
        padding: 10px 11px;
        margin-bottom: 10px;
        border-radius: 10px;
    }

    .qs-header {
        margin-bottom: 8px;
    }

    .qs-hint {
        display: block;
        width: 100%;
        font-size: 11.5px;
    }

    .qs-step-desc {
        white-space: normal;
        word-break: break-word;
    }

    .queue-table-col {
        margin-bottom: 20px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .qs-step,
    .qs-step-arrow,
    .qs-pill,
    .queue-table-col {
        transition: none !important;
    }
}
</style>
