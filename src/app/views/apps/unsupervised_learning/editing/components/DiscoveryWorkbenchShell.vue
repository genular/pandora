<template>
    <div class="dwb-shell" :class="{ 'is-mobile': isCompact }">
        <!-- 4-Card Responsive KPI Header Strip -->
        <div v-if="kpiCards && kpiCards.length > 0" class="dwb-kpi-grid">
            <div
                v-for="(card, idx) in kpiCards"
                :key="'kpi-' + idx + '-' + card.label"
                class="dwb-kpi-card"
                :class="card.tone ? 'is-' + card.tone : ''"
            >
                <div class="dwb-kpi-label">{{ card.label }}</div>
                <div class="dwb-kpi-value tabular-num" :title="String(card.value)">{{ card.value }}</div>
                <div v-if="card.sub" class="dwb-kpi-sub" :title="card.sub">{{ card.sub }}</div>
            </div>
        </div>

        <!-- Unified Stage Action Bar -->
        <div class="dwb-stage-bar">
            <div class="dwb-stage-bar-left">
                <span v-if="title" class="dwb-stage-title">{{ title }}</span>
                <slot name="bar-left"></slot>
            </div>
            <div class="dwb-stage-bar-right">
                <el-radio-group
                    v-if="showStageToggle"
                    :value="effectiveStageView"
                    size="mini"
                    class="dwb-mode-toggle"
                    @input="handleStageChange"
                >
                    <el-radio-button :label="'interactive'" :disabled="interactiveDisabled">
                        <i class="el-icon-magic-stick"></i> {{ $t("globals.common.interactive") }}
                    </el-radio-button>
                    <el-radio-button :label="'publication'">
                        <i class="el-icon-document"></i> {{ $t("globals.common.publication") }}
                    </el-radio-button>
                    <el-radio-button v-if="!isCompact && allowSplit && !interactiveDisabled" :label="'split'">
                        <i class="el-icon-s-grid"></i> {{ $t("globals.common.split") }}
                    </el-radio-button>
                </el-radio-group>

                <el-button
                    v-if="hasStyleSlot"
                    size="mini"
                    :type="styleDrawerOpen ? 'primary' : 'default'"
                    plain
                    icon="el-icon-setting"
                    class="dwb-style-btn"
                    @click="styleDrawerOpen = !styleDrawerOpen"
                >
                    {{ resolvedStyleButtonLabel }}
                </el-button>

                <slot name="bar-actions"></slot>
            </div>
        </div>

        <!-- Optional Notice Slot (e.g. interactive size-cap chip) -->
        <slot name="notice"></slot>

        <!-- Primary Stage Body -->
        <div class="dwb-stage-body" :class="'view-' + effectiveStageView">
            <slot :effective-view="effectiveStageView"></slot>
        </div>

        <!-- Collapsible Publication R Style Drawer -->
        <el-drawer
            v-if="hasStyleSlot"
            :title="resolvedStyleDrawerTitle"
            :visible.sync="styleDrawerOpen"
            direction="rtl"
            :size="isCompact ? '92%' : '390px'"
            append-to-body
            custom-class="dwb-style-drawer"
        >
            <div class="dwb-style-drawer-body">
                <p class="dwb-style-drawer-hint">
                    {{ $t("views.apps.unsupervised_learning.editing.components.DiscoveryWorkbenchShell.style_drawer_hint") }}
                </p>
                <slot name="style-drawer"></slot>
            </div>
        </el-drawer>
    </div>
</template>

<script>
export default {
    name: "DiscoveryWorkbenchShell",
    props: {
        title: {
            type: String,
            default: ""
        },
        kpiCards: {
            type: Array,
            default: function() {
                return [];
            }
        },
        stageView: {
            type: String,
            default: "interactive"
        },
        showStageToggle: {
            type: Boolean,
            default: true
        },
        interactiveDisabled: {
            type: Boolean,
            default: false
        },
        allowSplit: {
            type: Boolean,
            default: true
        },
        styleButtonLabel: {
            type: String,
            default: ""
        },
        styleDrawerTitle: {
            type: String,
            default: ""
        }
    },
    data: function() {
        return {
            styleDrawerOpen: false,
            viewportWidth: typeof window !== "undefined" ? window.innerWidth : 1440
        };
    },
    computed: {
        resolvedStyleButtonLabel: function() {
            return this.styleButtonLabel || this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryWorkbenchShell.style_button_label");
        },
        resolvedStyleDrawerTitle: function() {
            return this.styleDrawerTitle || this.$t("views.apps.unsupervised_learning.editing.components.DiscoveryWorkbenchShell.style_drawer_title");
        },
        isCompact: function() {
            return this.viewportWidth < 960;
        },
        hasStyleSlot: function() {
            return Boolean(this.$slots["style-drawer"]);
        },
        effectiveStageView: function() {
            if (this.interactiveDisabled) {
                return "publication";
            }
            if (this.stageView === "split" && (this.isCompact || !this.allowSplit)) {
                return "interactive";
            }
            if (this.stageView === "publication" || this.stageView === "split") {
                return this.stageView;
            }
            return "interactive";
        }
    },
    mounted: function() {
        this._onResize = this.handleResize.bind(this);
        if (typeof window !== "undefined") {
            window.addEventListener("resize", this._onResize, { passive: true });
        }
    },
    beforeDestroy: function() {
        if (typeof window !== "undefined" && this._onResize) {
            window.removeEventListener("resize", this._onResize);
        }
    },
    methods: {
        handleResize: function() {
            this.viewportWidth = window.innerWidth;
        },
        handleStageChange: function(nextMode) {
            this.$emit("update:stageView", nextMode);
            this.$emit("stage-change", nextMode);
        }
    }
};
</script>

<style scoped>
.dwb-shell {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    min-width: 0;
}
.dwb-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
}
.dwb-kpi-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #6366f1;
    border-radius: 8px;
    padding: 10px 12px;
    min-width: 0;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}
.dwb-kpi-card.is-emerald {
    border-left-color: #10b981;
}
.dwb-kpi-card.is-amber {
    border-left-color: #f59e0b;
}
.dwb-kpi-card.is-rose {
    border-left-color: #ef4444;
}
.dwb-kpi-card.is-slate {
    border-left-color: #64748b;
}
.dwb-kpi-card.is-blue {
    border-left-color: #3b82f6;
}
.dwb-kpi-label {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dwb-kpi-value {
    margin-top: 3px;
    font-size: 18px;
    font-weight: 700;
    color: #0f172a;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dwb-kpi-sub {
    margin-top: 2px;
    font-size: 11px;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.tabular-num {
    font-variant-numeric: tabular-nums;
}
.dwb-stage-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 8px 12px;
}
.dwb-stage-bar-left,
.dwb-stage-bar-right {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
}
.dwb-stage-title {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
}
.dwb-mode-toggle ::v-deep .el-radio-button.is-disabled .el-radio-button__inner {
    color: #64748b;
    background: #f1f5f9;
    border-color: #e2e8f0;
    opacity: 0.72;
}
.dwb-stage-body {
    width: 100%;
    min-width: 0;
}
.dwb-style-drawer-body {
    padding: 0 18px 24px;
    overflow-y: auto;
    height: calc(100vh - 76px);
}
.dwb-style-drawer-hint {
    margin: 0 0 14px;
    padding: 8px 10px;
    font-size: 12px;
    line-height: 1.45;
    color: #475569;
    background: #f1f5f9;
    border-radius: 6px;
}
@media (max-width: 959px) {
    .dwb-kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .dwb-kpi-value {
        font-size: 15px;
    }
    .dwb-stage-bar {
        padding: 8px;
    }
}
</style>
