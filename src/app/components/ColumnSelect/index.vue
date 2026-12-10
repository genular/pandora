<template>
    <el-select
        ref="innerSelect"
        :value="value"
        :value-key="emitObject ? valueKey : undefined"
        :multiple="multiple"
        :filterable="true"
        :remote="true"
        :remote-method="handleSearch"
        :clearable="clearable"
        :collapse-tags="collapseTags"
        :disabled="disabled"
        :size="size"
        :placeholder="resolvedPlaceholder"
        :popper-class="'pandora-col-select-popper ' + popperClass"
        @input="handleInput"
        @change="handleChange"
        @visible-change="handleVisibleChange"
        @focus="$emit('focus', $event)"
    >
        <el-option
            v-for="item in renderedOptions"
            :key="item[valueKey]"
            :label="item.original"
            :value="emitObject ? item : item[valueKey]"
            :disabled="isOptionDisabled(item)"
        >
            <span class="col-opt-row">
                <span class="col-opt-name" :title="item.original">{{ item.original }}</span>
                <span v-if="showBadges" class="col-opt-badges">
                    <span v-if="formatNaBadge(item)" class="col-badge is-na" :title="$t('components.ColumnSelect.missing_values_title', { value: formatNaBadge(item) })">
                        {{ formatNaBadge(item) }}
                    </span>
                    <span v-if="typeof item.unique_count !== 'undefined'" class="col-badge is-uniq" :title="$t('components.ColumnSelect.unique_values_title')">
                        {{ $t("components.ColumnSelect.unique_badge", { count: item.unique_count }) }}
                    </span>
                    <span v-if="item.valid_numeric === 0" class="col-badge is-cat" :title="$t('components.ColumnSelect.categorical_title')">
                        {{ $t("components.ColumnSelect.categorical_badge") }}
                    </span>
                </span>
            </span>
        </el-option>
        <el-option v-if="truncatedCount > 0" :value="'__pandora_hint__'" disabled class="col-opt-hint">
            <span>{{ $t("components.ColumnSelect.truncated_hint", { shown: displayItems.length, total: totalMatched }) }}</span>
        </el-option>
    </el-select>
</template>

<script>
import Fuse from "fuse.js";
import { debounce } from "@/utils/helpers";

export default {
    name: "ColumnSelect",
    props: {
        value: {
            type: [Array, Object, String, Number],
            default: function () {
                return [];
            },
        },
        columns: {
            type: Array,
            default: function () {
                return [];
            },
        },
        placeholder: {
            type: String,
            default: "",
        },
        multiple: {
            type: Boolean,
            default: true,
        },
        clearable: {
            type: Boolean,
            default: true,
        },
        collapseTags: {
            type: Boolean,
            default: true,
        },
        disabled: {
            type: Boolean,
            default: false,
        },
        valueKey: {
            type: String,
            default: "remapped",
        },
        emitObject: {
            type: Boolean,
            default: true,
        },
        limit: {
            type: Number,
            default: 60,
        },
        optionDisabledFn: {
            type: Function,
            default: null,
        },
        showBadges: {
            type: Boolean,
            default: true,
        },
        size: {
            type: String,
            default: "small",
        },
        popperClass: {
            type: String,
            default: "",
        },
    },
    data() {
        return {
            query: "",
            displayItems: [],
            totalMatched: 0,
        };
    },
    computed: {
        resolvedPlaceholder: function () {
            return this.placeholder || this.$t("components.ColumnSelect.placeholder");
        },
        renderedOptions: function () {
            // Keep currently selected items in option list so Element UI always displays labels cleanly
            var selected = [];
            if (Array.isArray(this.value)) {
                selected = this.value;
            } else if (this.value !== null && typeof this.value !== "undefined" && this.value !== "") {
                selected = [this.value];
            }
            if (!selected.length) {
                return this.displayItems;
            }
            var seen = Object.create(null);
            var out = [];
            for (var i = 0; i < this.displayItems.length; i++) {
                var k = this.displayItems[i][this.valueKey];
                seen[k] = true;
                out.push(this.displayItems[i]);
            }
            for (var j = 0; j < selected.length; j++) {
                var sel = selected[j];
                var sk = this.emitObject && sel && typeof sel === "object" ? sel[this.valueKey] : sel;
                if (typeof sk === "undefined" || sk === null || seen[sk]) {
                    continue;
                }
                var full = this._colByKey ? this._colByKey[sk] : null;
                if (full) {
                    seen[sk] = true;
                    out.push(full);
                } else if (this.emitObject && sel && typeof sel === "object") {
                    seen[sk] = true;
                    out.push(sel);
                }
            }
            return out;
        },
        truncatedCount() {
            return Math.max(0, this.totalMatched - this.displayItems.length);
        },
    },
    watch: {
        columns: {
            immediate: true,
            handler(cols) {
                this.rebuildIndex(cols);
                this.applyQuery(this.query);
            },
        },
    },
    created() {
        this._fuse = null;
        this._colByKey = Object.create(null);
        var self = this;
        this._debouncedSearch = debounce(function (q) {
            self.applyQuery(q);
        }, 150);
    },
    deactivated() {
        this.blur();
    },
    beforeDestroy() {
        this.blur();
        if (this._debouncedSearch && this._debouncedSearch.clear) {
            this._debouncedSearch.clear();
        }
        this._fuse = null;
        this._colByKey = null;
    },
    methods: {
        rebuildIndex(cols) {
            var list = Array.isArray(cols) ? cols : [];
            var map = Object.create(null);
            for (var i = 0; i < list.length; i++) {
                if (list[i] && typeof list[i][this.valueKey] !== "undefined") {
                    map[list[i][this.valueKey]] = list[i];
                }
            }
            this._colByKey = map;
            this._fuse = list.length
                ? new Fuse(list, {
                      shouldSort: true,
                      threshold: 0.35,
                      location: 0,
                      distance: 100,
                      minMatchCharLength: 1,
                      keys: ["original", "remapped"],
                  })
                : null;
        },
        handleSearch(q) {
            this.query = q || "";
            if (!this.query.trim()) {
                this._debouncedSearch.clear();
                this.applyQuery("");
                return;
            }
            this._debouncedSearch(this.query);
        },
        applyQuery(q) {
            var list = Array.isArray(this.columns) ? this.columns : [];
            var trimmed = String(q || "").trim();
            if (!trimmed) {
                this.totalMatched = list.length;
                this.displayItems = list.slice(0, this.limit);
                return;
            }
            var lower = trimmed.toLowerCase();
            // Fast exact/substring matches first, followed by Fuse fuzzy hits
            var exact = [];
            var seen = Object.create(null);
            for (var i = 0; i < list.length; i++) {
                var orig = String(list[i].original || "").toLowerCase();
                if (orig.indexOf(lower) !== -1) {
                    exact.push(list[i]);
                    seen[list[i][this.valueKey]] = true;
                }
            }
            var fuzzy = [];
            if (this._fuse && exact.length < this.limit) {
                var hits = this._fuse.search(trimmed);
                for (var h = 0; h < hits.length; h++) {
                    var item = hits[h].item;
                    var key = item[this.valueKey];
                    if (!seen[key]) {
                        seen[key] = true;
                        fuzzy.push(item);
                    }
                }
            }
            var merged = exact.concat(fuzzy);
            this.totalMatched = merged.length;
            this.displayItems = merged.slice(0, this.limit);
        },
        handleVisibleChange(visible) {
            if (!visible && this.query) {
                this.query = "";
                this.applyQuery("");
            }
            this.$emit("visible-change", visible);
        },
        handleInput(val) {
            this.$emit("input", val);
        },
        handleChange(val) {
            this.$emit("change", val);
        },
        isOptionDisabled(item) {
            if (typeof this.optionDisabledFn === "function") {
                return Boolean(this.optionDisabledFn(item));
            }
            return false;
        },
        formatNaBadge(item) {
            if (!item || typeof item.na_percentage === "undefined" || item.na_percentage === null) {
                return "";
            }
            var raw = Number(item.na_percentage);
            if (!isFinite(raw) || raw <= 0) {
                return "";
            }
            // overview/api/index.R returns 0..1 fraction (e.g. 0.25 = 25%)
            var pct = raw <= 1 ? Math.round(raw * 100) : Math.round(raw);
            if (pct === 0 && raw > 0) {
                return this.$t("components.ColumnSelect.na_lt_one");
            }
            return this.$t("components.ColumnSelect.na_percent", { pct: pct });
        },
        blur() {
            if (this.$refs.innerSelect) {
                if (this.$refs.innerSelect.visible) {
                    this.$refs.innerSelect.visible = false;
                }
                if (typeof this.$refs.innerSelect.blur === "function") {
                    this.$refs.innerSelect.blur();
                }
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss">
.pandora-col-select-popper {
    .col-opt-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        min-width: 0;
    }

    .col-opt-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
        flex: 1 1 auto;
    }

    .col-opt-badges {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex: 0 0 auto;
    }

    .col-badge {
        font-size: 10.5px;
        line-height: 16px;
        padding: 0 5px;
        border-radius: 3px;
        font-weight: 600;

        &.is-na {
            background: #fef0f0;
            color: #d9534f;
        }
        &.is-uniq {
            background: #f0f2f7;
            color: #606266;
        }
        &.is-cat {
            background: #fdf6ec;
            color: #c87f0a;
        }
    }

    .col-opt-hint {
        font-size: 11px;
        color: #909399 !important;
        text-align: center;
        border-top: 1px solid #ebeef5;
        margin-top: 2px;
    }
}
</style>
