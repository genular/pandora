<template>
    <div class="pandora-package-selection">
        <!--
        <el-row v-if="is_demo === true">
            <el-col :span="24">
                <el-alert title="Notification:" description="Please note since you are using demo server for SMON backend your selection will be limited to 5 statistical packages at a time. To get over this limitation please configure your private PANDORA backend server." type="warning" style="margin-top: 20px;" show-icon> </el-alert>
            </el-col>
        </el-row>
        -->
        <el-row>
            <el-col :span="24">
                <el-checkbox-group v-model="filter.checkBoxSelected" class="checkbox-filters" @change="filterPackages">
                    <el-checkbox v-for="item in filter.checkBoxAvaliable" :label="item.key" :key="item.key" :disabled="item.disabled">
                        {{ item.label }}
                    </el-checkbox>
                </el-checkbox-group>
            </el-col>
        </el-row>
        <el-row :gutter="16" class="package-columns-row">
            <el-col :xs="24" :sm="24" :md="12" class="package-column">
                <el-card class="box-card">
                    <div slot="header" class="card-header-flex">
                        <span class="header-title-wrap">
                            {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.available.title") }}
                            <span class="track-count">{{ enabledPackagesTotal - enabledPackagesSelected }}/{{ allPackagesTotal }}</span>
                        </span>
                        <el-switch v-model="filter.allPackages"></el-switch>
                    </div>
                    <div class="box-item">
                        <el-row :gutter="10" class="search-filter-row">
                            <el-col :xs="24" :sm="14" class="search-filter-col">
                                <div class="search-packages">
                                    <el-select
                                        class="flud-selects"
                                        v-model="packagesSearch.input"
                                        value-key="internal_id"
                                        :clearable="true"
                                        placeholder="type to search"
                                        filterable
                                        remote
                                        :remote-method="querySearchAvaliable"
                                        :default-first-option="true"
                                        popper-class="packages-autocomplete"
                                        @change="selectPackage"
                                        :loading="packagesSearch.loading"
                                    >
                                        <el-option v-for="item in packagesSearch.results" :key="item.internal_id" :label="item.label" :value="item">
                                            <div class="name" style="float: left">{{ item.label }}</div>
                                            <span class="label" style="float: right">{{ item.internal_id }}</span>
                                        </el-option>
                                    </el-select>
                                </div>
                            </el-col>
                            <el-col :xs="24" :sm="10" class="search-filter-col">
                                <el-select
                                    class="flud-selects"
                                    v-model="filter.packagesFeatures"
                                    clearable
                                    multiple
                                    placeholder="Filter by model features"
                                >
                                    <el-option v-for="item in packagesFeatures" :key="item" :label="item" :value="item"></el-option>
                                </el-select>
                            </el-col>
                        </el-row>
                        <div class="draggable-containers">
                            <draggable
                                class="draggable-items"
                                tag="el-collapse"
                                :component-data="getComponentData('handleAvaliableChange')"
                                v-model="avaliablePackages"
                                v-bind="dragOptions"
                                :move="onMove"
                                @start="isDragging = true"
                                @end="isDragging = false"
                            >
                                <el-collapse-item
                                    :class="item.disabled ? 'draggable-item disabled' : 'draggable-item animated flipInX'"
                                    v-for="(item, index) in avaliablePackages"
                                    :name="index"
                                    :key="item.id"
                                >
                                    <template slot="title">
                                        <span :class="item.disabled ? 'item-icon fa fa-pause' : 'item-icon fa fa-play'" aria-hidden="true"></span>
                                        <span class="item-title" :title="item.label">{{ item.label }}</span>
                                        <span class="item-library">{{ item.internal_id }}</span>
                                        <el-button
                                            class="item-action-btn"
                                            type="success"
                                            icon="el-icon-plus"
                                            size="mini"
                                            circle
                                            plain
                                            :disabled="item.disabled"
                                            :title="'Add ' + item.label"
                                            @click.stop="selectPackage(item)"
                                        ></el-button>
                                    </template>
                                    <div class="draggable-item-content-wrap">
                                        <ul class="general_info">
                                            <li>
                                                <span class="title">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.title") }}:</span>
                                                <span class="desc">
                                                    <span v-if="item.classification == 1">
                                                        {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.classification") }}
                                                    </span>
                                                    <span v-if="item.regression == 1">
                                                        {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.regression") }}
                                                    </span>
                                                </span>
                                                <el-tooltip placement="top">
                                                    <div slot="content">
                                                        <span v-for="(value, key) in item.citations" :key="key" class="item">
                                                            <span>{{ key }} - {{ value }}</span>
                                                            <br />
                                                            <br />
                                                        </span>
                                                    </div>
                                                    <el-button style="float: right; padding: 0" type="info" icon="el-icon-info" circle></el-button>
                                                </el-tooltip>
                                            </li>
                                            <!--
                                            <li v-if="item.tuning_parameters.length > 0">
                                                <span class="title">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.tuning_parameters.title") }}:</span>
                                            </li>
                                            -->
                                        </ul>
                                        <!--
                                        <ul class="tuning_parameters" v-if="item.tuning_parameters.length > 0">
                                            <li v-for="(tun_parm, index) in item.tuning_parameters" :key="index">
                                                <span class="title">{{ tun_parm.label }}</span>
                                                <span class="desc">
                                                    <el-input placeholder="N/A" size="mini" disabled></el-input>
                                                </span>
                                            </li>
                                        </ul>
                                        -->
                                        <div class="tag-container">
                                            <el-tag :key="index" v-for="(tag, index) in item.tags" :disable-transitions="false" type="info">{{ tag }}</el-tag>
                                        </div>
                                    </div>
                                </el-collapse-item>
                            </draggable>
                        </div>
                    </div>
                </el-card>
            </el-col>
            <el-col :xs="24" :sm="24" :md="12" class="package-column">
                <el-card class="box-card">
                    <div slot="header" class="card-header-flex">
                        <span class="header-title-wrap">
                            {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.title") }}
                            <span class="track-count">{{ selectedPackages.length }}</span>
                        </span>
                        <span class="timeout-control">
                            Timeout:
                            <el-input-number size="mini" v-model="modelProcessingTimeLimit" :step="1" :min="1" :max="1000" :precision="0"></el-input-number>
                            <el-tooltip placement="top" style="padding-left: 5px">
                                <div slot="content">Model processing timeout in minutes. If model is not finished in this time period it will be terminated.</div>
                                <i class="el-icon-question"></i>
                            </el-tooltip>
                        </span>
                    </div>
                    <div class="box-item">
                        <div class="selected-switches-row">
                            <div class="switch-item">
                                <el-tooltip placement="top">
                                    <div slot="content">
                                        {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.extraction.description") }}
                                    </div>
                                    <span class="field-label">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.extraction.title") }}</span>
                                </el-tooltip>
                                <el-switch v-model="filterExtraction"></el-switch>
                            </div>
                            <div class="switch-item">
                                <el-tooltip placement="top">
                                    <div slot="content">
                                        {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.feature_selection.description") }}
                                    </div>
                                    <span class="field-label">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.head.selected.feature_selection.title") }}</span>
                                </el-tooltip>
                                <el-switch v-model="backwardSelection"></el-switch>
                            </div>
                        </div>
                        <div class="draggable-containers">
                            <draggable
                                class="draggable-items"
                                tag="el-collapse"
                                :component-data="getComponentData('handleSelectedChange')"
                                v-model="selectedPackages"
                                v-bind="dragOptions"
                                :move="onMove"
                                @start="isDragging = true"
                                @end="isDragging = false"
                            >
                                <el-collapse-item
                                    :class="item.disabled ? 'draggable-item disabled' : 'draggable-item'"
                                    v-for="(item, index) in selectedPackages"
                                    :name="index"
                                    :key="item.id"
                                >
                                    <template slot="title">
                                        <span :class="item.disabled ? 'item-icon fa fa-pause' : 'item-icon fa fa-play'" aria-hidden="true"></span>
                                        <span class="item-title" :title="item.label">{{ item.label }}</span>
                                        <span class="item-library">{{ item.internal_id }}</span>
                                        <el-button
                                            class="item-action-btn"
                                            type="danger"
                                            icon="el-icon-close"
                                            size="mini"
                                            circle
                                            plain
                                            :title="'Remove ' + item.label"
                                            @click.stop="deSelectPackage(item)"
                                        ></el-button>
                                    </template>
                                    <div class="draggable-item-content-wrap">
                                        <ul class="general_info">
                                            <li>
                                                <span class="title">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.title") }}:</span>
                                                <span class="desc">
                                                    <span v-if="item.classification == 1">
                                                        {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.classification") }}
                                                    </span>
                                                    <span v-if="item.regression == 1">
                                                        {{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.method_type.regression") }}
                                                    </span>
                                                </span>
                                                <el-tooltip placement="top">
                                                    <div slot="content">
                                                        <span v-for="(value, key) in item.citations" :key="key" class="item">
                                                            <span>{{ key }} - {{ value }}</span>
                                                            <br />
                                                            <br />
                                                        </span>
                                                    </div>
                                                    <el-button style="float: right; padding: 0" type="info" icon="el-icon-info" circle></el-button>
                                                </el-tooltip>
                                            </li>
                                            <!--
                                            <li v-if="typeof item.tuning_parameters !== 'undefined' && item.tuning_parameters.length > 0">
                                                <span class="title">{{ $t("views.apps.supervised_learning.analysis.components.PackageSelection.containers.tuning_parameters.title") }}:</span>
                                            </li>
                                            -->
                                        </ul>
                                        <!--
                                        <ul class="tuning_parameters" v-if="typeof item.tuning_parameters !== 'undefined' && item.tuning_parameters.length > 0">
                                            <li v-for="(tun_parm, index) in item.tuning_parameters" :key="index">
                                                <span class="title">{{ tun_parm.label }}</span>
                                                <span class="desc">
                                                    <el-input placeholder="N/A" size="mini" disabled></el-input>
                                                </span>
                                            </li>
                                        </ul>
                                        -->
                                        <div class="tag-container">
                                            <el-tag :key="index" v-for="(tag, index) in item.tags" :disable-transitions="false" type="info">{{ tag }}</el-tag>
                                        </div>
                                    </div>
                                </el-collapse-item>
                            </draggable>
                        </div>
                    </div>
                </el-card>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import draggable from "vuedraggable";
import responsiveMixin from "@/utils/responsiveMixin";
import { findObjectIndexByKey, removeDuplicateObjectsByKey, orderBy, debounce } from "@/utils/helpers";

export default {
    name: "PackageSelection",
    mixins: [responsiveMixin],
    components: {
        draggable,
    },
    props: {
        preselectPackages: Array,
    },
    data() {
        return {
            /** Global Dragging Enabled/Disabled */
            editable: true,
            /** Dragging Start Marker True if is dragging */
            isDragging: false,
            delayedDragging: false,
            /** Models for HTML filters */
            filter: {
                allPackages: false,
                packagesFeatures: [],
                checkBoxAvaliable: [
                    {
                        label: "Classification",
                        key: "classification",
                        disabled: true,
                    },
                    {
                        label: "Regression",
                        key: "regression",
                        disabled: true,
                    },
                    {
                        label: "Time-series",
                        key: "timeseries",
                        disabled: true,
                    },
                    {
                        label: "Multiple outcomes",
                        key: "multipleoutcomes",
                        disabled: true,
                    },
                ],
                checkBoxSelected: ["classification", "regression", "timeseries", "multipleoutcomes"],
            },
            /** Search for available packages */
            packagesSearch: {
                input: "",
                loading: false,
                results: [],
            },
        };
    },

    computed: {
        /** Dragging options for both dragging instances */
        dragOptions() {
            return {
                animation: 150,
                group: "description",
                disabled: !this.editable,
                ghostClass: "ghost",
            };
        },
        /** Array of all available analysis packages */
        avaliablePackages: {
            get() {
                return this.$store.getters.pandoraAvaliablePackages;
            },
            set(value) {
                this.$store.dispatch("setSimonAvaliablePackages", value);
            },
        },
        /** Selected array of analysis packages */
        selectedPackages: {
            get() {
                return this.$store.getters.pandoraSelectedPackages;
            },
            set(value) {
                this.$store.dispatch("setSimonSelectedPackages", value);
            },
        },
        /** Extraction HTML model */
        filterExtraction: {
            get() {
                return this.$store.getters.pandoraAnalysisFilterExtraction;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisFilterExtraction", value);
            },
        },
        /** Feature extraction from builded models */
        backwardSelection: {
            get() {
                return this.$store.getters.pandoraAnalysisBackwardSelection;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisBackwardSelection", value);
            },
        },
        /** Time limit in seconds before we terminate model building */
        modelProcessingTimeLimit: {
            get() {
                return this.$store.getters.pandoraAnalysisModelProcessingTimeLimit;
            },
            set(value) {
                this.$store.dispatch("setSimonAnalysisModelProcessingTimeLimit", value);
            },
        },
        enabledPackagesAvaliable: function () {
            const count = this.avaliablePackages.filter((obj) => obj.disabled === false).length;
            return count;
        },
        enabledPackagesSelected: function () {
            const count = this.selectedPackages.filter((obj) => obj.disabled === false).length;
            return count;
        },
        enabledPackagesTotal: function () {
            const count = this.enabledPackagesAvaliable + this.enabledPackagesSelected;
            return count;
        },
        allPackagesTotal: function () {
            const count = this.avaliablePackages.length + this.selectedPackages.length;
            return count;
        },
        packagesFeatures: function () {
            const result = [];
            const map = new Map();
            for (const item of this.avaliablePackages) {
                if (!Array.isArray(item.tags) || item.disabled === true) {
                    continue;
                }
                for (const tag of item.tags) {
                    if (tag === "") {
                        continue;
                    }
                    if (!map.has(tag)) {
                        map.set(tag, true); // set any value to Map
                        result.push(tag);
                    }
                }
            }
            return result.sort();
        },
    },
    methods: {
        getComponentData(changeType) {
            return {
                on: {
                    change: this[changeType],
                },
            };
        },
        handleAvaliableChange(activeTabs) {
            console.log("===== handleAvaliableChange =====");
            if (activeTabs.length > 0 && this.avaliablePackages[activeTabs[0]]) {
                console.log(activeTabs);
                console.log(this.avaliablePackages[activeTabs[0]].label);
            }
        },
        handleSelectedChange(activeTabs) {
            console.log("===== handleSelectedChange =====");
            if (activeTabs.length > 0 && this.selectedPackages[activeTabs[0]]) {
                console.log(this.selectedPackages[activeTabs[0]].label);
            }
        },
        querySearchAvaliable: debounce(function (queryString) {
            this.packagesSearch.loading = true;
            let results = [];

            if (typeof queryString === "undefined" || queryString.length < 1) {
                results = this.avaliablePackages.slice(0, 25);
            } else {
                if (this.avaliablePackages.length > 0) {
                    queryString = queryString.toLowerCase().split(" ");
                    results = this.avaliablePackages.filter(function (item) {
                        if (item.disabled === true) {
                            return false;
                        } else {
                            return queryString.every(function (el) {
                                const searchText = item.internal_id + item.label + JSON.stringify(item.tags) + JSON.stringify(item.citations);
                                return searchText.toLowerCase().indexOf(el) > -1;
                            });
                        }
                    });
                }
            }
            this.packagesSearch.results = results;
            this.packagesSearch.loading = false;
        }, 500),
        filterPackages(currentSelection) {
            // Loop this.avaliablePackages and set disabled flag!
        },
        // Select a package on user click
        selectPackage(item, selectedNotify = true) {
            if (item !== null && typeof item === "object") {
                if (item.disabled === true) {
                    return;
                }
                this.packagesSearch.input = "";

                const itemIndexAvaliable = findObjectIndexByKey(this.avaliablePackages, "id", item.id);
                const itemIndexSearch = findObjectIndexByKey(this.packagesSearch.results, "id", item.id);
                const itemIndexSelected = findObjectIndexByKey(this.selectedPackages, "id", item.id);

                if (itemIndexSearch > -1) {
                    this.packagesSearch.results.splice(itemIndexSearch, 1);
                }

                if (itemIndexAvaliable > -1) {
                    this.avaliablePackages.splice(itemIndexAvaliable, 1);
                }

                if (itemIndexSelected === -1) {
                    this.selectedPackages.unshift(item);
                }
                if (selectedNotify === true) {
                    this.$message({
                        message: item.label + " selected!",
                        type: "success",
                    });
                }
            }
        },
        // deSelect a package on user click
        deSelectPackage(item, selectedNotify = true) {
            console.log("==> deSelectPackage");

            if (item !== null && typeof item === "object") {
                //this.packagesSearch.input = "";

                const itemSelected = findObjectIndexByKey(this.selectedPackages, "id", item.id);
                const itemIndexAvaliable = findObjectIndexByKey(this.avaliablePackages, "id", item.id);

                if (itemSelected > -1) {
                    this.selectedPackages.splice(itemSelected, 1);
                }

                if (findObjectIndexByKey(this.packagesSearch.results, "id", item.id) === -1) {
                    this.packagesSearch.results.unshift(item);
                }
                if (itemIndexAvaliable === -1) {
                    this.avaliablePackages.unshift(item);
                }

                if (selectedNotify === true) {
                    this.$message({
                        message: item.label + " de-selected!",
                        type: "warning",
                    });
                }
            }
        },
        onMove({ relatedContext, draggedContext }) {
            const relatedElement = relatedContext.element;
            const draggedElement = draggedContext.element;

            /** Limit number of Analysis on DEMO server to 5
            if (
                this.is_demo === true &&
                this.selectedPackages.length === 5 &&
                relatedContext.component.$children.length === 5
            ) {
                return false;
            }
             */

            return (!relatedElement || !relatedElement.disabled) && !draggedElement.disabled;
        },
    },
    watch: {
        "filter.allPackages": function (newVal, oldVal) {
            console.log("==> filter.allPackages");

            const allPackages = [...this.avaliablePackages, ...this.selectedPackages];

            const allPackagesUnique = removeDuplicateObjectsByKey(allPackages, "internal_id");

            if (newVal === true) {
                this.selectedPackages = orderBy(allPackagesUnique, "internal_id").filter(function (item) {
                    return !item.disabled;
                });
                this.avaliablePackages = allPackagesUnique.filter(function (item) {
                    return item.disabled;
                });
            } else {
                this.avaliablePackages = orderBy(allPackagesUnique, "internal_id");
                this.selectedPackages = [];
            }
        },
        "filter.packagesFeatures": function (newVal, oldVal) {
            console.log("==> filter.packagesFeatures");
            let deselectedTags = oldVal.filter((x) => !newVal.includes(x));

            // 1st select all packages based on tags given
            let selectedPackages = [];
            newVal.forEach((packageFilter) => {
                let filteredPackages = this.avaliablePackages.filter(function (item) {
                    return !Array.isArray(item.tags) || item.disabled === true ? false : item.tags.includes(packageFilter);
                });

                selectedPackages = [...selectedPackages, ...filteredPackages];
            });

            selectedPackages = removeDuplicateObjectsByKey(selectedPackages, "id");

            for (let i = 0; i < selectedPackages.length; i++) {
                if (selectedPackages[i] && typeof selectedPackages[i].internal_id !== "undefined") {
                    this.selectPackage(selectedPackages[i], false);
                }
            }

            if (selectedPackages.length > 0) {
                this.$message({
                    message: newVal.join(", ") + " selected!",
                    type: "success",
                });
            }
            if (deselectedTags.length > 0) {
                // 2nd deselect all selected packages based on tags given
                let deselectedPackages = [];
                deselectedTags.forEach((packageFilter) => {
                    let filteredPackages = this.selectedPackages.filter(function (item) {
                        return !Array.isArray(item.tags) || item.disabled === true ? false : item.tags.includes(packageFilter);
                    });

                    deselectedPackages = [...deselectedPackages, ...filteredPackages];
                });

                deselectedPackages = removeDuplicateObjectsByKey(deselectedPackages, "id");

                for (let i = 0; i < deselectedPackages.length; i++) {
                    if (deselectedPackages[i] && typeof deselectedPackages[i].internal_id !== "undefined") {
                        this.deSelectPackage(deselectedPackages[i], false);
                    }
                }

                if (deselectedPackages.length > 0) {
                    this.$message({
                        message: deselectedTags.join(", ") + " de-selected!",
                        type: "warning",
                    });
                }
            }
        },
        isDragging(newValue) {
            if (newValue) {
                this.delayedDragging = true;
                return;
            }
            this.$nextTick(() => {
                this.delayedDragging = false;
            });
        },
        preselectPackages(preselectedPackages) {
            if (Array.isArray(preselectedPackages) && preselectedPackages.length > 0) {
                for (let i = 0; i < preselectedPackages.length; i++) {
                    this.selectPackage(preselectedPackages[i]);
                }
            } else {
                const toDeselect = this.selectedPackages.slice();
                for (let i = 0; i < toDeselect.length; i++) {
                    this.deSelectPackage(toDeselect[i]);
                }
            }
        },
        filterExtraction(newValue) {
            if (newValue === true) {
                //this.backwardSelection = false;
            }
        },
        backwardSelection(newValue) {
            if (newValue === true) {
                //this.filterExtraction = false;
            }
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.pandora-package-selection {
    .checkbox-filters {
        min-height: 40px;
        padding: 8px 0;
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
        align-items: center;

        /deep/ .el-checkbox {
            margin-right: 0;
        }
    }
    .package-columns-row {
        .package-column {
            margin-bottom: 16px;
        }
    }
    .card-header-flex {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;

        .header-title-wrap {
            display: inline-flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 8px;
        }

        .timeout-control {
            display: inline-flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 6px;
        }
    }
    /deep/ .el-card__header {
        .track-count {
            color: #97a8be;
            font-size: 13px;
            margin-left: 8px;
        }
    }
    .search-filter-row {
        .search-filter-col {
            margin-bottom: 8px;
        }
        .flud-selects {
            width: 100%;
            overflow: hidden;
        }
    }
    .selected-switches-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 16px;
        min-height: 36px;

        .switch-item {
            display: inline-flex;
            align-items: center;
            gap: 8px;
        }
    }
    .search-packages {
        clear: both;

        .flud-selects {
            width: 100%;
            overflow: hidden;
        }
    }
    .draggable-containers {
        overflow-y: auto;
        overflow-x: hidden;
        max-height: 490px;
        margin-top: 12px;
        width: 100%;
        .draggable-items {
            overflow: visible;
            box-sizing: border-box;
            .disabled {
                opacity: 0.5;
            }
            &:empty {
                height: 48px;
                background-color: #eff0f9;
                margin-bottom: 15px;
                &:after {
                    content: "nothing to show";
                    text-align: center;
                    width: 100%;
                    display: block;
                    line-height: 48px;
                    color: #97a8be;
                    font-size: 12px;
                    font-style: italic;
                }
            }
            .draggable-item {
                &:not(:first-child) {
                    margin-top: 5px;
                }
                .draggable-item-content-wrap {
                    padding-left: 10px;
                    padding-right: 10px;
                    .general_info {
                        padding: 0;
                        padding-left: 10px;
                        .title {
                            width: 65px;
                            text-align: left;
                        }
                        .desc {
                            font-style: italic;
                        }
                    }
                    .tuning_parameters {
                        padding: 0;
                        padding-left: 10px;
                        list-style-type: none;
                        float: left;
                        width: 100%;
                        > li {
                            float: left;
                            width: 50%;
                            &:not(:last-child) {
                                padding-right: 10px;
                            }
                        }
                        .title {
                            width: 65px;
                            text-align: left;
                        }
                        .desc {
                            max-width: 100px;
                        }
                    }
                }

                /deep/ .el-collapse-item__header {
                    overflow: hidden;
                    display: flex;
                    align-items: center;
                    padding-right: 4px;
                }
                .tag-container {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 5px;
                    padding-top: 4px;
                }
                .item-icon {
                    flex-shrink: 0;
                    margin-right: 6px;
                }
                .item-title {
                    flex: 1;
                    min-width: 0;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .item-library {
                    color: $ui-background;
                    font-size: 12px;
                    text-align: right;
                    flex-shrink: 0;
                    margin: 0 8px;
                }
                .item-action-btn {
                    flex-shrink: 0;
                    margin-right: 6px;
                    padding: 5px;
                }
            }
        }
    }
}

@media only screen and (max-width: 767px) {
    .pandora-package-selection {
        .draggable-containers {
            max-height: 360px;
        }
    }
}
</style>
<style rel="stylesheet/scss" lang="scss">
.packages-autocomplete {
    li {
        line-height: normal;
        padding: 7px;
        .name {
            text-overflow: ellipsis;
            overflow: hidden;
            margin-left: 15px;
        }
        .label {
            font-size: 12px;
            color: #b4b4b4;
            margin-right: 15px;
        }
    }
    .el-select-dropdown__wrap {
        max-height: 471px;
    }
}

@media only screen and (max-width: 767px) {
    .packages-autocomplete {
        .el-select-dropdown__wrap {
            max-height: 55vh;
        }
    }
}
</style>
