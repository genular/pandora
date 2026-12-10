import estore from "@/utils/storage/settings";
import axios from "axios";

import {
    fetchServerLoad as APIFetchServerLoad
} from "@/api/backend";

const getInitialViewportWidth = () => (typeof window !== "undefined" ? window.innerWidth : 1280);
const resolveDeviceType = (width) => {
    if (width < 768) {
        return "mobile";
    }
    if (width < 1024) {
        return "tablet";
    }
    return "desktop";
};

const initialWidth = getInitialViewportWidth();
const initialDevice = resolveDeviceType(initialWidth);

function clampTerminalWidth(val) {
    if (val === null || typeof val === "undefined" || val === "" || typeof val === "boolean") {
        return 440;
    }
    var num = Math.round(Number(val));
    if (!isFinite(num)) {
        return 440;
    }
    if (num < 340) {
        return 340;
    }
    if (num > 760) {
        return 760;
    }
    return num;
}

function normalizeDockPosition(val) {
    if (val === "bottom" || val === "right" || val === "float") {
        return val;
    }
    return "bottom";
}

function normalizeFloatRect(rect) {
    if (!rect || typeof rect !== "object") {
        return null;
    }
    var x = rect.x;
    var y = rect.y;
    var width = rect.width;
    var height = rect.height;
    if (
        typeof x === "number" && isFinite(x) &&
        typeof y === "number" && isFinite(y) &&
        typeof width === "number" && isFinite(width) &&
        typeof height === "number" && isFinite(height) &&
        width >= 320 &&
        height >= 260
    ) {
        return {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(width),
            height: Math.round(height),
        };
    }
    return null;
}

const main = {
    state: {
        device: initialDevice,
        viewportWidth: initialWidth,
        sidebar: {
            opened: initialDevice === "desktop" ? !+estore.get("main-sidebar-opened") : false,
            withoutAnimation: false,
        },
        is_online: typeof navigator !== "undefined" ? Boolean(navigator.onLine) : true,
        backendServerLoad: {},
        systemUpdate: estore.get("main-systemUpdate") || false,
        language: estore.get("main-language") || "en",
        is_configured: estore.get("main-is_configured") || false,

        registration_check_counter: estore.get("main-registration_check_counter") || 0,

        selectedFiles: estore.get("main-selectedFiles") || [],
        // Kept in memory only (avoid persisting thousands of column descriptors to localStorage)
        selectedFileDetails: { id: null, columns: Object.freeze([]), summary: Object.freeze([]) },

        packageVersion: packageInfo.version || "N/A",
        packageEnviroment: packageInfo.environment || "development",

        workspace: {
            currentDirectory: estore.get("main-workspace-currentDirectory") || "uploads",
        },

        terminal: {
            isTerminalOpen: estore.get("main-terminal-isTerminalOpen") || false,
            mainTab: estore.get("main-terminal-mainTab") || 'logs',
            activeTab: estore.get("main-terminal-activeTab") || null,
            llmActiveTab: estore.get("main-terminal-llmActiveTab") || 'output',
            terminalHeight: estore.get("main-terminal-terminalHeight") || 300,
            isMaximized: estore.get("main-terminal-isMaximized") || false,
            dockPosition: normalizeDockPosition(estore.get("main-terminal-dockPosition")),
            dockCustomized: estore.get("main-terminal-dockCustomized") === true,
            terminalWidth: clampTerminalWidth(estore.get("main-terminal-terminalWidth")),
            floatRect: normalizeFloatRect(estore.get("main-terminal-floatRect")),
            assistantStatusVersion: 0
        }
    },
    mutations: {

        SET_WORKSPACE_CURRENT_DIRECTORY: (state, currentDirectory) => {
            state.workspace.currentDirectory = currentDirectory;
            estore.set("main-workspace-currentDirectory", currentDirectory);
        },

        SET_DEVICE: (state, device) => {
            state.device = device;
        },
        SET_VIEWPORT_WIDTH: (state, width) => {
            state.viewportWidth = width;
            state.device = resolveDeviceType(width);
        },
        TOGGLE_SIDEBAR: (state) => {
            state.sidebar.withoutAnimation = false;
            if (state.device === "desktop") {
                if (state.sidebar.opened) {
                    estore.set("main-sidebar-opened", 1);
                } else {
                    estore.set("main-sidebar-opened", 0);
                }
            }
            state.sidebar.opened = !state.sidebar.opened;
        },
        CLOSE_SIDEBAR: (state, withoutAnimation) => {
            if (state.device === "desktop") {
                estore.set("main-sidebar-opened", 1);
            }
            state.sidebar.opened = false;
            state.sidebar.withoutAnimation = !!withoutAnimation;
        },
        OPEN_SIDEBAR: (state, withoutAnimation) => {
            state.sidebar.opened = true;
            state.sidebar.withoutAnimation = !!withoutAnimation;
        },
        SET_IS_ONLINE: (state, is_online) => {
            state.is_online = is_online;
        },
        SET_BACKEND_SERVER_LOAD: (state, backendServerLoad) => {
            state.backendServerLoad = backendServerLoad;
        },
        SET_BACKEND_SYSTEM_UPDATE: (state, systemUpdate) => {
            state.systemUpdate = systemUpdate;
        },
        SET_LANGUAGE: (state, language) => {
            state.language = language;
            estore.set("main-language", language);
        },
        SET_IS_CONFIGURED: (state, status) => {
            state.is_configured = status;
            estore.set("main-is_configured", status);
        },
        SET_REGISTRATION_CHECK_COUNTER: (state, registration_check_counter) => {
            state.registration_check_counter = registration_check_counter;
            estore.set("main-registration_check_counter", registration_check_counter);
        },
        SET_SELECTED_FILES: (state, selectedFiles) => {
            state.selectedFiles = selectedFiles;
            estore.set("main-selectedFiles", selectedFiles);
        },
        SET_SELECTED_FILE_DETAILS: (state, selectedFileDetails) => {
            var incoming = selectedFileDetails || { id: null, columns: [], summary: [] };
            var cols = Array.isArray(incoming.columns)
                ? Object.freeze(incoming.columns.map(function (c) { return c && typeof c === "object" ? Object.freeze(c) : c; }))
                : Object.freeze([]);
            var summary = Array.isArray(incoming.summary)
                ? Object.freeze(incoming.summary.slice())
                : (incoming.summary && typeof incoming.summary === "object" ? Object.freeze(incoming.summary) : Object.freeze([]));
            state.selectedFileDetails = {
                id: typeof incoming.id !== "undefined" ? incoming.id : null,
                columns: cols,
                summary: summary,
            };
        },
        SET_TERMINAL_OPEN: (state, isTerminalOpen) => {
            if (isTerminalOpen === true && !state.terminal.dockCustomized && state.terminal.mainTab !== "assistant") {
                state.terminal.dockPosition = "bottom";
                estore.set("main-terminal-dockPosition", "bottom");
            }
            state.terminal.isTerminalOpen = isTerminalOpen;
            estore.set("main-terminal-isTerminalOpen", isTerminalOpen);
        },
        SET_TERMINAL_MAIN_TAB: (state, mainTab) => {
            state.terminal.mainTab = mainTab;
            estore.set("main-terminal-mainTab", mainTab);
        },
        SET_TERMINAL_ACTIVE_TAB: (state, activeTab) => {
            state.terminal.activeTab = activeTab;
            estore.set("main-terminal-activeTab", activeTab);
        },
        SET_TERMINAL_LLM_ACTIVE_TAB: (state, llmActiveTab) => {
            state.terminal.llmActiveTab = llmActiveTab;
            estore.set("main-terminal-llmActiveTab", llmActiveTab);
        },
        SET_TERMINAL_HEIGHT: (state, terminalHeight) => {
            state.terminal.terminalHeight = terminalHeight;
            estore.set("main-terminal-terminalHeight", terminalHeight);
        },
        SET_TERMINAL_MAXIMIZED: (state, isMaximized) => {
            state.terminal.isMaximized = isMaximized;
            estore.set("main-terminal-isMaximized", isMaximized);
        },
        SET_TERMINAL_DOCK_POSITION: (state, payload) => {
            var isString = typeof payload === "string";
            var rawPosition = isString
                ? payload
                : (payload && typeof payload === "object" ? payload.position : undefined);
            var pos = normalizeDockPosition(rawPosition);
            state.terminal.dockPosition = pos;
            estore.set("main-terminal-dockPosition", pos);
            if (isString || (payload && typeof payload === "object" && payload.markCustomized !== false)) {
                state.terminal.dockCustomized = true;
                estore.set("main-terminal-dockCustomized", true);
            }
        },
        SET_TERMINAL_WIDTH: (state, terminalWidth) => {
            var width = clampTerminalWidth(terminalWidth);
            state.terminal.terminalWidth = width;
            estore.set("main-terminal-terminalWidth", width);
        },
        SET_TERMINAL_FLOAT_RECT: (state, rect) => {
            var normalized = normalizeFloatRect(rect);
            state.terminal.floatRect = normalized;
            if (normalized === null) {
                estore.remove("main-terminal-floatRect");
            } else {
                estore.set("main-terminal-floatRect", normalized);
            }
        },
        BUMP_ASSISTANT_STATUS_VERSION: (state) => {
            state.terminal.assistantStatusVersion += 1;
        },
    },
    actions: {
        setWorkspaceDirectory({ commit }, currentDirectory) {
            commit("SET_WORKSPACE_CURRENT_DIRECTORY", currentDirectory);
        },
        resetPandoraSelectedFiles({ commit, state }) {
            commit("SET_SELECTED_FILES", []);
            commit("SET_SELECTED_FILE_DETAILS", { id: null, columns: [], summary: [] });
        },
        toggleSideBar({ commit }) {
            commit("TOGGLE_SIDEBAR");
        },
        closeSideBar({ commit }, { withoutAnimation = false } = {}) {
            commit("CLOSE_SIDEBAR", withoutAnimation);
        },
        openSideBar({ commit }, { withoutAnimation = false } = {}) {
            commit("OPEN_SIDEBAR", withoutAnimation);
        },
        setViewportWidth({ commit, state }, width) {
            const prevDevice = state.device;
            const nextDevice = resolveDeviceType(width);
            commit("SET_VIEWPORT_WIDTH", width);
            if (prevDevice === "desktop" && nextDevice !== "desktop" && state.sidebar.opened) {
                commit("CLOSE_SIDEBAR", true);
            } else if (prevDevice !== "desktop" && nextDevice === "desktop") {
                const desktopOpened = !+estore.get("main-sidebar-opened");
                if (desktopOpened) {
                    commit("OPEN_SIDEBAR", true);
                } else {
                    commit("CLOSE_SIDEBAR", true);
                }
            }
        },
        setIsOnline({ commit }, is_online) {
            commit("SET_IS_ONLINE", is_online);
        },
        setLanguage({ commit }, language) {
            console.log("setting language: " + language);
            commit("SET_LANGUAGE", language);
        },
        setRegistrationCheckCounter({ commit }, registration_check_counter) {
            commit("SET_REGISTRATION_CHECK_COUNTER", registration_check_counter);
        },
        setIsConfigured({ commit }, status) {
            commit("SET_IS_CONFIGURED", status);
        },
        setSystemUpdate({ commit }, systemUpdate) {
            commit("SET_BACKEND_SYSTEM_UPDATE", systemUpdate);
        },
        setSelectedFiles({ commit }, selectedFiles) {
            commit("SET_SELECTED_FILES", selectedFiles);
        },
        setSelectedFileDetails({ commit }, selectedFileDetails) {
            commit("SET_SELECTED_FILE_DETAILS", selectedFileDetails);
        },
        setBackendServerLoad({ commit, state }) {
            return new Promise((resolve, reject) => {
                APIFetchServerLoad({ silentError: true })
                    .then(response => {
                        if (response && response.data && response.data.success === true) {
                            commit("SET_BACKEND_SERVER_LOAD", response.data.message);

                            if (response.data.message && "system_update" in response.data.message) {
                                commit("SET_BACKEND_SYSTEM_UPDATE", response.data.message.system_update);
                            }

                            resolve(true);
                        } else {
                            resolve(false);
                        }
                    })
                    .catch(error => {
                        reject(error);
                    });
            });
        },
        setTerminalOpen({ commit }, isTerminalOpen) {
            commit("SET_TERMINAL_OPEN", isTerminalOpen);
        },
        setTerminalMainTab({ commit }, mainTab) {
            commit("SET_TERMINAL_MAIN_TAB", mainTab);
        },
        setTerminalActiveTab({ commit }, activeTab) {
            commit("SET_TERMINAL_ACTIVE_TAB", activeTab);
        },
        setTerminalLlmActiveTab({ commit }, llmActiveTab) {
            commit("SET_TERMINAL_LLM_ACTIVE_TAB", llmActiveTab);
        },
        setTerminalHeight({ commit }, terminalHeight) {
            commit("SET_TERMINAL_HEIGHT", terminalHeight);
        },
        setTerminalMaximized({ commit }, isMaximized) {
            commit("SET_TERMINAL_MAXIMIZED", isMaximized);
        },
        setTerminalDockPosition({ commit }, payload) {
            commit("SET_TERMINAL_DOCK_POSITION", payload);
        },
        setTerminalWidth({ commit }, terminalWidth) {
            commit("SET_TERMINAL_WIDTH", terminalWidth);
        },
        setTerminalFloatRect({ commit }, rect) {
            commit("SET_TERMINAL_FLOAT_RECT", rect);
        },
        bumpAssistantStatusVersion({ commit }) {
            commit("BUMP_ASSISTANT_STATUS_VERSION");
        },
        openAssistantPanel({ state, commit }, options) {
            var opts = options && typeof options === "object" ? options : {};
            if (opts.toggle && state.terminal.isTerminalOpen && state.terminal.mainTab === "assistant") {
                commit("SET_TERMINAL_OPEN", false);
                return;
            }
            commit("SET_TERMINAL_MAIN_TAB", "assistant");
            if (!opts.isCompact && !state.terminal.dockCustomized) {
                commit("SET_TERMINAL_DOCK_POSITION", { position: "right", markCustomized: false });
            }
            commit("SET_TERMINAL_OPEN", true);
        }
    },
};

export default main;
