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

var LARGE_COLUMN_THRESHOLD = 2500;
var MAX_COLLAPSED_SELECTED_ANCHORS = 20;
var MAX_EXPANDED_SELECTED_ANCHORS = 60;
var EMPTY_KEY_MAP = Object.freeze(Object.create(null));
var EMPTY_INDEX_ENTRY = Object.freeze({
    length: 0,
    isLarge: false,
    lowerOriginal: Object.freeze([]),
    lowerRemapped: Object.freeze([]),
    byValueKey: EMPTY_KEY_MAP,
    fuse: null,
    fuseBuilt: true,
});

var columnIndexCache = typeof WeakMap === "function" ? new WeakMap() : null;
var fallbackCacheRef = null;
var fallbackCacheEntry = null;

function buildSharedEntry(cols) {
    var len = cols.length;
    var lowerOriginal = new Array(len);
    var lowerRemapped = new Array(len);
    for (var i = 0; i < len; i++) {
        var item = cols[i];
        var orig = item && typeof item.original !== "undefined" && item.original !== null ? String(item.original).toLowerCase() : "";
        var rem = item && typeof item.remapped !== "undefined" && item.remapped !== null ? String(item.remapped).toLowerCase() : orig;
        lowerOriginal[i] = orig;
        lowerRemapped[i] = rem;
    }
    return {
        length: len,
        isLarge: len > LARGE_COLUMN_THRESHOLD,
        lowerOriginal: lowerOriginal,
        lowerRemapped: lowerRemapped,
        byValueKey: Object.create(null),
        fuse: null,
        fuseBuilt: len === 0 || len > LARGE_COLUMN_THRESHOLD,
    };
}

function getSharedColumnIndex(cols) {
    if (!Array.isArray(cols) || cols.length === 0) {
        return EMPTY_INDEX_ENTRY;
    }
    var entry = null;
    if (columnIndexCache) {
        entry = columnIndexCache.get(cols);
        if (!entry || entry.length !== cols.length) {
            entry = buildSharedEntry(cols);
            columnIndexCache.set(cols, entry);
        }
        return entry;
    }
    if (fallbackCacheRef === cols && fallbackCacheEntry && fallbackCacheEntry.length === cols.length) {
        return fallbackCacheEntry;
    }
    entry = buildSharedEntry(cols);
    fallbackCacheRef = cols;
    fallbackCacheEntry = entry;
    return entry;
}

function getSharedKeyMap(cols, entry, valueKey) {
    if (!entry || entry.length === 0) {
        return EMPTY_KEY_MAP;
    }
    var keyName = valueKey || "remapped";
    var map = entry.byValueKey[keyName];
    if (map) {
        return map;
    }
    map = Object.create(null);
    for (var i = 0; i < cols.length; i++) {
        var item = cols[i];
        if (item && typeof item[keyName] !== "undefined" && item[keyName] !== null) {
            map[item[keyName]] = item;
        }
    }
    entry.byValueKey[keyName] = map;
    return map;
}

function getSharedFuse(cols, entry) {
    if (!entry || entry.isLarge || entry.length === 0) {
        return null;
    }
    if (!entry.fuseBuilt) {
        entry.fuseBuilt = true;
        entry.fuse = new Fuse(cols, {
            shouldSort: true,
            threshold: 0.35,
            location: 0,
            distance: 100,
            minMatchCharLength: 1,
            keys: ["original", "remapped"],
        });
    }
    return entry.fuse;
}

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
    data: function () {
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
            // Keep currently selected items anchored in option list so Element UI always displays labels cleanly,
            // while bounding DOM option count when thousands of columns are selected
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
            var colByKey = this._colByKey || EMPTY_KEY_MAP;
            var anchorLimit = this.collapseTags ? MAX_COLLAPSED_SELECTED_ANCHORS : MAX_EXPANDED_SELECTED_ANCHORS;
            var maxScan = Math.min(selected.length, anchorLimit);
            for (var j = 0; j < maxScan; j++) {
                var sel = selected[j];
                var sk = this.emitObject && sel && typeof sel === "object" ? sel[this.valueKey] : sel;
                if (typeof sk === "undefined" || sk === null || seen[sk]) {
                    continue;
                }
                var full = colByKey[sk];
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
        truncatedCount: function () {
            return Math.max(0, this.totalMatched - this.displayItems.length);
        },
    },
    watch: {
        columns: {
            immediate: true,
            handler: function (cols) {
                this.rebuildIndex(cols);
                this.applyQuery(this.query);
            },
        },
        valueKey: function () {
            this.rebuildIndex(this.columns);
        },
    },
    created: function () {
        if (!this._indexEntry) {
            this._indexEntry = EMPTY_INDEX_ENTRY;
        }
        if (!this._colByKey) {
            this._colByKey = EMPTY_KEY_MAP;
        }
        var self = this;
        this._debouncedSearch = debounce(function (q) {
            self.applyQuery(q);
        }, 120);
    },
    deactivated: function () {
        this.blur();
    },
    beforeDestroy: function () {
        this.blur();
        if (this._debouncedSearch && this._debouncedSearch.clear) {
            this._debouncedSearch.clear();
        }
        this._indexEntry = null;
        this._colByKey = null;
    },
    methods: {
        rebuildIndex: function (cols) {
            var list = Array.isArray(cols) ? cols : [];
            var entry = getSharedColumnIndex(list);
            this._indexEntry = entry;
            this._colByKey = getSharedKeyMap(list, entry, this.valueKey);
        },
        handleSearch: function (q) {
            this.query = q || "";
            if (!this.query.trim()) {
                if (this._debouncedSearch && this._debouncedSearch.clear) {
                    this._debouncedSearch.clear();
                }
                this.applyQuery("");
                return;
            }
            if (this._debouncedSearch) {
                this._debouncedSearch(this.query);
            } else {
                this.applyQuery(this.query);
            }
        },
        applyQuery: function (q) {
            var list = Array.isArray(this.columns) ? this.columns : [];
            var limit = this.limit > 0 ? this.limit : 60;
            var trimmed = String(q || "").trim();
            if (!trimmed) {
                this.totalMatched = list.length;
                this.displayItems = list.slice(0, limit);
                return;
            }
            var entry = this._indexEntry;
            if (!entry || entry.length !== list.length) {
                entry = getSharedColumnIndex(list);
                this._indexEntry = entry;
                this._colByKey = getSharedKeyMap(list, entry, this.valueKey);
            }

            var lower = trimmed.toLowerCase();
            var lowerOrig = entry.lowerOriginal;
            var lowerRem = entry.lowerRemapped;
            var exactHits = [];
            var prefixHits = [];
            var substrHits = [];
            var totalMatched = 0;

            for (var i = 0; i < list.length; i++) {
                var origL = lowerOrig[i];
                var remL = lowerRem[i];
                var posO = origL.indexOf(lower);
                var posR = posO === -1 && remL !== origL ? remL.indexOf(lower) : -1;
                if (posO === -1 && posR === -1) {
                    continue;
                }
                totalMatched += 1;
                if (origL === lower || remL === lower) {
                    if (exactHits.length < limit) {
                        exactHits.push(list[i]);
                    }
                } else if (posO === 0 || posR === 0) {
                    if (prefixHits.length < limit) {
                        prefixHits.push(list[i]);
                    }
                } else if (substrHits.length < limit) {
                    substrHits.push(list[i]);
                }
            }

            var merged = exactHits.concat(prefixHits, substrHits);
            if (merged.length > limit) {
                merged = merged.slice(0, limit);
            }

            // Bypass Fuse completely on wide-omics datasets (> 2,500 columns)
            if (!entry.isLarge && merged.length < limit) {
                var fuse = getSharedFuse(list, entry);
                if (fuse) {
                    var seen = Object.create(null);
                    var keyName = this.valueKey;
                    for (var s = 0; s < merged.length; s++) {
                        seen[merged[s][keyName]] = true;
                    }
                    var hits = fuse.search(trimmed);
                    for (var h = 0; h < hits.length; h++) {
                        var item = hits[h].item;
                        var key = item[keyName];
                        if (!seen[key]) {
                            seen[key] = true;
                            totalMatched += 1;
                            if (merged.length < limit) {
                                merged.push(item);
                            }
                        }
                    }
                }
            }

            this.totalMatched = totalMatched;
            this.displayItems = merged;
        },
        handleVisibleChange: function (visible) {
            if (!visible && this.query) {
                this.query = "";
                this.applyQuery("");
            }
            this.$emit("visible-change", visible);
        },
        handleInput: function (val) {
            this.$emit("input", val);
        },
        handleChange: function (val) {
            this.$emit("change", val);
        },
        isOptionDisabled: function (item) {
            if (typeof this.optionDisabledFn === "function") {
                return Boolean(this.optionDisabledFn(item));
            }
            return false;
        },
        formatNaBadge: function (item) {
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
        blur: function () {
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
