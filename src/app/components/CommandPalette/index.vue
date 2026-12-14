<template>
    <transition name="cp-fade">
        <div
            v-show="visible"
            class="cp-backdrop"
            role="dialog"
            aria-modal="true"
            :aria-label="$t('components.CommandPalette.aria.dialog')"
            @click.self="close"
            @keydown.esc.prevent.stop="close"
        >
            <div class="cp-modal" @click.stop>
                <!-- Search Input Bar -->
                <div class="cp-header">
                    <i class="el-icon-search cp-search-icon" aria-hidden="true"></i>
                    <input
                        ref="searchInput"
                        v-model="query"
                        type="text"
                        class="cp-input"
                        :placeholder="$t('components.CommandPalette.input.placeholder')"
                        autocomplete="off"
                        autocorrect="off"
                        autocapitalize="off"
                        spellcheck="false"
                        role="combobox"
                        aria-expanded="true"
                        aria-autocomplete="list"
                        aria-controls="cp-results-list"
                        :aria-activedescendant="activeItemDomId"
                        @keydown.down.prevent="moveActive(1)"
                        @keydown.up.prevent="moveActive(-1)"
                        @keydown.enter.prevent="executeActive"
                        @keydown.esc.prevent.stop="close"
                    />
                    <i v-if="isFetching" class="el-icon-loading cp-loading-icon" :title="$t('components.CommandPalette.input.refreshing_tooltip')"></i>
                    <button
                        v-if="query"
                        type="button"
                        class="cp-clear-btn"
                        :aria-label="$t('components.CommandPalette.aria.clear_search')"
                        :title="$t('components.CommandPalette.aria.clear_search')"
                        @click="clearQuery"
                    >
                        <i class="el-icon-circle-close" aria-hidden="true"></i>
                    </button>
                    <button
                        type="button"
                        class="cp-esc-btn"
                        :aria-label="$t('components.CommandPalette.aria.close')"
                        @click="close"
                    >
                        Esc
                    </button>
                </div>

                <!-- Results List -->
                <div id="cp-results-list" ref="resultsList" class="cp-body" role="listbox">
                    <div v-if="groupedSections.length === 0" class="cp-empty">
                        <i class="el-icon-search cp-empty-icon" aria-hidden="true"></i>
                        <div class="cp-empty-title">{{ $t("components.CommandPalette.empty.title", { query: query }) }}</div>
                        <div class="cp-empty-desc">{{ $t("components.CommandPalette.empty.description") }}</div>
                    </div>

                    <div
                        v-for="section in groupedSections"
                        :key="section.key"
                        class="cp-section"
                    >
                        <div class="cp-section-label">
                            <span>{{ section.title }}</span>
                            <span v-if="section.loading" class="cp-section-meta">{{ $t("globals.common.loading") }}</span>
                            <span v-else class="cp-section-count">{{ section.items.length }}</span>
                        </div>
                        <div
                            v-for="entry in section.items"
                            :id="'cp-opt-' + entry.flatIndex"
                            :key="entry.item.id"
                            :ref="'item_' + entry.flatIndex"
                            role="option"
                            :aria-selected="activeIndex === entry.flatIndex ? 'true' : 'false'"
                            class="cp-item"
                            :class="{ 'is-active': activeIndex === entry.flatIndex }"
                            @mouseenter="activeIndex = entry.flatIndex"
                            @click="executeItem(entry.item)"
                        >
                            <span class="cp-item-icon" :class="'is-' + entry.item.group">
                                <i :class="entry.item.icon" aria-hidden="true"></i>
                            </span>
                            <div class="cp-item-main">
                                <div class="cp-item-title">{{ entry.item.title }}</div>
                                <div v-if="entry.item.subtitle" class="cp-item-subtitle">{{ entry.item.subtitle }}</div>
                            </div>

                            <!-- Inline quick actions for Workspace CSV datasets -->
                            <div v-if="entry.item.group === 'datasets'" class="cp-item-actions" @click.stop>
                                <button
                                    type="button"
                                    class="cp-mini-btn is-primary"
                                    :title="$t('components.CommandPalette.dataset_actions.discovery_tooltip')"
                                    @click.stop="openDatasetIn(entry.item.file, 'discovery')"
                                >
                                    {{ $t("components.CommandPalette.dataset_actions.discovery") }}
                                </button>
                                <button
                                    type="button"
                                    class="cp-mini-btn"
                                    :title="$t('components.CommandPalette.dataset_actions.train_tooltip')"
                                    @click.stop="openDatasetIn(entry.item.file, 'train')"
                                >
                                    {{ $t("components.CommandPalette.dataset_actions.train") }}
                                </button>
                                <button
                                    type="button"
                                    class="cp-mini-btn"
                                    :title="$t('components.CommandPalette.dataset_actions.workspace_tooltip')"
                                    @click.stop="openDatasetIn(entry.item.file, 'workspace')"
                                >
                                    {{ $t("components.CommandPalette.dataset_actions.workspace") }}
                                </button>
                            </div>

                            <!-- Inline Clone & Tweak + status badge for Queue tasks -->
                            <div v-else-if="entry.item.group === 'queues'" class="cp-queue-actions" @click.stop>
                                <button
                                    type="button"
                                    class="cp-mini-btn cp-clone-btn"
                                    :title="$t('components.CommandPalette.queue.clone_tweak_tooltip')"
                                    @click.stop="cloneQueueFromPalette(entry.item.queue)"
                                >
                                    <i class="el-icon-document-copy" aria-hidden="true"></i>
                                    <span>{{ $t("components.CommandPalette.queue.clone_tweak") }}</span>
                                </button>
                                <span
                                    v-if="entry.item.badge"
                                    class="cp-status-badge"
                                    :class="'is-' + entry.item.badgeTone"
                                >
                                    {{ entry.item.badge }}
                                </span>
                            </div>

                            <!-- Context pill / enter hint -->
                            <span v-else-if="entry.item.tag" class="cp-item-tag">{{ entry.item.tag }}</span>
                            <span v-if="activeIndex === entry.flatIndex && entry.item.group !== 'datasets'" class="cp-enter-hint" aria-hidden="true">↵</span>
                        </div>
                    </div>
                </div>

                <!-- Footer keycap hints -->
                <div class="cp-footer">
                    <div class="cp-hints">
                        <span class="cp-hint"><kbd>↑</kbd><kbd>↓</kbd> {{ $t("components.CommandPalette.footer.navigate") }}</span>
                        <span class="cp-hint-sep">·</span>
                        <span class="cp-hint"><kbd>↵</kbd> {{ $t("components.CommandPalette.footer.open") }}</span>
                        <span class="cp-hint-sep">·</span>
                        <span class="cp-hint"><kbd>?</kbd> {{ $t("components.CommandPalette.footer.ask_ai") }}</span>
                        <span class="cp-hint-sep">·</span>
                        <span class="cp-hint"><kbd>Esc</kbd> {{ $t("components.CommandPalette.footer.close") }}</span>
                    </div>
                    <div class="cp-footer-meta">
                        <span v-if="flatItems.length > 0">{{ $tc("components.CommandPalette.footer.result_count", flatItems.length, { count: flatItems.length }) }}</span>
                    </div>
                </div>
            </div>
        </div>
    </transition>
</template>

<script>
import axios from "axios";
import Fuse from "fuse.js";
import { readFilesInUserDirectory, fetchQueueList } from "@/api/backend";
import { clearAllCachedPlots } from "@/utils/plotCache";
import { requestOpenFigurePack } from "@/utils/closedLoopSession";
import { getFigureCount } from "@/utils/figurePack";
import queueWatcherBus from "@/utils/queueWatcherBus";
import { readSessionState, writeSessionState, parsePositiveInt } from "@/utils/viewState";
import {
    getActivePersistenceUser,
    savePaletteCache,
    loadPaletteCache,
} from "@/utils/workspacePersistence";
import { getLanguageOptions, switchLocale } from "@/utils/localeLoader";
import { cloneAndTweakQueue } from "@/utils/cloneQueueAction";
import { requestAskAssistant } from "@/utils/assistantBus";

var DATA_CACHE_TTL_MS = 30000;
var DEFAULT_DATASET_PREVIEW_LIMIT = 8;
var DEFAULT_QUEUE_PREVIEW_LIMIT = 8;

var STATUS_META = {
    0: { labelKey: "components.CommandPalette.status.created", tone: "info" },
    1: { labelKey: "components.CommandPalette.status.confirmed", tone: "info" },
    2: { labelKey: "components.CommandPalette.status.canceled", tone: "warning" },
    3: { labelKey: "components.CommandPalette.status.queued", tone: "primary" },
    4: { labelKey: "components.CommandPalette.status.processing", tone: "primary" },
    5: { labelKey: "components.CommandPalette.status.completed", tone: "success" },
    6: { labelKey: "components.CommandPalette.status.error", tone: "danger" },
    7: { labelKey: "components.CommandPalette.status.paused", tone: "warning" },
    8: { labelKey: "components.CommandPalette.status.resumed", tone: "primary" },
};

function formatHumanSize(bytes) {
    var num = Number(bytes);
    if (!isFinite(num) || num < 0) {
        return "";
    }
    if (num < 1024) {
        return Math.round(num) + " B";
    }
    if (num < 1024 * 1024) {
        return (num / 1024).toFixed(1) + " KB";
    }
    if (num < 1024 * 1024 * 1024) {
        return (num / (1024 * 1024)).toFixed(1) + " MB";
    }
    return (num / (1024 * 1024 * 1024)).toFixed(2) + " GB";
}

function normalizeCsvFile(file) {
    if (!file || typeof file !== "object") {
        return null;
    }
    var parsedId = parsePositiveInt(file.id);
    if (parsedId === null) {
        return null;
    }
    var itemType = parseInt(file.item_type, 10);
    if (itemType === 3) {
        return null;
    }
    var rawExt = typeof file.extension === "string" ? file.extension : "";
    var cleanExt = rawExt.replace(/^\./, "").toLowerCase();
    var baseDisplay = file.display_filename || file.basename || file.filename || ("dataset_" + parsedId);
    var suffix = rawExt ? (rawExt.charAt(0) === "." ? rawExt : "." + rawExt) : "";
    var basename =
        suffix && baseDisplay.toLowerCase().slice(-suffix.length) === suffix.toLowerCase()
            ? baseDisplay
            : baseDisplay + suffix;
    var isCsv = cleanExt === "csv" || basename.toLowerCase().slice(-4) === ".csv";
    if (!isCsv) {
        return null;
    }
    return {
        id: parsedId,
        basename: basename,
        filename: file.filename || baseDisplay,
        extension: cleanExt || "csv",
        item_type: isFinite(itemType) && itemType > 0 ? itemType : 1,
        size: typeof file.size !== "undefined" ? Number(file.size) || 0 : 0,
    };
}

export default {
    name: "CommandPalette",
    props: {
        visible: {
            type: Boolean,
            default: false,
        },
    },
    data: function () {
        return {
            query: "",
            activeIndex: 0,
            isFetching: false,
            rawDatasets: [],
            rawQueues: [],
            figurePackCount: 0,
        };
    },
    computed: {
        userId: function () {
            return this.$store && this.$store.getters ? this.$store.getters.user_id : 0;
        },
        resolvedUid: function () {
            var fromStore = parsePositiveInt(this.userId);
            if (fromStore !== null && fromStore > 0) {
                return fromStore;
            }
            var activeUid = getActivePersistenceUser();
            return typeof activeUid === "number" && isFinite(activeUid) && activeUid > 0 ? activeUid : 0;
        },
        selectedFiles: function () {
            return (this.$store && this.$store.getters && this.$store.getters.selectedFiles) || [];
        },
        primarySelectedFileId: function () {
            if (Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]) {
                return parsePositiveInt(this.selectedFiles[0].id);
            }
            return null;
        },
        selectedQueueID: function () {
            var qid = this.$store && this.$store.getters ? this.$store.getters.pandoraExplorationSelectedQueueID : "";
            return qid !== null && typeof qid !== "undefined" && String(qid).trim() !== "" ? String(qid).trim() : "";
        },
        terminalIsOpen: function () {
            return Boolean(this.$store && this.$store.getters && this.$store.getters.terminalIsOpen);
        },
        isGlobalAdmin: function () {
            var r = this.$store && this.$store.getters ? this.$store.getters.user_role : 0;
            return parseInt(r, 10) === 1;
        },
        viewItems: function () {
            var activeFileName =
                Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]
                    ? this.selectedFiles[0].basename || this.selectedFiles[0].filename || String(this.$t("components.CommandPalette.tags.file_fallback", { id: this.selectedFiles[0].id }))
                    : "";
            var queueTag = this.selectedQueueID
                ? String(this.$t("components.CommandPalette.tags.queue_id", { id: this.selectedQueueID }))
                : String(this.$t("components.CommandPalette.tags.requires_queue"));
            var fileTag = activeFileName ? activeFileName : String(this.$t("components.CommandPalette.tags.requires_csv"));
            var adminTag = String(this.$t("components.CommandPalette.tags.admin"));

            var items = [
                {
                    id: "view:dashboard",
                    group: "views",
                    icon: "el-icon-odometer",
                    title: this.$t("components.CommandPalette.items.dashboard.title"),
                    subtitle: this.$t("components.CommandPalette.items.dashboard.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.dashboard.keywords") + " dashboard queue",
                    actionType: "route",
                    path: "/dashboard",
                },
                {
                    id: "view:workspace",
                    group: "views",
                    icon: "el-icon-folder-opened",
                    title: this.$t("components.CommandPalette.items.workspace.title"),
                    subtitle: this.$t("components.CommandPalette.items.workspace.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.workspace.keywords") + " workspace csv",
                    actionType: "route",
                    path: "/workspace/index",
                },
                {
                    id: "view:analysis",
                    group: "views",
                    icon: "el-icon-video-play",
                    title: this.$t("components.CommandPalette.items.analysis.title"),
                    subtitle: this.$t("components.CommandPalette.items.analysis.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.analysis.keywords") + " simon ml",
                    tag: fileTag,
                    actionType: "analysis",
                },
                {
                    id: "view:exploration",
                    group: "views",
                    icon: "el-icon-data-analysis",
                    title: this.$t("components.CommandPalette.items.exploration.title"),
                    subtitle: this.$t("components.CommandPalette.items.exploration.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exploration.keywords") + " simon exploration",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "",
                },
                {
                    id: "view:exp:datasets",
                    group: "views",
                    icon: "el-icon-files",
                    title: this.$t("components.CommandPalette.items.exp_datasets.title"),
                    subtitle: this.$t("components.CommandPalette.items.exp_datasets.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exp_datasets.keywords") + " datasets resamples",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "datasets",
                },
                {
                    id: "view:exp:varimp",
                    group: "views",
                    icon: "el-icon-s-data",
                    title: this.$t("components.CommandPalette.items.exp_varimp.title"),
                    subtitle: this.$t("components.CommandPalette.items.exp_varimp.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exp_varimp.keywords") + " varimp",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "varImp",
                },
                {
                    id: "view:exp:roc",
                    group: "views",
                    icon: "el-icon-data-line",
                    title: this.$t("components.CommandPalette.items.exp_roc.title"),
                    subtitle: this.$t("components.CommandPalette.items.exp_roc.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exp_roc.keywords") + " roc auc pr",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "rocAnalysisTab",
                },
                {
                    id: "view:exp:summary",
                    group: "views",
                    icon: "el-icon-data-board",
                    title: this.$t("components.CommandPalette.items.exp_summary.title"),
                    subtitle: this.$t("components.CommandPalette.items.exp_summary.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exp_summary.keywords") + " summary metrics",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "summaryTab",
                },
                {
                    id: "view:exp:interpretation",
                    group: "views",
                    icon: "el-icon-discover",
                    title: this.$t("components.CommandPalette.items.exp_interpretation.title"),
                    subtitle: this.$t("components.CommandPalette.items.exp_interpretation.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exp_interpretation.keywords") + " shap dalex pdp ice ale",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "modelInterpretationTab",
                },
                {
                    id: "view:exp:sam",
                    group: "views",
                    icon: "el-icon-s-marketing",
                    title: this.$t("components.CommandPalette.items.exp_sam.title"),
                    subtitle: this.$t("components.CommandPalette.items.exp_sam.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exp_sam.keywords") + " sam samr fdr qvalue",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "samrAnalysisTab",
                },
                {
                    id: "view:exp:permutation",
                    group: "views",
                    icon: "el-icon-data-analysis",
                    title: this.$t("components.CommandPalette.items.exp_permutation.title"),
                    subtitle: this.$t("components.CommandPalette.items.exp_permutation.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.exp_permutation.keywords") + " permutation chance null learning curve vip",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "permutationChanceTab",
                },
                {
                    id: "view:discovery",
                    group: "views",
                    icon: "el-icon-magic-stick",
                    title: this.$t("components.CommandPalette.items.discovery.title"),
                    subtitle: this.$t("components.CommandPalette.items.discovery.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.discovery.keywords") + " eda",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "overviewTab",
                },
                {
                    id: "view:disc:overview",
                    group: "views",
                    icon: "el-icon-s-data",
                    title: this.$t("components.CommandPalette.items.disc_overview.title"),
                    subtitle: this.$t("components.CommandPalette.items.disc_overview.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.disc_overview.keywords") + " eda qc",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "overviewTab",
                },
                {
                    id: "view:disc:correlation",
                    group: "views",
                    icon: "el-icon-s-grid",
                    title: this.$t("components.CommandPalette.items.disc_correlation.title"),
                    subtitle: this.$t("components.CommandPalette.items.disc_correlation.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.disc_correlation.keywords") + " corrplot pearson spearman",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "correlationTab",
                },
                {
                    id: "view:disc:clustering",
                    group: "views",
                    icon: "el-icon-share",
                    title: this.$t("components.CommandPalette.items.disc_clustering.title"),
                    subtitle: this.$t("components.CommandPalette.items.disc_clustering.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.disc_clustering.keywords") + " heatmap dendrogram",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "clusteringTab",
                },
                {
                    id: "view:disc:pca",
                    group: "views",
                    icon: "el-icon-pie-chart",
                    title: this.$t("components.CommandPalette.items.disc_pca.title"),
                    subtitle: this.$t("components.CommandPalette.items.disc_pca.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.disc_pca.keywords") + " pca mca famd",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "pcaAnalysisTab",
                },
                {
                    id: "view:disc:tsne",
                    group: "views",
                    icon: "el-icon-discover",
                    title: this.$t("components.CommandPalette.items.disc_tsne.title"),
                    subtitle: this.$t("components.CommandPalette.items.disc_tsne.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.disc_tsne.keywords") + " tsne t-sne louvain dbscan kmeans",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "tSNETab",
                },
                {
                    id: "view:disc:umap",
                    group: "views",
                    icon: "el-icon-connection",
                    title: this.$t("components.CommandPalette.items.disc_umap.title"),
                    subtitle: this.$t("components.CommandPalette.items.disc_umap.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.disc_umap.keywords") + " umap",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "umapTab",
                },
                {
                    id: "view:api_docs",
                    group: "views",
                    icon: "el-icon-key",
                    title: this.$t("components.CommandPalette.items.api_docs.title"),
                    subtitle: this.$t("components.CommandPalette.items.api_docs.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.api_docs.keywords") + " api key token rest swagger docs",
                    actionType: "route",
                    path: "/api/index",
                },
                {
                    id: "view:settings",
                    group: "views",
                    icon: "el-icon-setting",
                    title: this.$t("components.CommandPalette.items.settings.title"),
                    subtitle: this.$t("components.CommandPalette.items.settings.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.settings.keywords") + " settings api",
                    actionType: "route",
                    path: "/settings/index",
                    query: this.isGlobalAdmin ? { startIndex: "1" } : {},
                },
            ];

            if (this.isGlobalAdmin) {
                items = items.concat([
                    {
                        id: "view:admin:overview",
                        group: "views",
                        icon: "fa fa-shield",
                        title: this.$t("components.CommandPalette.items.admin_overview.title"),
                        subtitle: this.$t("components.CommandPalette.items.admin_overview.subtitle"),
                        keywords: this.$t("components.CommandPalette.items.admin_overview.keywords") + " admin simon",
                        tag: adminTag,
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "overview" },
                    },
                    {
                        id: "view:admin:users",
                        group: "views",
                        icon: "el-icon-user-solid",
                        title: this.$t("components.CommandPalette.items.admin_users.title"),
                        subtitle: this.$t("components.CommandPalette.items.admin_users.subtitle"),
                        keywords: this.$t("components.CommandPalette.items.admin_users.keywords") + " admin users",
                        tag: adminTag,
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "users" },
                    },
                    {
                        id: "view:admin:queues",
                        group: "views",
                        icon: "el-icon-cpu",
                        title: this.$t("components.CommandPalette.items.admin_queues.title"),
                        subtitle: this.$t("components.CommandPalette.items.admin_queues.subtitle"),
                        keywords: this.$t("components.CommandPalette.items.admin_queues.keywords") + " admin queues simon",
                        tag: adminTag,
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "queues" },
                    },
                    {
                        id: "view:admin:storage",
                        group: "views",
                        icon: "el-icon-coin",
                        title: this.$t("components.CommandPalette.items.admin_storage.title"),
                        subtitle: this.$t("components.CommandPalette.items.admin_storage.subtitle"),
                        keywords: this.$t("components.CommandPalette.items.admin_storage.keywords") + " admin storage csv",
                        tag: adminTag,
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "storage" },
                    },
                    {
                        id: "view:admin:catalog",
                        group: "views",
                        icon: "el-icon-collection",
                        title: this.$t("components.CommandPalette.items.admin_catalog.title"),
                        subtitle: this.$t("components.CommandPalette.items.admin_catalog.subtitle"),
                        keywords: this.$t("components.CommandPalette.items.admin_catalog.keywords") + " admin ml catalog",
                        tag: adminTag,
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "catalog" },
                    },
                    {
                        id: "view:admin:system",
                        group: "views",
                        icon: "el-icon-document-checked",
                        title: this.$t("components.CommandPalette.items.admin_system.title"),
                        subtitle: this.$t("components.CommandPalette.items.admin_system.subtitle"),
                        keywords: this.$t("components.CommandPalette.items.admin_system.keywords") + " admin git audit",
                        tag: adminTag,
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "system" },
                    },
                ]);
            }

            return items;
        },
        datasetItems: function () {
            var self = this;
            var kwBase = String(this.$t("components.CommandPalette.dataset_actions.keywords"));
            return this.rawDatasets.map(function (entry) {
                var norm = entry.file;
                var subParts = [String(self.$t("components.CommandPalette.dataset_actions.subtitle_id", { id: norm.id }))];
                if (entry.humanSize) {
                    subParts.push(entry.humanSize);
                }
                if (entry.dirLabel && entry.dirLabel !== "uploads") {
                    subParts.push(entry.dirLabel);
                }
                return {
                    id: "dataset:" + norm.id,
                    group: "datasets",
                    icon: "el-icon-document",
                    title: norm.basename,
                    subtitle: subParts.join(" · "),
                    keywords: kwBase + " csv " + norm.id + " " + norm.basename + " " + norm.filename,
                    actionType: "dataset",
                    file: norm,
                };
            });
        },
        queueItems: function () {
            var self = this;
            var kwBase = String(this.$t("components.CommandPalette.queue.keywords"));
            return this.rawQueues.map(function (entry) {
                var stMeta = STATUS_META[entry.statusCode];
                var stLabel = stMeta
                    ? String(self.$t(stMeta.labelKey))
                    : String(self.$t("components.CommandPalette.status.unknown_code", { code: entry.statusCode }));
                var stTone = stMeta ? stMeta.tone : "info";
                var qName = entry.queueName || String(self.$t("components.CommandPalette.queue.default_name"));
                var modelsInfo =
                    entry.modelsSuccess > 0
                        ? String(self.$tc("components.CommandPalette.queue.models_succeeded", entry.modelsSuccess, { count: entry.modelsSuccess }))
                        : entry.statusCode === 5
                        ? String(self.$t("components.CommandPalette.queue.click_explore"))
                        : String(self.$t("components.CommandPalette.queue.click_inspect"));
                return {
                    id: "queue:" + entry.qid,
                    group: "queues",
                    icon: entry.statusCode === 5 ? "el-icon-finished" : "el-icon-tickets",
                    title: self.$t("components.CommandPalette.queue.title", { id: entry.qid, name: qName }),
                    subtitle: modelsInfo,
                    keywords: kwBase + " queue #" + entry.qid + " " + entry.qid + " " + qName + " " + stLabel,
                    badge: stLabel,
                    badgeTone: stTone,
                    actionType: "queue",
                    queueId: String(entry.qid),
                    status: entry.statusCode,
                    queue: entry,
                };
            });
        },
        contextAiItems: function () {
            var routePath = this.$route && this.$route.path ? String(this.$route.path) : "/";
            var noneText = String(this.$t("components.CommandPalette.ai_prompts.none_selected"));
            var activeFileName =
                Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 && this.selectedFiles[0]
                    ? this.selectedFiles[0].basename ||
                      this.selectedFiles[0].filename ||
                      String(this.$t("components.CommandPalette.tags.file_fallback", { id: this.selectedFiles[0].id }))
                    : noneText;
            var activeQueueText = this.selectedQueueID
                ? String(this.$t("components.CommandPalette.tags.queue_id", { id: this.selectedQueueID }))
                : noneText;
            var quickTag = String(this.$t("components.CommandPalette.ai.quick_tag"));

            var explainPrompt = "";
            if (routePath.indexOf("/apps/supervised-learning/start-exploration") === 0 && this.selectedQueueID) {
                explainPrompt = String(
                    this.$t("components.CommandPalette.ai_prompts.explain_exploration", {
                        queueId: this.selectedQueueID,
                    })
                );
            } else if (routePath.indexOf("/apps/unsupervised-learning/start-exploration") === 0) {
                explainPrompt = String(
                    this.$t("components.CommandPalette.ai_prompts.explain_discovery", {
                        dataset: activeFileName,
                    })
                );
            } else if (routePath.indexOf("/apps/supervised-learning/start-analysis") === 0) {
                explainPrompt = String(
                    this.$t("components.CommandPalette.ai_prompts.explain_analysis", {
                        dataset: activeFileName,
                    })
                );
            } else if (routePath.indexOf("/workspace") === 0) {
                explainPrompt = String(
                    this.$t("components.CommandPalette.ai_prompts.explain_workspace", {
                        dataset: activeFileName,
                    })
                );
            } else {
                explainPrompt = String(this.$t("components.CommandPalette.ai_prompts.explain_default"));
            }

            var nextStepPrompt = String(
                this.$t("components.CommandPalette.ai_prompts.next_step", {
                    route: routePath,
                    dataset: activeFileName,
                    queue: activeQueueText,
                })
            );
            var auditPrompt = String(
                this.$t("components.CommandPalette.ai_prompts.audit_risks", {
                    route: routePath,
                    dataset: activeFileName,
                    queue: activeQueueText,
                })
            );

            return [
                {
                    id: "ai:explain-view",
                    group: "actions",
                    icon: "el-icon-magic-stick",
                    title: this.$t("components.CommandPalette.ai.explain_view.title"),
                    subtitle: this.$t("components.CommandPalette.ai.explain_view.subtitle"),
                    keywords: this.$t("components.CommandPalette.ai.explain_view.keywords") + " ai assistant explain interpret",
                    tag: quickTag,
                    actionType: "ask-assistant",
                    prompt: explainPrompt,
                    autoSend: true,
                    contextKey: "command_palette_explain_view",
                },
                {
                    id: "ai:next-step",
                    group: "actions",
                    icon: "el-icon-magic-stick",
                    title: this.$t("components.CommandPalette.ai.next_step.title"),
                    subtitle: this.$t("components.CommandPalette.ai.next_step.subtitle"),
                    keywords: this.$t("components.CommandPalette.ai.next_step.keywords") + " ai assistant next step workflow",
                    tag: quickTag,
                    actionType: "ask-assistant",
                    prompt: nextStepPrompt,
                    autoSend: true,
                    contextKey: "command_palette_next_step",
                },
                {
                    id: "ai:audit-risks",
                    group: "actions",
                    icon: "el-icon-magic-stick",
                    title: this.$t("components.CommandPalette.ai.audit_risks.title"),
                    subtitle: this.$t("components.CommandPalette.ai.audit_risks.subtitle"),
                    keywords: this.$t("components.CommandPalette.ai.audit_risks.keywords") + " ai assistant qc batch leakage audit",
                    tag: quickTag,
                    actionType: "ask-assistant",
                    prompt: auditPrompt,
                    autoSend: true,
                    contextKey: "command_palette_audit_risks",
                },
            ];
        },
        languageItems: function () {
            var activeLocale = (this.$i18n && this.$i18n.locale) || "en";
            var options = getLanguageOptions(this.$i18n, activeLocale);
            var activeTag = String(this.$t("components.CommandPalette.languages.active_tag"));
            var subtitleBase = String(this.$t("components.CommandPalette.languages.subtitle"));
            var kwBase = String(this.$t("components.CommandPalette.languages.keywords"));
            var out = [];
            for (var i = 0; i < options.length; i++) {
                var opt = options[i];
                var displayName = opt.showLocalized
                    ? opt.nativeName + " (" + opt.localizedName + ")"
                    : opt.nativeName;
                var isCurrent = opt.code === activeLocale;
                out.push({
                    id: "lang:" + opt.code,
                    group: "languages",
                    icon: "el-icon-s-flag",
                    title: this.$t("components.CommandPalette.languages.item_title", { language: displayName }),
                    subtitle: subtitleBase + " (" + opt.code + ")",
                    keywords:
                        kwBase +
                        " language locale translate " +
                        opt.code +
                        " " +
                        opt.nativeName +
                        " " +
                        opt.localizedName,
                    tag: isCurrent ? activeTag : String(opt.code || "").toUpperCase(),
                    actionType: "switch-locale",
                    localeCode: opt.code,
                });
            }
            return out;
        },
        actionItems: function () {
            var figCount = this.figurePackCount;
            return [
                {
                    id: "action:figure-pack",
                    group: "actions",
                    icon: "el-icon-collection-tag",
                    title: this.$t("components.CommandPalette.items.action_figure_pack.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_figure_pack.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_figure_pack.keywords") + " svg zip",
                    tag: figCount > 0
                        ? this.$t("components.CommandPalette.tags.pinned_count", { count: figCount })
                        : this.$t("components.CommandPalette.tags.empty"),
                    actionType: "open-figure-pack",
                },
                {
                    id: "action:open-assistant",
                    group: "actions",
                    icon: "el-icon-chat-dot-round",
                    title: this.$t("components.CommandPalette.items.action_open_assistant.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_open_assistant.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_open_assistant.keywords") + " ai llm agy-api",
                    tag: "Ctrl+Shift+A",
                    actionType: "open-assistant",
                },
                {
                    id: "action:terminal",
                    group: "actions",
                    icon: "el-icon-monitor",
                    title: this.$t("components.CommandPalette.items.action_terminal.title"),
                    subtitle: this.terminalIsOpen
                        ? this.$t("components.CommandPalette.items.action_terminal.subtitle_open")
                        : this.$t("components.CommandPalette.items.action_terminal.subtitle_closed"),
                    keywords: this.$t("components.CommandPalette.items.action_terminal.keywords") + " terminal logs",
                    tag: this.terminalIsOpen
                        ? this.$t("components.CommandPalette.tags.open")
                        : this.$t("components.CommandPalette.tags.closed"),
                    actionType: "toggle-terminal",
                },
                {
                    id: "action:terminal-dock-right",
                    group: "actions",
                    icon: "el-icon-s-unfold",
                    title: this.$t("components.CommandPalette.items.action_dock_right.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_dock_right.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_dock_right.keywords") + " dock right",
                    tag: this.$t("components.CommandPalette.tags.dock_right"),
                    actionType: "dock-terminal",
                    dockPosition: "right",
                },
                {
                    id: "action:terminal-dock-bottom",
                    group: "actions",
                    icon: "el-icon-bottom",
                    title: this.$t("components.CommandPalette.items.action_dock_bottom.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_dock_bottom.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_dock_bottom.keywords") + " dock bottom",
                    tag: this.$t("components.CommandPalette.tags.dock_bottom"),
                    actionType: "dock-terminal",
                    dockPosition: "bottom",
                },
                {
                    id: "action:terminal-dock-float",
                    group: "actions",
                    icon: "el-icon-copy-document",
                    title: this.$t("components.CommandPalette.items.action_dock_float.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_dock_float.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_dock_float.keywords") + " dock float",
                    tag: this.$t("components.CommandPalette.tags.dock_float"),
                    actionType: "dock-terminal",
                    dockPosition: "float",
                },
                {
                    id: "action:guide",
                    group: "actions",
                    icon: "el-icon-guide",
                    title: this.$t("components.CommandPalette.items.action_guide.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_guide.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_guide.keywords") + " guide tour",
                    actionType: "start-guide",
                },
                {
                    id: "action:clear-plot-cache",
                    group: "actions",
                    icon: "el-icon-delete",
                    title: this.$t("components.CommandPalette.items.action_clear_plot_cache.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_clear_plot_cache.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_clear_plot_cache.keywords") + " cache indexeddb",
                    actionType: "clear-plot-cache",
                },
                {
                    id: "action:settings",
                    group: "actions",
                    icon: "el-icon-s-tools",
                    title: this.$t("components.CommandPalette.items.action_settings.title"),
                    subtitle: this.$t("components.CommandPalette.items.action_settings.subtitle"),
                    keywords: this.$t("components.CommandPalette.items.action_settings.keywords") + " settings",
                    actionType: "route",
                    path: "/settings/index",
                    query: { startIndex: "1" },
                },
            ];
        },
        allSearchableItems: function () {
            return this.viewItems.concat(
                this.datasetItems,
                this.queueItems,
                this.actionItems,
                this.contextAiItems,
                this.languageItems
            );
        },
        fuseInstance: function () {
            return new Fuse(this.allSearchableItems, {
                includeScore: true,
                threshold: 0.38,
                ignoreLocation: true,
                minMatchCharLength: 1,
                keys: [
                    { name: "title", weight: 0.55 },
                    { name: "keywords", weight: 0.25 },
                    { name: "subtitle", weight: 0.2 },
                ],
            });
        },
        groupedSections: function () {
            var trimmed = String(this.query || "").trim();
            var isAiPrefix = trimmed.length > 0 && (trimmed.charAt(0) === "?" || trimmed.charAt(0) === ">");
            var aiQuestion = isAiPrefix ? trimmed.slice(1).trim() : "";

            var buckets = {
                ai: [],
                views: [],
                datasets: [],
                queues: [],
                actions: [],
                languages: [],
            };

            var sectionBestScore = {
                ai: -1,
                views: 99,
                datasets: 99,
                queues: 99,
                actions: 99,
                languages: 99,
            };

            if (isAiPrefix) {
                if (aiQuestion) {
                    buckets.ai.push({
                        id: "ai:direct-query",
                        group: "ai",
                        icon: "el-icon-magic-stick",
                        title: this.$t("components.CommandPalette.ai.ask_prompt_title", { question: aiQuestion }),
                        subtitle: this.$t("components.CommandPalette.ai.ask_prompt_subtitle"),
                        tag: this.$t("components.CommandPalette.ai.send_tag"),
                        actionType: "ask-assistant",
                        prompt: aiQuestion,
                        autoSend: true,
                        contextKey: "command_palette_direct_question",
                    });
                } else {
                    buckets.ai.push({
                        id: "ai:direct-open",
                        group: "ai",
                        icon: "el-icon-magic-stick",
                        title: this.$t("components.CommandPalette.ai.type_question_title"),
                        subtitle: this.$t("components.CommandPalette.ai.type_question_subtitle"),
                        tag: this.$t("components.CommandPalette.ai.send_tag"),
                        actionType: "open-assistant",
                    });
                    buckets.actions = this.contextAiItems.slice();
                }
            } else if (!trimmed) {
                buckets.views = this.viewItems.slice();
                buckets.datasets = this.datasetItems.slice(0, DEFAULT_DATASET_PREVIEW_LIMIT);
                buckets.queues = this.queueItems.slice(0, DEFAULT_QUEUE_PREVIEW_LIMIT);
                buckets.actions = this.contextAiItems.concat(this.actionItems);
            } else {
                var hits = this.fuseInstance.search(trimmed);
                for (var i = 0; i < hits.length; i++) {
                    var hit = hits[i];
                    var item = hit && hit.item ? hit.item : null;
                    if (item && buckets[item.group]) {
                        var score = typeof hit.score === "number" && isFinite(hit.score) ? hit.score : 1;
                        if (score < sectionBestScore[item.group]) {
                            sectionBestScore[item.group] = score;
                        }
                        buckets[item.group].push(item);
                    }
                }
            }

            var defs = [
                { key: "ai", order: 0, title: this.$t("components.CommandPalette.sections.ai_assistant"), loading: false },
                { key: "views", order: 1, title: this.$t("components.CommandPalette.sections.views"), loading: false },
                { key: "datasets", order: 2, title: this.$t("components.CommandPalette.sections.datasets"), loading: this.isFetching && this.rawDatasets.length === 0 },
                { key: "queues", order: 3, title: this.$t("components.CommandPalette.sections.queues"), loading: this.isFetching && this.rawQueues.length === 0 },
                { key: "actions", order: 4, title: this.$t("components.CommandPalette.sections.actions"), loading: false },
                { key: "languages", order: 5, title: this.$t("components.CommandPalette.sections.languages"), loading: false },
            ];
            if (trimmed && !isAiPrefix) {
                defs.sort(function (a, b) {
                    var sa = sectionBestScore[a.key];
                    var sb = sectionBestScore[b.key];
                    if (sa !== sb) {
                        return sa - sb;
                    }
                    return a.order - b.order;
                });
            }

            var sections = [];
            var flatIdx = 0;
            for (var s = 0; s < defs.length; s++) {
                var def = defs[s];
                var list = buckets[def.key];
                if (list.length === 0) {
                    continue;
                }
                var wrapped = [];
                for (var j = 0; j < list.length; j++) {
                    wrapped.push({ item: list[j], flatIndex: flatIdx });
                    flatIdx += 1;
                }
                sections.push({
                    key: def.key,
                    title: def.title,
                    loading: def.loading,
                    items: wrapped,
                });
            }
            return sections;
        },
        flatItems: function () {
            var out = [];
            for (var i = 0; i < this.groupedSections.length; i++) {
                var entries = this.groupedSections[i].items;
                for (var j = 0; j < entries.length; j++) {
                    out.push(entries[j].item);
                }
            }
            return out;
        },
        activeItemDomId: function () {
            if (this.flatItems.length === 0) {
                return undefined;
            }
            return "cp-opt-" + this.activeIndex;
        },
    },
    watch: {
        visible: function (isOpen) {
            if (isOpen) {
                this.onOpen();
            } else {
                this.onClose();
            }
        },
        query: function () {
            this.activeIndex = 0;
            this.$nextTick(this.scrollActiveIntoView);
        },
        flatItems: function (items) {
            if (this.activeIndex >= items.length) {
                this.activeIndex = items.length > 0 ? items.length - 1 : 0;
            }
        },
        resolvedUid: function (newUid, oldUid) {
            if (newUid === oldUid) {
                return;
            }
            this.cancelFetch();
            this._lastFetchedAt = 0;
            this._lastFetchedUid = 0;
            this.rawDatasets = [];
            this.rawQueues = [];
            if (newUid > 0) {
                this.hydrateInstantCache();
            }
        },
    },
    created: function () {
        this._lastFetchedAt = 0;
        this._lastFetchedUid = 0;
        this._cancelSource = null;
        this._guideTimer = null;
        this._openRefreshTimer = null;
        this._previousFocus = null;
    },
    mounted: function () {
        this.hydrateInstantCache();
        if (this.visible) {
            this.onOpen();
        }
    },
    beforeDestroy: function () {
        this.cancelFetch();
        if (this._guideTimer) {
            clearTimeout(this._guideTimer);
            this._guideTimer = null;
        }
        if (this._openRefreshTimer) {
            clearTimeout(this._openRefreshTimer);
            this._openRefreshTimer = null;
        }
    },
    methods: {
        hydrateInstantCache: function () {
            var uid = this.resolvedUid;
            var cached = uid > 0 ? loadPaletteCache(uid) : null;
            var hasLiveForUid = this._lastFetchedUid === uid && this._lastFetchedAt > 0;

            var seenFiles = Object.create(null);
            var nextDatasets = [];
            var i;

            if (hasLiveForUid && this.rawDatasets.length > 0) {
                for (i = 0; i < this.rawDatasets.length; i++) {
                    var existingDs = this.rawDatasets[i];
                    if (existingDs && existingDs.file && existingDs.file.id) {
                        seenFiles[String(existingDs.file.id)] = true;
                        nextDatasets.push(existingDs);
                    }
                }
            } else if (cached && Array.isArray(cached.datasets)) {
                for (i = 0; i < cached.datasets.length; i++) {
                    var cds = normalizeCsvFile(cached.datasets[i]);
                    if (!cds || seenFiles[String(cds.id)]) {
                        continue;
                    }
                    seenFiles[String(cds.id)] = true;
                    nextDatasets.push({
                        humanSize: formatHumanSize(cds.size),
                        dirLabel: "",
                        size: cds.size || 0,
                        file: {
                            id: cds.id,
                            basename: cds.basename,
                            filename: cds.filename,
                            extension: cds.extension,
                            item_type: cds.item_type,
                        },
                    });
                }
            }

            if (Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0) {
                for (i = this.selectedFiles.length - 1; i >= 0; i--) {
                    var selNorm = normalizeCsvFile(this.selectedFiles[i]);
                    if (!selNorm || seenFiles[String(selNorm.id)]) {
                        continue;
                    }
                    seenFiles[String(selNorm.id)] = true;
                    nextDatasets.unshift({
                        humanSize: formatHumanSize(selNorm.size),
                        dirLabel: "",
                        size: selNorm.size || 0,
                        file: {
                            id: selNorm.id,
                            basename: selNorm.basename,
                            filename: selNorm.filename,
                            extension: selNorm.extension,
                            item_type: selNorm.item_type,
                        },
                    });
                }
            }

            if (nextDatasets.length > 0 || !hasLiveForUid) {
                this.rawDatasets = nextDatasets;
            }

            var seenQueues = Object.create(null);
            var nextQueues = [];

            if (hasLiveForUid && this.rawQueues.length > 0) {
                for (i = 0; i < this.rawQueues.length; i++) {
                    var existingQ = this.rawQueues[i];
                    if (existingQ && typeof existingQ.qid !== "undefined" && existingQ.qid !== null) {
                        seenQueues[String(existingQ.qid)] = true;
                        nextQueues.push(existingQ);
                    }
                }
            } else if (cached && Array.isArray(cached.queues)) {
                for (i = 0; i < cached.queues.length; i++) {
                    var cq = cached.queues[i];
                    var cqId = cq ? parsePositiveInt(typeof cq.id !== "undefined" ? cq.id : cq.qid) : null;
                    if (cqId === null || seenQueues[String(cqId)]) {
                        continue;
                    }
                    seenQueues[String(cqId)] = true;
                    nextQueues.push({
                        qid: cqId,
                        statusCode: Number(cq.status) || 0,
                        queueName: typeof cq.name === "string" ? cq.name : "",
                        modelsSuccess: Number(cq.completed_models) > 0 ? Number(cq.completed_models) : 0,
                    });
                }
            }

            if (queueWatcherBus && typeof queueWatcherBus.getActiveTaskIds === "function") {
                var activeIds = queueWatcherBus.getActiveTaskIds();
                if (Array.isArray(activeIds)) {
                    for (i = activeIds.length - 1; i >= 0; i--) {
                        var activeQid = parsePositiveInt(activeIds[i]);
                        if (activeQid !== null && !seenQueues[String(activeQid)]) {
                            seenQueues[String(activeQid)] = true;
                            nextQueues.unshift({
                                qid: activeQid,
                                statusCode: 4,
                                queueName: "",
                                modelsSuccess: 0,
                            });
                        }
                    }
                }
            }

            var selQid = parsePositiveInt(this.selectedQueueID);
            if (selQid !== null && !seenQueues[String(selQid)]) {
                seenQueues[String(selQid)] = true;
                nextQueues.unshift({
                    qid: selQid,
                    statusCode: 5,
                    queueName: "",
                    modelsSuccess: 0,
                });
            }

            if (nextQueues.length > 0 || !hasLiveForUid) {
                this.rawQueues = nextQueues;
            }
        },
        onOpen: function () {
            var self = this;
            this._previousFocus =
                typeof document !== "undefined" && document.activeElement ? document.activeElement : null;
            if (this.query !== "") {
                this.query = "";
            }
            if (this.activeIndex !== 0) {
                this.activeIndex = 0;
            }
            var nextFigCount = getFigureCount();
            if (this.figurePackCount !== nextFigCount) {
                this.figurePackCount = nextFigCount;
            }
            this.$nextTick(function () {
                if (self.$refs.searchInput && typeof self.$refs.searchInput.focus === "function") {
                    self.$refs.searchInput.focus();
                    if (typeof self.$refs.searchInput.select === "function") {
                        self.$refs.searchInput.select();
                    }
                }
                if (self.$refs.resultsList) {
                    self.$refs.resultsList.scrollTop = 0;
                }
            });
            if (this._openRefreshTimer) {
                clearTimeout(this._openRefreshTimer);
                this._openRefreshTimer = null;
            }
            this._openRefreshTimer = setTimeout(function () {
                self._openRefreshTimer = null;
                if (!self.visible) {
                    return;
                }
                self.hydrateInstantCache();
                self.ensureFreshData();
            }, 0);
        },
        onClose: function () {
            if (this._openRefreshTimer) {
                clearTimeout(this._openRefreshTimer);
                this._openRefreshTimer = null;
            }
            this.cancelFetch();
            if (this._previousFocus && typeof this._previousFocus.focus === "function") {
                try {
                    if (typeof document === "undefined" || document.contains(this._previousFocus)) {
                        this._previousFocus.focus();
                    }
                } catch (e) {
                    // Ignore focus restore failure
                }
            }
            this._previousFocus = null;
        },
        close: function () {
            this.$emit("update:visible", false);
            this.$emit("close");
        },
        clearQuery: function () {
            this.query = "";
            this.activeIndex = 0;
            this.$nextTick(function () {
                if (this.$refs.searchInput) {
                    this.$refs.searchInput.focus();
                }
            });
        },
        cancelFetch: function () {
            if (this._cancelSource) {
                this._cancelSource.cancel("Command palette closed");
                this._cancelSource = null;
            }
            this.isFetching = false;
        },
        ensureFreshData: function () {
            var now = Date.now();
            var uid = this.resolvedUid;
            if (uid <= 0) {
                return;
            }
            if (
                this._lastFetchedUid === uid &&
                this._lastFetchedAt > 0 &&
                now - this._lastFetchedAt < DATA_CACHE_TTL_MS
            ) {
                return;
            }
            this.fetchLiveData(uid);
        },
        fetchLiveData: function (uid) {
            this.cancelFetch();
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            this.isFetching = true;
            var self = this;

            var currentDir =
                (this.$store && this.$store.getters && this.$store.getters.workspace_current_directory) || "uploads";
            var filesReq = readFilesInUserDirectory(
                { selectedDirectory: "uploads", settings: { sort_by: "created", sort: false } },
                { silentError: true, cancelToken: source.token }
            ).catch(function (err) {
                if (axios.isCancel(err)) {
                    throw err;
                }
                return null;
            });

            var extraDirReq =
                currentDir && currentDir !== "uploads"
                    ? readFilesInUserDirectory(
                          { selectedDirectory: currentDir, settings: { sort_by: "created", sort: false } },
                          { silentError: true, cancelToken: source.token }
                      ).catch(function (err) {
                          if (axios.isCancel(err)) {
                              throw err;
                          }
                          return null;
                      })
                    : Promise.resolve(null);

            var queuesReq = fetchQueueList(
                { page: 1, limit: 25, sort: "-" },
                { silentError: true, cancelToken: source.token }
            ).catch(function (err) {
                if (axios.isCancel(err)) {
                    throw err;
                }
                return null;
            });

            Promise.all([filesReq, extraDirReq, queuesReq])
                .then(function (results) {
                    if (self._cancelSource !== source) {
                        return;
                    }
                    self._cancelSource = null;
                    self.isFetching = false;
                    self._lastFetchedAt = Date.now();
                    self._lastFetchedUid = uid;

                    var uploadsResp = results[0];
                    var extraResp = results[1];
                    var queuesResp = results[2];

                    var seenFileIds = Object.create(null);
                    var csvList = [];
                    var collectFiles = function (resp, dirLabel) {
                        var rows =
                            resp && resp.data && resp.data.success === true && Array.isArray(resp.data.message)
                                ? resp.data.message
                                : [];
                        for (var i = 0; i < rows.length; i++) {
                            var norm = normalizeCsvFile(rows[i]);
                            if (!norm || seenFileIds[String(norm.id)]) {
                                continue;
                            }
                            seenFileIds[String(norm.id)] = true;
                            csvList.push({
                                humanSize: formatHumanSize(norm.size),
                                dirLabel: dirLabel || "",
                                size: norm.size || 0,
                                file: {
                                    id: norm.id,
                                    basename: norm.basename,
                                    filename: norm.filename,
                                    extension: norm.extension,
                                    item_type: norm.item_type,
                                },
                            });
                        }
                    };

                    if (extraResp) {
                        collectFiles(extraResp, currentDir);
                    }
                    if (uploadsResp) {
                        collectFiles(uploadsResp, "uploads");
                    }
                    if (uploadsResp || extraResp) {
                        self.rawDatasets = csvList;
                    }

                    if (queuesResp && queuesResp.data && queuesResp.data.success === true) {
                        var msg = queuesResp.data.message;
                        var qRows = msg && Array.isArray(msg.queueList) ? msg.queueList : [];
                        var total =
                            msg && typeof msg.queueTotalItems !== "undefined"
                                ? Number(msg.queueTotalItems) || qRows.length
                                : qRows.length;
                        queueWatcherBus.updateSnapshot(qRows, { complete: true, total: total });

                        var mappedQueues = [];
                        for (var q = 0; q < qRows.length; q++) {
                            var row = qRows[q];
                            if (!row) {
                                continue;
                            }
                            var qid =
                                typeof row.queueID !== "undefined" && row.queueID !== null ? row.queueID : row.id;
                            if (qid === null || typeof qid === "undefined") {
                                continue;
                            }
                            var statusCode = Number(row.status);
                            var qName =
                                typeof row.queueName === "string" && row.queueName.trim()
                                    ? row.queueName.trim()
                                    : "";
                            var modelsSuccess =
                                typeof row.modelsSuccess !== "undefined" && Number(row.modelsSuccess) > 0
                                    ? Number(row.modelsSuccess)
                                    : 0;
                            mappedQueues.push({
                                qid: qid,
                                statusCode: statusCode,
                                queueName: qName,
                                modelsSuccess: modelsSuccess,
                            });
                        }
                        self.rawQueues = mappedQueues;
                    }

                    if (uid > 0 && (uploadsResp || extraResp || (queuesResp && queuesResp.data && queuesResp.data.success === true))) {
                        var cacheDatasets = self.rawDatasets.map(function (entry) {
                            return {
                                id: entry.file.id,
                                basename: entry.file.basename,
                                filename: entry.file.filename,
                                extension: entry.file.extension,
                                item_type: entry.file.item_type,
                                size: entry.size || 0,
                            };
                        });
                        var cacheQueues = self.rawQueues.map(function (entry) {
                            return {
                                id: Number(entry.qid),
                                name: entry.queueName || "",
                                status: entry.statusCode,
                                completed_models: entry.modelsSuccess || 0,
                            };
                        });
                        savePaletteCache(uid, cacheDatasets, cacheQueues);
                    }
                })
                .catch(function (err) {
                    if (axios.isCancel(err)) {
                        return;
                    }
                    if (self._cancelSource === source) {
                        self._cancelSource = null;
                        self.isFetching = false;
                    }
                });
        },
        moveActive: function (delta) {
            var count = this.flatItems.length;
            if (count === 0) {
                return;
            }
            this.activeIndex = (this.activeIndex + delta + count) % count;
            this.$nextTick(this.scrollActiveIntoView);
        },
        scrollActiveIntoView: function () {
            var refItem = this.$refs["item_" + this.activeIndex];
            var el = Array.isArray(refItem) ? refItem[0] : refItem;
            if (el && typeof el.scrollIntoView === "function") {
                try {
                    el.scrollIntoView({ block: "nearest" });
                } catch (e) {
                    el.scrollIntoView(false);
                }
            }
        },
        executeActive: function () {
            var item = this.flatItems[this.activeIndex];
            if (item) {
                this.executeItem(item);
            }
        },
        openDatasetIn: function (fileRecord, target) {
            if (!fileRecord || !fileRecord.id) {
                return;
            }
            var self = this;
            this.close();
            Promise.resolve(this.$store.dispatch("setSelectedFiles", [fileRecord])).then(function () {
                if (target === "train") {
                    self.$router.push({
                        path: "/apps/supervised-learning/start-analysis",
                        query: { file: String(fileRecord.id) },
                    });
                } else if (target === "workspace") {
                    self.$router.push({ path: "/workspace/index" });
                } else {
                    self.$router.push({
                        path: "/apps/unsupervised-learning/start-exploration",
                        query: { file: String(fileRecord.id) },
                    });
                }
            });
        },
        cloneQueueFromPalette: function (queueEntry) {
            var qid = queueEntry && typeof queueEntry.qid !== "undefined" ? queueEntry.qid : null;
            if (qid === null || qid === "") {
                return;
            }
            this.close();
            cloneAndTweakQueue({
                queueID: qid,
                router: this.$router,
                store: this.$store,
                message: this.$message,
            });
        },
        buildPaletteContextSnapshot: function () {
            var routePath = this.$route && this.$route.path ? String(this.$route.path) : "/";
            var activeFile =
                Array.isArray(this.selectedFiles) && this.selectedFiles.length > 0 ? this.selectedFiles[0] : null;
            return {
                route: routePath,
                fileId: activeFile ? activeFile.id : null,
                fileName: activeFile ? activeFile.basename || activeFile.filename || "" : "",
                queueId: this.selectedQueueID || "",
                locale: (this.$i18n && this.$i18n.locale) || "en",
            };
        },
        executeItem: function (item) {
            if (!item) {
                return;
            }
            var type = item.actionType;

            if (type === "ask-assistant") {
                var promptText = item.prompt ? String(item.prompt).trim() : "";
                var contextKey = item.contextKey || "command_palette";
                var snapshot = this.buildPaletteContextSnapshot();
                this.close();
                if (promptText) {
                    requestAskAssistant({
                        prompt: promptText,
                        autoSend: item.autoSend !== false,
                        contextKey: contextKey,
                        contextSnapshot: snapshot,
                    });
                } else {
                    var isCompactVp = typeof window !== "undefined" ? window.innerWidth < 1024 : false;
                    this.$store.dispatch("openAssistantPanel", { toggle: false, isCompact: isCompactVp });
                }
                return;
            }

            if (type === "switch-locale" && item.localeCode) {
                this.close();
                switchLocale(this.$i18n, this.$store, item.localeCode, {
                    message: this.$message,
                });
                return;
            }

            if (type === "route") {
                this.close();
                this.$router.push(
                    item.query ? { path: item.path, query: Object.assign({}, item.query) } : { path: item.path }
                );
                return;
            }

            if (type === "analysis") {
                this.close();
                if (this.primarySelectedFileId === null) {
                    if (this.$message) {
                        this.$message.info(this.$t("components.CommandPalette.messages.select_csv_analysis"));
                    }
                    this.$router.push({ path: "/workspace/index" });
                    return;
                }
                this.$router.push({
                    path: "/apps/supervised-learning/start-analysis",
                    query: { file: String(this.primarySelectedFileId) },
                });
                return;
            }

            if (type === "discovery") {
                this.close();
                if (this.primarySelectedFileId === null) {
                    if (this.$message) {
                        this.$message.info(this.$t("components.CommandPalette.messages.select_csv_discovery"));
                    }
                    this.$router.push({ path: "/workspace/index" });
                    return;
                }
                var discTab = item.tab || "overviewTab";
                this.$store.dispatch("setSimonEditingActiveTabName", discTab);
                var discQuery = { file: String(this.primarySelectedFileId) };
                if (discTab !== "overviewTab") {
                    discQuery.tab = discTab;
                }
                this.$router.push({
                    path: "/apps/unsupervised-learning/start-exploration",
                    query: discQuery,
                });
                return;
            }

            if (type === "exploration") {
                this.close();
                if (!this.selectedQueueID) {
                    if (this.$message) {
                        this.$message.info(this.$t("components.CommandPalette.messages.select_queue_exploration"));
                    }
                    this.$router.push({ path: "/dashboard" });
                    return;
                }
                var qid = this.selectedQueueID;
                var expQuery = { queue: String(qid) };
                if (item.subTab && item.subTab !== "datasets") {
                    expQuery.tab = item.subTab;
                    var scope = "exp:q" + String(qid);
                    var existing = readSessionState(scope, {});
                    var base = existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {};
                    writeSessionState(scope, Object.assign({}, base, { tab: item.subTab }));
                }
                this.$store.dispatch("setSimonExplorationnActiveTabName", "datasetsTab");
                this.$router.push({
                    path: "/apps/supervised-learning/start-exploration",
                    query: expQuery,
                });
                return;
            }

            if (type === "dataset") {
                this.openDatasetIn(item.file, "discovery");
                return;
            }

            if (type === "queue") {
                var targetQueueId = item.queueId;
                var self = this;
                this.close();
                if (Number(item.status) === 5) {
                    Promise.resolve(
                        this.$store.dispatch("setSimonExplorationSelectedQueueID", String(targetQueueId))
                    ).then(function () {
                        self.$router.push({
                            path: "/apps/supervised-learning/start-exploration",
                            query: { queue: String(targetQueueId) },
                        });
                    });
                } else {
                    this.$router.push({
                        path: "/dashboard",
                        query: { details: String(targetQueueId) },
                    });
                }
                return;
            }

            if (type === "open-figure-pack") {
                this.close();
                requestOpenFigurePack();
                return;
            }

            if (type === "open-assistant") {
                this.close();
                var isCompactViewport = typeof window !== "undefined" ? window.innerWidth < 1024 : false;
                this.$store.dispatch("openAssistantPanel", { toggle: false, isCompact: isCompactViewport });
                return;
            }

            if (type === "toggle-terminal") {
                this.close();
                this.$store.commit("SET_TERMINAL_OPEN", !this.terminalIsOpen);
                return;
            }

            if (type === "dock-terminal") {
                var targetPosition = item.dockPosition || "bottom";
                this.close();
                this.$store.dispatch("setTerminalMaximized", false);
                this.$store.commit("SET_TERMINAL_DOCK_POSITION", { position: targetPosition, markCustomized: true });
                if (!this.terminalIsOpen) {
                    this.$store.commit("SET_TERMINAL_OPEN", true);
                }
                return;
            }

            if (type === "start-guide") {
                this.close();
                if (this._guideTimer) {
                    clearTimeout(this._guideTimer);
                    this._guideTimer = null;
                }
                var onDash = this.$route && this.$route.path === "/dashboard";
                if (!onDash) {
                    this.$router.push({ path: "/dashboard" });
                    var rootRef = this.$root;
                    this._guideTimer = setTimeout(function () {
                        rootRef.$emit("pandora:start-guide");
                    }, 350);
                } else {
                    this.$root.$emit("pandora:start-guide");
                }
                return;
            }

            if (type === "clear-plot-cache") {
                var msgApi = this.$message;
                var clearedMsg = this.$t("components.CommandPalette.messages.plot_cache_cleared");
                this.close();
                clearAllCachedPlots().then(function () {
                    if (msgApi) {
                        msgApi.success(clearedMsg);
                    }
                });
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.cp-backdrop {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 3000;
    background: rgba(15, 23, 42, 0.58);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 10vh 16px 24px;
    box-sizing: border-box;
}

.cp-modal {
    width: 100%;
    max-width: 640px;
    max-height: 76vh;
    background: #ffffff;
    border: 1px solid rgba(148, 163, 184, 0.35);
    border-radius: 14px;
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.32), 0 4px 16px rgba(15, 23, 42, 0.12);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-sizing: border-box;
}

.cp-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 14px;
    background: #0f172a;
    border-bottom: 1px solid rgba(148, 163, 184, 0.18);
    flex: 0 0 auto;
}

.cp-search-icon {
    font-size: 17px;
    color: #818cf8;
    flex: 0 0 auto;
}

.cp-input {
    flex: 1 1 auto;
    min-width: 0;
    background: transparent;
    border: none;
    outline: none;
    color: #f8fafc;
    font-size: 14.5px;
    line-height: 1.4;
    padding: 2px 0;

    &::placeholder {
        color: #94a3b8;
    }
}

.cp-loading-icon {
    color: #818cf8;
    font-size: 15px;
    flex: 0 0 auto;
}

.cp-clear-btn {
    border: none;
    background: transparent;
    color: #94a3b8;
    cursor: pointer;
    padding: 2px;
    font-size: 15px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;

    &:hover {
        color: #f8fafc;
    }
}

.cp-esc-btn {
    flex: 0 0 auto;
    border: 1px solid rgba(148, 163, 184, 0.3);
    background: rgba(255, 255, 255, 0.08);
    color: #cbd5e1;
    font-size: 11px;
    font-weight: 600;
    font-family: inherit;
    padding: 3px 7px;
    border-radius: 5px;
    cursor: pointer;
    line-height: 1.2;

    &:hover {
        background: rgba(255, 255, 255, 0.16);
        color: #ffffff;
    }
}

.cp-body {
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 8px 8px 10px;
    background: #ffffff;
    -webkit-overflow-scrolling: touch;
}

.cp-empty {
    padding: 40px 20px;
    text-align: center;
    color: #64748b;
}

.cp-empty-icon {
    font-size: 28px;
    color: #cbd5e1;
    margin-bottom: 10px;
    display: block;
}

.cp-empty-title {
    font-size: 14px;
    font-weight: 600;
    color: #0f172a;
    margin-bottom: 4px;
}

.cp-empty-desc {
    font-size: 12.5px;
    color: #64748b;
}

.cp-section {
    & + .cp-section {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid #f1f5f9;
    }
}

.cp-section-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 10px 5px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #64748b;
}

.cp-section-count,
.cp-section-meta {
    font-size: 10.5px;
    font-weight: 600;
    color: #94a3b8;
    font-variant-numeric: tabular-nums;
}

.cp-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    cursor: pointer;
    transition: background-color 0.1s ease, color 0.1s ease;

    &.is-active {
        background: #eef2ff;
        box-shadow: inset 0 0 0 1px rgba(79, 70, 229, 0.25);

        .cp-item-title {
            color: #1e1b4b;
        }
        .cp-item-icon {
            background: #4f46e5;
            color: #ffffff;
            border-color: #4f46e5;
        }
    }
}

.cp-item-icon {
    flex: 0 0 auto;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    background: #f1f5f9;
    color: #334155;
    border: 1px solid #e2e8f0;
    transition: background-color 0.1s ease, color 0.1s ease, border-color 0.1s ease;

    &.is-datasets {
        background: #eff6ff;
        color: #1d4ed8;
        border-color: #dbeafe;
    }

    &.is-queues {
        background: #ecfdf5;
        color: #047857;
        border-color: #d1fae5;
    }

    &.is-actions {
        background: #f5f3ff;
        color: #5b21b6;
        border-color: #ede9fe;
    }

    &.is-ai {
        background: linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%);
        color: #4f46e5;
        border-color: #c7d2fe;
    }

    &.is-languages {
        background: #f0f9ff;
        color: #0369a1;
        border-color: #bae6fd;
    }
}

.cp-item-main {
    flex: 1 1 auto;
    min-width: 0;
}

.cp-item-title {
    font-size: 13px;
    font-weight: 600;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.3;
}

.cp-item-subtitle {
    font-size: 11.5px;
    color: #64748b;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.3;
    margin-top: 1px;
}

.cp-item-actions,
.cp-queue-actions {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 5px;
}

.cp-clone-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}

.cp-mini-btn {
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #334155;
    font-size: 11px;
    font-weight: 500;
    padding: 3px 7px;
    border-radius: 5px;
    cursor: pointer;
    line-height: 1.2;
    white-space: nowrap;
    transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;

    &:hover {
        border-color: #4f46e5;
        color: #4f46e5;
        background: #f5f3ff;
    }

    &.is-primary {
        border-color: #c7d2fe;
        background: #eef2ff;
        color: #4338ca;

        &:hover {
            background: #4f46e5;
            border-color: #4f46e5;
            color: #ffffff;
        }
    }
}

.cp-status-badge {
    flex: 0 0 auto;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    line-height: 1.4;
    white-space: nowrap;

    &.is-success {
        background: #ecfdf5;
        color: #047857;
        border: 1px solid #a7f3d0;
    }
    &.is-danger {
        background: #fef2f2;
        color: #b91c1c;
        border: 1px solid #fecaca;
    }
    &.is-warning {
        background: #fffbeb;
        color: #b45309;
        border: 1px solid #fde68a;
    }
    &.is-primary {
        background: #eef2ff;
        color: #4338ca;
        border: 1px solid #c7d2fe;
    }
    &.is-info {
        background: #f1f5f9;
        color: #475569;
        border: 1px solid #cbd5e1;
    }
}

.cp-item-tag {
    flex: 0 0 auto;
    font-size: 11px;
    color: #64748b;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    padding: 2px 7px;
    border-radius: 999px;
    max-width: 150px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.cp-enter-hint {
    flex: 0 0 auto;
    font-size: 12px;
    font-weight: 700;
    color: #4f46e5;
    margin-left: 2px;
}

.cp-footer {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 14px;
    background: #f8fafc;
    border-top: 1px solid #e2e8f0;
    font-size: 11.5px;
    color: #64748b;
}

.cp-hints {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
}

.cp-hint {
    display: inline-flex;
    align-items: center;
    gap: 3px;

    kbd {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 18px;
        height: 18px;
        padding: 0 4px;
        font-size: 10.5px;
        font-family: inherit;
        font-weight: 600;
        color: #334155;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 4px;
        box-shadow: 0 1px 0 rgba(15, 23, 42, 0.08);
    }
}

.cp-hint-sep {
    color: #cbd5e1;
}

.cp-footer-meta {
    font-variant-numeric: tabular-nums;
    color: #94a3b8;
    font-size: 11px;
}

.cp-fade-enter-active,
.cp-fade-leave-active {
    transition: opacity 0.14s ease;
}

.cp-fade-enter,
.cp-fade-leave-to {
    opacity: 0;
}

@media only screen and (max-width: 600px) {
    .cp-backdrop {
        padding: 12px 8px;
    }

    .cp-modal {
        max-height: 88vh;
        border-radius: 12px;
    }

    .cp-header {
        padding: 10px 11px;
        gap: 8px;
    }

    .cp-input {
        font-size: 14px;
    }

    .cp-item {
        flex-wrap: wrap;
        align-items: center;
        padding: 8px;
        gap: 8px;
    }

    .cp-item-main {
        flex: 1 1 calc(100% - 64px);
        min-width: 0;
        overflow: hidden;
    }

    .cp-item-title,
    .cp-item-subtitle {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .cp-item-actions,
    .cp-queue-actions {
        width: 100%;
        padding-left: 38px;
        justify-content: flex-start;
    }

    .cp-item-tag {
        display: none;
    }

    .cp-footer {
        padding: 7px 10px;
        font-size: 11px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .cp-fade-enter-active,
    .cp-fade-leave-active {
        transition: none;
    }
}
</style>
