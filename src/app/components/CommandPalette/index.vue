<template>
    <transition name="cp-fade">
        <div
            v-if="visible"
            class="cp-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Global command palette"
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
                        placeholder="Jump to view, tab, CSV dataset, queue #ID, or action..."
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
                    <i v-if="isFetching" class="el-icon-loading cp-loading-icon" title="Refreshing datasets & queue tasks"></i>
                    <button
                        v-if="query"
                        type="button"
                        class="cp-clear-btn"
                        aria-label="Clear search"
                        title="Clear search"
                        @click="clearQuery"
                    >
                        <i class="el-icon-circle-close" aria-hidden="true"></i>
                    </button>
                    <button
                        type="button"
                        class="cp-esc-btn"
                        aria-label="Close command palette"
                        @click="close"
                    >
                        Esc
                    </button>
                </div>

                <!-- Results List -->
                <div id="cp-results-list" ref="resultsList" class="cp-body" role="listbox">
                    <div v-if="groupedSections.length === 0" class="cp-empty">
                        <i class="el-icon-search cp-empty-icon" aria-hidden="true"></i>
                        <div class="cp-empty-title">No matches for "{{ query }}"</div>
                        <div class="cp-empty-desc">Try searching for a view (e.g. ROC, PCA, UMAP), dataset name, queue number, or action.</div>
                    </div>

                    <div
                        v-for="section in groupedSections"
                        :key="section.key"
                        class="cp-section"
                    >
                        <div class="cp-section-label">
                            <span>{{ section.title }}</span>
                            <span v-if="section.loading" class="cp-section-meta">Loading...</span>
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
                                    title="Open in Data Discovery"
                                    @click.stop="openDatasetIn(entry.item.file, 'discovery')"
                                >
                                    Discovery
                                </button>
                                <button
                                    type="button"
                                    class="cp-mini-btn"
                                    title="Start predictive ML training"
                                    @click.stop="openDatasetIn(entry.item.file, 'train')"
                                >
                                    Train ML
                                </button>
                                <button
                                    type="button"
                                    class="cp-mini-btn"
                                    title="Reveal in Workspace"
                                    @click.stop="openDatasetIn(entry.item.file, 'workspace')"
                                >
                                    Workspace
                                </button>
                            </div>

                            <!-- Status badge for Queue tasks -->
                            <span
                                v-else-if="entry.item.group === 'queues' && entry.item.badge"
                                class="cp-status-badge"
                                :class="'is-' + entry.item.badgeTone"
                            >
                                {{ entry.item.badge }}
                            </span>

                            <!-- Context pill / enter hint -->
                            <span v-else-if="entry.item.tag" class="cp-item-tag">{{ entry.item.tag }}</span>
                            <span v-if="activeIndex === entry.flatIndex && entry.item.group !== 'datasets'" class="cp-enter-hint" aria-hidden="true">↵</span>
                        </div>
                    </div>
                </div>

                <!-- Footer keycap hints -->
                <div class="cp-footer">
                    <div class="cp-hints">
                        <span class="cp-hint"><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
                        <span class="cp-hint-sep">·</span>
                        <span class="cp-hint"><kbd>↵</kbd> Open</span>
                        <span class="cp-hint-sep">·</span>
                        <span class="cp-hint"><kbd>Esc</kbd> Close</span>
                    </div>
                    <div class="cp-footer-meta">
                        <span v-if="flatItems.length > 0">{{ flatItems.length }} {{ flatItems.length === 1 ? "result" : "results" }}</span>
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

var DATA_CACHE_TTL_MS = 30000;
var DEFAULT_DATASET_PREVIEW_LIMIT = 8;
var DEFAULT_QUEUE_PREVIEW_LIMIT = 8;

var STATUS_META = {
    0: { label: "Created", tone: "info" },
    1: { label: "Confirmed", tone: "info" },
    2: { label: "Canceled", tone: "warning" },
    3: { label: "Queued", tone: "primary" },
    4: { label: "Processing", tone: "primary" },
    5: { label: "Completed", tone: "success" },
    6: { label: "Error", tone: "danger" },
    7: { label: "Paused", tone: "warning" },
    8: { label: "Resumed", tone: "primary" },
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
            datasetItems: [],
            queueItems: [],
            figurePackCount: 0,
        };
    },
    computed: {
        userId: function () {
            return this.$store && this.$store.getters ? this.$store.getters.user_id : 0;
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
                    ? this.selectedFiles[0].basename || this.selectedFiles[0].filename || ("File #" + this.selectedFiles[0].id)
                    : "";
            var queueTag = this.selectedQueueID ? "Queue #" + this.selectedQueueID : "Requires queue";
            var fileTag = activeFileName ? activeFileName : "Requires CSV";

            var items = [
                {
                    id: "view:dashboard",
                    group: "views",
                    icon: "el-icon-odometer",
                    title: "Dashboard",
                    subtitle: "Analysis queue overview, task statuses, and job history",
                    keywords: "home dashboard queue tasks jobs status",
                    actionType: "route",
                    path: "/dashboard",
                },
                {
                    id: "view:workspace",
                    group: "views",
                    icon: "el-icon-folder-opened",
                    title: "Workspace",
                    subtitle: "Upload, inspect, profile, and select CSV datasets",
                    keywords: "workspace files uploads csv datasets folders",
                    actionType: "route",
                    path: "/workspace/index",
                },
                {
                    id: "view:analysis",
                    group: "views",
                    icon: "el-icon-video-play",
                    title: "Start Predictive Analysis",
                    subtitle: "Configure features, preprocessing, and train supervised ML models",
                    keywords: "train ml supervised learning analysis start predictive models",
                    tag: fileTag,
                    actionType: "analysis",
                },
                {
                    id: "view:exploration",
                    group: "views",
                    icon: "el-icon-data-analysis",
                    title: "Results Exploration",
                    subtitle: "Inspect splits, trained models, and evaluation plots",
                    keywords: "exploration results supervised models evaluate",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "",
                },
                {
                    id: "view:exp:datasets",
                    group: "views",
                    icon: "el-icon-files",
                    title: "Exploration: Datasets",
                    subtitle: "Browse dataset resamples and trained models table",
                    keywords: "exploration datasets splits resamples models subtab",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "datasets",
                },
                {
                    id: "view:exp:varimp",
                    group: "views",
                    icon: "el-icon-s-data",
                    title: "Exploration: Variable Importance",
                    subtitle: "Ranked predictor importance across selected models",
                    keywords: "exploration varimp variable importance features predictors ranking",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "varImp",
                },
                {
                    id: "view:exp:roc",
                    group: "views",
                    icon: "el-icon-data-line",
                    title: "Exploration: ROC Analysis",
                    subtitle: "ROC curves, AUC comparisons, and PR metrics",
                    keywords: "exploration roc auc curve precision recall classification",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "rocAnalysisTab",
                },
                {
                    id: "view:exp:summary",
                    group: "views",
                    icon: "el-icon-data-board",
                    title: "Exploration: Model Summary",
                    subtitle: "Compare distributions and performance metrics across models",
                    keywords: "exploration summary compare metrics boxplots models",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "summaryTab",
                },
                {
                    id: "view:exp:interpretation",
                    group: "views",
                    icon: "el-icon-discover",
                    title: "Exploration: Model Interpretation",
                    subtitle: "SHAP, feature effects, and explainability diagnostics",
                    keywords: "exploration interpretation shap explainability dalex pdp",
                    tag: queueTag,
                    actionType: "exploration",
                    subTab: "modelInterpretationTab",
                },
                {
                    id: "view:discovery",
                    group: "views",
                    icon: "el-icon-magic-stick",
                    title: "Data Discovery",
                    subtitle: "Unsupervised exploration, dimensionality reduction & cohorts",
                    keywords: "discovery unsupervised editing exploration eda",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "overviewTab",
                },
                {
                    id: "view:disc:overview",
                    group: "views",
                    icon: "el-icon-s-data",
                    title: "Data Discovery: Overview",
                    subtitle: "Completeness, missingness, and feature distributions",
                    keywords: "discovery overview missing values distributions eda",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "overviewTab",
                },
                {
                    id: "view:disc:correlation",
                    group: "views",
                    icon: "el-icon-s-grid",
                    title: "Data Discovery: Correlation",
                    subtitle: "Pairwise feature correlation matrices and significance",
                    keywords: "discovery correlation corrplot pearson spearman matrix",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "correlationTab",
                },
                {
                    id: "view:disc:clustering",
                    group: "views",
                    icon: "el-icon-share",
                    title: "Data Discovery: Clustering",
                    subtitle: "Hierarchical clustering and scaled expression heatmaps",
                    keywords: "discovery clustering heatmap dendrogram unsupervised",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "clusteringTab",
                },
                {
                    id: "view:disc:pca",
                    group: "views",
                    icon: "el-icon-pie-chart",
                    title: "Data Discovery: PCA",
                    subtitle: "Principal component analysis, scree plots, and loadings",
                    keywords: "discovery pca mca famd principal component biplot loadings",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "pcaAnalysisTab",
                },
                {
                    id: "view:disc:tsne",
                    group: "views",
                    icon: "el-icon-discover",
                    title: "Data Discovery: t-SNE",
                    subtitle: "Nonlinear 2D Barnes-Hut t-SNE embedding and clustering",
                    keywords: "discovery tsne t-sne embedding louvain dbscan kmeans",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "tSNETab",
                },
                {
                    id: "view:disc:umap",
                    group: "views",
                    icon: "el-icon-connection",
                    title: "Data Discovery: UMAP",
                    subtitle: "Topology-preserving 2D UMAP projection",
                    keywords: "discovery umap manifold embedding projection",
                    tag: fileTag,
                    actionType: "discovery",
                    tab: "umapTab",
                },
                {
                    id: "view:settings",
                    group: "views",
                    icon: "el-icon-setting",
                    title: "Account Settings",
                    subtitle: "Account profile, personal recovery key, and preferences",
                    keywords: "settings profile preferences system configuration api recovery",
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
                        title: "Administration Center",
                        subtitle: "Platform KPIs, R worker pool, users, SIMON tasks, storage & audit log",
                        keywords: "admin administration center governance overview health",
                        tag: "Admin",
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "overview" },
                    },
                    {
                        id: "view:admin:users",
                        group: "views",
                        icon: "el-icon-user-solid",
                        title: "Admin: Users, Roles & Invites",
                        subtitle: "Manage user accounts, Global Admin roles, active sessions & invite codes",
                        keywords: "admin users roles sessions invites registration suspend password",
                        tag: "Admin",
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "users" },
                    },
                    {
                        id: "view:admin:queues",
                        group: "views",
                        icon: "el-icon-cpu",
                        title: "Admin: Global SIMON Tasks",
                        subtitle: "Monitor, inspect, pause/cancel, or explore all users' ML queues",
                        keywords: "admin queues simon tasks compute inspect pause cancel locks",
                        tag: "Admin",
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "queues" },
                    },
                    {
                        id: "view:admin:storage",
                        group: "views",
                        icon: "el-icon-coin",
                        title: "Admin: Storage & Datasets",
                        subtitle: "Cross-user file usage, CSV previews, and orphan artifact cleanup",
                        keywords: "admin storage files datasets disk preview orphans cleanup",
                        tag: "Admin",
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "storage" },
                    },
                    {
                        id: "view:admin:catalog",
                        group: "views",
                        icon: "el-icon-collection",
                        title: "Admin: ML Packages & Public Datasets",
                        subtitle: "Enable/disable SIMON ML algorithms and curate Public Datasets",
                        keywords: "admin packages algorithms catalog public datasets sync",
                        tag: "Admin",
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "catalog" },
                    },
                    {
                        id: "view:admin:system",
                        group: "views",
                        icon: "el-icon-document-checked",
                        title: "Admin: System Operations & Audit Log",
                        subtitle: "R worker pool telemetry, repository updates, and admin audit trail",
                        keywords: "admin system health update git logs audit trail",
                        tag: "Admin",
                        actionType: "route",
                        path: "/admin/index",
                        query: { tab: "system" },
                    },
                ]);
            }

            return items;
        },
        actionItems: function () {
            var figCount = this.figurePackCount;
            return [
                {
                    id: "action:figure-pack",
                    group: "actions",
                    icon: "el-icon-collection-tag",
                    title: "Open Publication Figure Pack (.zip)",
                    subtitle: "Review pinned vector SVGs, copy auto-generated Methods, and export ZIP bundle",
                    keywords: "figure pack pin svg zip publication bundle methods reproducibility manuscript export",
                    tag: figCount > 0 ? figCount + " pinned" : "Empty",
                    actionType: "open-figure-pack",
                },
                {
                    id: "action:open-assistant",
                    group: "actions",
                    icon: "el-icon-chat-dot-round",
                    title: "Open AI Assistant",
                    subtitle: "Ask context-aware questions about datasets, plots, QC, or models",
                    keywords: "ai assistant chat llm copilot agy-api help ask explain prompt",
                    tag: "Ctrl+Shift+A",
                    actionType: "open-assistant",
                },
                {
                    id: "action:terminal",
                    group: "actions",
                    icon: "el-icon-monitor",
                    title: "Toggle Live Server Terminal",
                    subtitle: this.terminalIsOpen ? "Currently open — press Enter to close drawer" : "Inspect backend logs and live server console",
                    keywords: "terminal logs console server drawer debug toggle",
                    tag: this.terminalIsOpen ? "Open" : "Closed",
                    actionType: "toggle-terminal",
                },
                {
                    id: "action:terminal-dock-right",
                    group: "actions",
                    icon: "el-icon-s-unfold",
                    title: "Dock Terminal & AI to Right",
                    subtitle: "Pin the console and AI assistant as a right split co-pilot rail",
                    keywords: "terminal ai assistant dock right rail side split panel layout",
                    tag: "Right",
                    actionType: "dock-terminal",
                    dockPosition: "right",
                },
                {
                    id: "action:terminal-dock-bottom",
                    group: "actions",
                    icon: "el-icon-bottom",
                    title: "Dock Terminal & AI to Bottom",
                    subtitle: "Pin the console and AI assistant as a bottom split drawer",
                    keywords: "terminal ai assistant dock bottom drawer horizontal split panel layout",
                    tag: "Bottom",
                    actionType: "dock-terminal",
                    dockPosition: "bottom",
                },
                {
                    id: "action:terminal-dock-float",
                    group: "actions",
                    icon: "el-icon-copy-document",
                    title: "Float Terminal & AI Window",
                    subtitle: "Detach the console and AI assistant into a draggable floating window",
                    keywords: "terminal ai assistant float window detach popout overlay panel layout",
                    tag: "Float",
                    actionType: "dock-terminal",
                    dockPosition: "float",
                },
                {
                    id: "action:guide",
                    group: "actions",
                    icon: "el-icon-guide",
                    title: "Start Interactive Guide",
                    subtitle: "Launch the step-by-step PANDORA walkthrough tour",
                    keywords: "guide tour walkthrough help onboarding tutorial interactive",
                    actionType: "start-guide",
                },
                {
                    id: "action:clear-plot-cache",
                    group: "actions",
                    icon: "el-icon-delete",
                    title: "Clear Local Plot Cache",
                    subtitle: "Evict all locally cached plot responses from IndexedDB",
                    keywords: "clear cache plots indexeddb refresh reset storage",
                    actionType: "clear-plot-cache",
                },
                {
                    id: "action:settings",
                    group: "actions",
                    icon: "el-icon-s-tools",
                    title: "System Settings",
                    subtitle: "Manage user profile, keys, and system configuration",
                    keywords: "action system settings preferences profile",
                    actionType: "route",
                    path: "/settings/index",
                    query: { startIndex: "1" },
                },
            ];
        },
        allSearchableItems: function () {
            return this.viewItems.concat(this.datasetItems, this.queueItems, this.actionItems);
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
            var buckets = {
                views: [],
                datasets: [],
                queues: [],
                actions: [],
            };

            if (!trimmed) {
                buckets.views = this.viewItems.slice();
                buckets.datasets = this.datasetItems.slice(0, DEFAULT_DATASET_PREVIEW_LIMIT);
                buckets.queues = this.queueItems.slice(0, DEFAULT_QUEUE_PREVIEW_LIMIT);
                buckets.actions = this.actionItems.slice();
            } else {
                var hits = this.fuseInstance.search(trimmed);
                for (var i = 0; i < hits.length; i++) {
                    var item = hits[i] && hits[i].item ? hits[i].item : null;
                    if (item && buckets[item.group]) {
                        buckets[item.group].push(item);
                    }
                }
            }

            var defs = [
                { key: "views", title: "Views & Analysis Tabs", loading: false },
                { key: "datasets", title: "Workspace Datasets", loading: this.isFetching && this.datasetItems.length === 0 },
                { key: "queues", title: "Analysis Queue Tasks", loading: this.isFetching && this.queueItems.length === 0 },
                { key: "actions", title: "Quick Actions", loading: false },
            ];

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
        userId: function () {
            this._lastFetchedAt = 0;
            this._lastFetchedUser = null;
            this.datasetItems = [];
            this.queueItems = [];
        },
    },
    created: function () {
        this._lastFetchedAt = 0;
        this._lastFetchedUser = null;
        this._cancelSource = null;
        this._guideTimer = null;
        this._previousFocus = null;
    },
    mounted: function () {
        // Handle initial mount when lazy-loaded with visible already true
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
    },
    methods: {
        onOpen: function () {
            this._previousFocus =
                typeof document !== "undefined" && document.activeElement ? document.activeElement : null;
            this.query = "";
            this.activeIndex = 0;
            this.figurePackCount = getFigureCount();
            this.$nextTick(function () {
                if (this.$refs.searchInput && typeof this.$refs.searchInput.focus === "function") {
                    this.$refs.searchInput.focus();
                }
                if (this.$refs.resultsList) {
                    this.$refs.resultsList.scrollTop = 0;
                }
            });
            this.ensureFreshData();
        },
        onClose: function () {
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
            var uid = String(this.userId || "anon");
            if (
                this._lastFetchedUser === uid &&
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
                    self._lastFetchedUser = uid;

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
                            var humanSize = formatHumanSize(norm.size);
                            var subParts = ["CSV #" + norm.id];
                            if (humanSize) {
                                subParts.push(humanSize);
                            }
                            if (dirLabel && dirLabel !== "uploads") {
                                subParts.push(dirLabel);
                            }
                            csvList.push({
                                id: "dataset:" + norm.id,
                                group: "datasets",
                                icon: "el-icon-document",
                                title: norm.basename,
                                subtitle: subParts.join(" · "),
                                keywords: "csv dataset file " + norm.id + " " + norm.basename + " " + norm.filename,
                                actionType: "dataset",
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
                        self.datasetItems = csvList;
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
                            var stMeta = STATUS_META[statusCode] || { label: "Status " + statusCode, tone: "info" };
                            var qName =
                                typeof row.queueName === "string" && row.queueName.trim()
                                    ? row.queueName.trim()
                                    : "Analysis Task";
                            var modelsInfo =
                                typeof row.modelsSuccess !== "undefined" && Number(row.modelsSuccess) > 0
                                    ? row.modelsSuccess + " models succeeded"
                                    : statusCode === 5
                                    ? "Click to explore results"
                                    : "Click to inspect on Dashboard";
                            mappedQueues.push({
                                id: "queue:" + qid,
                                group: "queues",
                                icon: statusCode === 5 ? "el-icon-finished" : "el-icon-tickets",
                                title: "Queue #" + qid + " — " + qName,
                                subtitle: modelsInfo,
                                keywords: "queue job task #" + qid + " " + qid + " " + qName + " " + stMeta.label,
                                badge: stMeta.label,
                                badgeTone: stMeta.tone,
                                actionType: "queue",
                                queueId: String(qid),
                                status: statusCode,
                            });
                        }
                        self.queueItems = mappedQueues;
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
        executeItem: function (item) {
            if (!item) {
                return;
            }
            var type = item.actionType;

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
                        this.$message.info("Select a CSV dataset in Workspace first to start predictive analysis.");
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
                        this.$message.info("Select a CSV dataset in Workspace first to open Data Discovery.");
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
                        this.$message.info("Select a completed analysis queue from the Dashboard first.");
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
                this.close();
                clearAllCachedPlots().then(function () {
                    if (msgApi) {
                        msgApi.success("Local plot cache cleared.");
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

.cp-item-actions {
    flex: 0 0 auto;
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

    .cp-item-actions {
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
