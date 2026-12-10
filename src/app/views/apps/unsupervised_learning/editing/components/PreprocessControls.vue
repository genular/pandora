<template>
    <el-form-item class="editing-preprocess-controls">
        <div class="field-label-row">
            <span class="field-label-text">{{ $t("views.apps.unsupervised_learning.editing.components.tabs.tSNETab.form.preprocess.title") }}</span>
            <help-tooltip :content="resolvedTooltipText" placement="top" />
        </div>

        <div v-if="showAssayPresets" class="editing-assay-presets-wrap">
            <span class="editing-assay-presets-label">
                {{ $t("views.apps.unsupervised_learning.editing.index.assay_presets.title") }}
            </span>
            <div class="editing-assay-presets" role="group" :aria-label="$t('views.apps.unsupervised_learning.editing.components.PreprocessControls.assay_presets_aria')">
                <el-tooltip
                    v-for="preset in assayPresets"
                    :key="'editing_ap_' + preset.key"
                    :content="preset.tooltip"
                    placement="top"
                >
                    <button
                        type="button"
                        class="editing-assay-chip"
                        :class="{ 'is-active': isPresetActive(preset) }"
                        :aria-pressed="isPresetActive(preset) ? 'true' : 'false'"
                        @click="applyPreset(preset)"
                    >
                        {{ presetDisplayLabel(preset) }}
                    </button>
                </el-tooltip>
            </div>
        </div>

        <el-select
            size="small"
            :value="normalizedValue"
            clearable
            :collapse-tags="collapseTags"
            multiple
            :placeholder="$t('views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.placeholder')"
            @input="onSelectChange"
        >
            <el-option
                v-for="item in computedOptions"
                :key="item.value"
                :label="item.value"
                :value="item.value"
                :disabled="item.effectiveDisabled"
            >
                <div class="preprocess-opt-row" :title="item.conflictHint">
                    <span class="preprocess-opt-key">{{ item.value }}</span>
                    <span class="preprocess-opt-desc">
                        <span>{{ optionDescription(item.value) }}</span>
                        <small v-if="item.conflictsWith.length > 0" class="preprocess-conflict-note">
                            ({{ conflictWord }} {{ item.conflictsWith.join(", ") }})
                        </small>
                    </span>
                </div>
            </el-option>
        </el-select>
    </el-form-item>
</template>
<script>
import {
    ASSAY_PRESETS,
    buildAssayPresetMethods,
    computePreProcessOptions,
    isAssayPresetActive,
    resolvePreProcessSelection
} from "@/utils/preprocessing";

export default {
    name: "PreprocessControls",
    props: {
        value: {
            type: Array,
            default: function() {
                return [];
            }
        },
        tooltipText: {
            type: String,
            default: ""
        },
        hasNa: {
            type: Boolean,
            default: false
        },
        collapseTags: {
            type: Boolean,
            default: true
        },
        showAssayPresets: {
            type: Boolean,
            default: true
        },
        includeDisabled: {
            type: Boolean,
            default: false
        }
    },
    computed: {
        normalizedValue() {
            return resolvePreProcessSelection(this.value, { sort: true });
        },
        computedOptions() {
            return computePreProcessOptions(this.normalizedValue, { includeDisabled: this.includeDisabled });
        },
        resolvedTooltipText() {
            return this.tooltipText || this.$t("views.apps.unsupervised_learning.editing.components.PreprocessControls.default_tooltip");
        },
        conflictWord() {
            return this.$t("views.apps.supervised_learning.analysis.components.FileDetails.other.incompatible_with");
        },
        assayPresets() {
            void (this.$i18n && this.$i18n.locale);
            return ASSAY_PRESETS;
        }
    },
    methods: {
        presetDisplayLabel(preset) {
            if (!preset) {
                return "";
            }
            var key = "views.apps.unsupervised_learning.editing.index.assay_presets." + preset.key;
            return this.$te(key) ? this.$t(key) : preset.label;
        },
        optionDescription(val) {
            var key = "views.apps.supervised_learning.analysis.components.FileDetails.body.preprocessing.dropdown." + val;
            return this.$te(key) ? this.$t(key) : val;
        },
        isPresetActive(preset) {
            return isAssayPresetActive(preset, this.normalizedValue, this.hasNa);
        },
        applyPreset(preset) {
            var next = buildAssayPresetMethods(preset, this.hasNa);
            if (next.length === 0) {
                return;
            }
            this.$emit("input", next);
            this.$emit("change", next);
            this.$message.success(
                this.$t("views.apps.unsupervised_learning.editing.components.PreprocessControls.preset_applied", {
                    preset: this.presetDisplayLabel(preset),
                    methods: next.join(", ")
                })
            );
        },
        onSelectChange(nextVals) {
            var resolved = resolvePreProcessSelection(nextVals, { sort: true });
            this.$emit("input", resolved);
            this.$emit("change", resolved);
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.field-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    width: 100%;
    margin-bottom: 3px;
}

.field-label-text {
    font-size: 12.5px;
    font-weight: 600;
    color: #303133;
    line-height: 1.3;
}

.editing-assay-presets-wrap {
    margin: 2px 0 6px;
}

.editing-assay-presets-label {
    display: block;
    font-size: 11px;
    font-weight: 600;
    color: #64748b;
    margin-bottom: 4px;
    line-height: 1.2;
}

.editing-assay-presets {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
}

.editing-assay-chip {
    -webkit-appearance: none;
    appearance: none;
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.35;
    border-radius: 999px;
    border: 1px solid #cbd5e1;
    background-color: #ffffff;
    color: #334155;
    cursor: pointer;
    max-width: 100%;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

    &:hover,
    &:focus-visible {
        border-color: #2563eb;
        background-color: #eff6ff;
        color: #1d4ed8;
        outline: none;
    }

    &.is-active {
        border-color: #2563eb;
        background-color: #2563eb;
        color: #ffffff;
    }
}

.preprocess-opt-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    max-width: 100%;
    min-width: 0;
}

.preprocess-opt-key {
    color: #64748b;
    font-size: 12.5px;
    font-weight: 600;
    flex-shrink: 0;
}

.preprocess-opt-desc {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: right;
    min-width: 0;
}

.preprocess-conflict-note {
    color: #dc2626;
    font-size: 11px;
    margin-left: 4px;
}
</style>
