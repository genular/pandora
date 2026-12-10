<template>
    <el-collapse v-model="openPanels" class="pub-style-drawer">
        <el-collapse-item name="styling">
            <template slot="title">
                <div class="drawer-header-title">
                    <i class="el-icon-setting drawer-icon" aria-hidden="true"></i>
                    <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.header_title") }}</span>
                    <span class="drawer-meta-pill">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.meta_pill", { theme: settings.theme, palette: settings.colorPalette, fontSize: settings.fontSize, gridSize: settings.gridSize }) }}
                    </span>
                </div>
            </template>

            <el-form :model="settings" label-position="top" size="mini" class="drawer-form-grid">
                <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_theme')">
                    <el-select v-model="settings.theme" style="width: 100%">
                        <el-option v-for="th in themeOptions" :key="th.id" :label="th.name" :value="th.id"></el-option>
                    </el-select>
                </el-form-item>

                <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_palette')">
                    <el-select v-model="settings.colorPalette" style="width: 100%">
                        <el-option v-for="pal in paletteOptions" :key="pal.id" :label="pal.label" :value="pal.id"></el-option>
                    </el-select>
                </el-form-item>

                <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_font_size')">
                    <el-input-number v-model="settings.fontSize" :min="8" :max="28" :step="1" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>

                <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_point_size')">
                    <el-input-number v-model="settings.pointSize" :min="0.4" :max="5" :step="0.2" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>

                <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_label_size')">
                    <el-input-number v-model="settings.labelSize" :min="2" :max="10" :step="0.2" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>

                <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_aspect_ratio')">
                    <el-input-number v-model="settings.aspect_ratio" :min="0.8" :max="2.5" :step="0.05" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>

                <el-form-item :label="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_canvas_height')">
                    <el-input-number v-model="settings.plot_size" :min="6" :max="24" :step="1" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>

                <el-form-item>
                    <template slot="label">
                        <span class="pandora-field-label-row drawer-label-help">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_grid_resolution") }}</span>
                            <help-tooltip
                                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_grid_resolution')"
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.help_grid_resolution')"
                                :max-width="300"
                                placement="top"
                            ></help-tooltip>
                        </span>
                    </template>
                    <el-input-number v-model="settings.gridSize" :min="10" :max="40" :step="5" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>

                <el-form-item>
                    <template slot="label">
                        <span class="pandora-field-label-row drawer-label-help">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_max_ice") }}</span>
                            <help-tooltip
                                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_max_ice')"
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.help_max_ice')"
                                :max-width="300"
                                placement="top"
                            ></help-tooltip>
                        </span>
                    </template>
                    <el-input-number v-model="settings.maxIceCurves" :min="20" :max="120" :step="10" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>

                <el-form-item>
                    <template slot="label">
                        <span class="pandora-field-label-row drawer-label-help">
                            <span>{{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_shapley_draws") }}</span>
                            <help-tooltip
                                :title="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.label_shapley_draws')"
                                :content="$t('views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.help_shapley_draws')"
                                :max-width="300"
                                placement="top"
                            ></help-tooltip>
                        </span>
                    </template>
                    <el-input-number v-model="settings.shapleySampleSize" :min="25" :max="150" :step="15" controls-position="right" style="width: 100%"></el-input-number>
                </el-form-item>
            </el-form>

            <div class="drawer-actions-bar">
                <div class="drawer-actions-left">
                    <el-button size="mini" plain round icon="el-icon-refresh-left" @click="$emit('reset-defaults')">
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.reset_defaults") }}
                    </el-button>
                    <el-button
                        v-if="saveObjectHash"
                        size="mini"
                        type="warning"
                        plain
                        round
                        icon="el-icon-download"
                        @click="$emit('download-rdata')"
                    >
                        {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.download_rdata") }}
                    </el-button>
                </div>
                <el-button
                    size="mini"
                    type="primary"
                    round
                    icon="el-icon-picture-outline"
                    :loading="loading"
                    @click="$emit('apply')"
                >
                    {{ $t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.apply_rerender") }}
                </el-button>
            </div>
        </el-collapse-item>
    </el-collapse>
</template>

<script>
import plotThemes from "@/assets/plots/themes.json";
import colorPalettes from "@/assets/plots/color_palettes.json";

export default {
    name: "PublicationStyleDrawer",
    props: {
        settings: {
            type: Object,
            required: true,
        },
        saveObjectHash: {
            type: String,
            default: "",
        },
        loading: {
            type: Boolean,
            default: false,
        },
    },
    data: function () {
        return {
            openPanels: [],
        };
    },
    computed: {
        themeOptions: function () {
            return Array.isArray(plotThemes) && plotThemes.length > 0
                ? plotThemes
                : [
                      {
                          id: "theme_bw",
                          name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.theme_bw"),
                      },
                      {
                          id: "theme_minimal",
                          name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.theme_minimal"),
                      },
                      {
                          id: "theme_classic",
                          name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.theme_classic"),
                      },
                      {
                          id: "theme_gray",
                          name: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.theme_gray"),
                      },
                  ];
        },
        paletteOptions: function () {
            var self = this;
            var extras = [
                {
                    id: "viridis",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.palette_viridis"),
                },
                {
                    id: "cividis",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.palette_cividis"),
                },
                {
                    id: "plasma",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.palette_plasma"),
                },
                {
                    id: "pandora",
                    label: this.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.palette_pandora"),
                },
            ];
            var base = Array.isArray(colorPalettes)
                ? colorPalettes.map(function (p) {
                      return {
                          id: p.id,
                          label: p.colorblind
                              ? self.$t("views.apps.supervised_learning.exploration.components.tabs.datasetsTab.components.tabs.modelInterpretationTab.style_drawer.palette_colorblind_fmt", {
                                    name: p.value,
                                })
                              : p.value,
                      };
                  })
                : [];
            return extras.concat(base);
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pub-style-drawer {
    margin-top: 12px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #ffffff;
    overflow: hidden;

    /deep/ .el-collapse-item__header {
        height: auto;
        min-height: 40px;
        line-height: 1.35;
        padding: 8px 14px;
        background: #f8fafc;
        border-bottom-color: #e2e8f0;
    }

    /deep/ .el-collapse-item__content {
        padding: 12px 14px;
    }
}

.drawer-header-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 12.5px;
    font-weight: 700;
    color: #334155;
}

.drawer-icon {
    color: #2563eb;
    font-size: 14px;
}

.drawer-meta-pill {
    font-size: 11px;
    font-weight: 500;
    color: #64748b;
    background: #e2e8f0;
    padding: 1px 8px;
    border-radius: 999px;
}

.drawer-form-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 8px 12px;

    /deep/ .el-form-item {
        margin-bottom: 4px;
    }
    /deep/ .el-form-item__label {
        padding-bottom: 2px;
        line-height: 1.3;
        font-size: 11.5px;
        font-weight: 600;
        color: #475569;
    }
}

.drawer-label-help {
    display: inline-flex;
    justify-content: flex-start;
    gap: 2px;
    margin-bottom: 0;
}

.drawer-actions-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
}

.drawer-actions-left {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}
</style>
