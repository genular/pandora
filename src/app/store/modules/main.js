import estore from "@/utils/storage/settings";
import { sanitizeWorkspaceDir } from "@/utils/viewState";
import {
    getActivePersistenceUser,
    saveUserWorkspacePatch,
} from "@/utils/workspacePersistence";

import {
    fetchServerLoad as APIFetchServerLoad,
} from "@/api/backend";

function getInitialViewportWidth() {
    return typeof window !== "undefined" ? window.innerWidth : 1280;
}

function resolveDeviceType(width) {
    if (width < 768) {
        return "mobile";
    }
    if (width < 1024) {
        return "tablet";
    }
    return "desktop";
}

var initialWidth = getInitialViewportWidth();
var initialDevice = resolveDeviceType(initialWidth);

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

function createDefaultTerminalState(assistantStatusVersion) {
    return {
        isTerminalOpen: false,
        mainTab: "logs",
        activeTab: null,
        llmActiveTab: "output",
        terminalHeight: 300,
        isMaximized: false,
        dockPosition: "bottom",
        dockCustomized: false,
        terminalWidth: 440,
        floatRect: null,
        assistantStatusVersion: typeof assistantStatusVersion === "number" ? assistantStatusVersion : 0,
    };
}

function persistMainPatch(patch) {
    var uid = getActivePersistenceUser();
    if (uid > 0) {
        saveUserWorkspacePatch(uid, "main", patch);
    }
}

var main = {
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

        selectedFiles: [],
        // Kept in memory only (avoid persisting thousands of column descriptors to localStorage)
        selectedFileDetails: { id: null, columns: Object.freeze([]), summary: Object.freeze([]) },

        packageVersion: packageInfo.version || "N/A",
        packageEnviroment: packageInfo.environment || "development",

        workspace: {
            currentDirectory: "uploads",
        },

        terminal: createDefaultTerminalState(0),
    },
    mutations: {
        HYDRATE_MAIN_WORKSPACE: function (state, savedMain) {
            var src = savedMain && typeof savedMain === "object" ? savedMain : null;
            state.selectedFiles = src && Array.isArray(src.selectedFiles) ? src.selectedFiles.slice() : [];
            state.selectedFileDetails = { id: null, columns: Object.freeze([]), summary: Object.freeze([]) };
            state.workspace.currentDirectory = src
                ? sanitizeWorkspaceDir(src.workspaceDirectory, "uploads")
                : "uploads";

            if (src && typeof src.language === "string" && src.language.trim() !== "") {
                var nextLang = src.language.trim();
                state.language = nextLang;
                estore.set("main-language", nextLang);
            }
            if (src && state.device === "desktop" && typeof src.sidebarOpened === "boolean") {
                state.sidebar.opened = src.sidebarOpened;
                estore.set("main-sidebar-opened", src.sidebarOpened ? 0 : 1);
            }

            var nextTerminal = createDefaultTerminalState(state.terminal.assistantStatusVersion);
            var savedTerm = src && src.terminal && typeof src.terminal === "object" ? src.terminal : null;
            if (savedTerm) {
                if (typeof savedTerm.isTerminalOpen === "boolean") {
                    nextTerminal.isTerminalOpen = savedTerm.isTerminalOpen;
                }
                if (typeof savedTerm.mainTab === "string" && savedTerm.mainTab !== "") {
                    nextTerminal.mainTab = savedTerm.mainTab;
                }
                if (savedTerm.activeTab === null || typeof savedTerm.activeTab === "string") {
                    nextTerminal.activeTab = savedTerm.activeTab;
                }
                if (typeof savedTerm.llmActiveTab === "string" && savedTerm.llmActiveTab !== "") {
                    nextTerminal.llmActiveTab = savedTerm.llmActiveTab;
                }
                if (typeof savedTerm.terminalHeight === "number" && isFinite(savedTerm.terminalHeight) && savedTerm.terminalHeight > 0) {
                    nextTerminal.terminalHeight = Math.round(savedTerm.terminalHeight);
                }
                if (typeof savedTerm.isMaximized === "boolean") {
                    nextTerminal.isMaximized = savedTerm.isMaximized;
                }
                if (typeof savedTerm.dockPosition === "string") {
                    nextTerminal.dockPosition = normalizeDockPosition(savedTerm.dockPosition);
                }
                if (typeof savedTerm.dockCustomized === "boolean") {
                    nextTerminal.dockCustomized = savedTerm.dockCustomized;
                }
                if (typeof savedTerm.terminalWidth !== "undefined") {
                    nextTerminal.terminalWidth = clampTerminalWidth(savedTerm.terminalWidth);
                }
                if (typeof savedTerm.floatRect !== "undefined") {
                    nextTerminal.floatRect = normalizeFloatRect(savedTerm.floatRect);
                }
            }
            state.terminal = nextTerminal;
        },

        SET_WORKSPACE_CURRENT_DIRECTORY: function (state, currentDirectory) {
            state.workspace.currentDirectory = currentDirectory;
            persistMainPatch({ workspaceDirectory: currentDirectory });
        },

        SET_DEVICE: function (state, device) {
            state.device = device;
        },
        SET_VIEWPORT_WIDTH: function (state, width) {
            state.viewportWidth = width;
            state.device = resolveDeviceType(width);
        },
        TOGGLE_SIDEBAR: function (state) {
            state.sidebar.withoutAnimation = false;
            var nextOpened = !state.sidebar.opened;
            if (state.device === "desktop") {
                estore.set("main-sidebar-opened", nextOpened ? 0 : 1);
                persistMainPatch({ sidebarOpened: nextOpened });
            }
            state.sidebar.opened = nextOpened;
        },
        CLOSE_SIDEBAR: function (state, withoutAnimation) {
            if (state.device === "desktop") {
                estore.set("main-sidebar-opened", 1);
                persistMainPatch({ sidebarOpened: false });
            }
            state.sidebar.opened = false;
            state.sidebar.withoutAnimation = !!withoutAnimation;
        },
        OPEN_SIDEBAR: function (state, withoutAnimation) {
            if (state.device === "desktop") {
                estore.set("main-sidebar-opened", 0);
                persistMainPatch({ sidebarOpened: true });
            }
            state.sidebar.opened = true;
            state.sidebar.withoutAnimation = !!withoutAnimation;
        },
        SET_IS_ONLINE: function (state, is_online) {
            state.is_online = is_online;
        },
        SET_BACKEND_SERVER_LOAD: function (state, backendServerLoad) {
            state.backendServerLoad = backendServerLoad;
        },
        SET_BACKEND_SYSTEM_UPDATE: function (state, systemUpdate) {
            state.systemUpdate = systemUpdate;
        },
        SET_LANGUAGE: function (state, language) {
            state.language = language;
            estore.set("main-language", language);
            persistMainPatch({ language: language });
        },
        SET_IS_CONFIGURED: function (state, status) {
            state.is_configured = status;
            estore.set("main-is_configured", status);
        },
        SET_REGISTRATION_CHECK_COUNTER: function (state, registration_check_counter) {
            state.registration_check_counter = registration_check_counter;
            estore.set("main-registration_check_counter", registration_check_counter);
        },
        SET_SELECTED_FILES: function (state, selectedFiles) {
            state.selectedFiles = selectedFiles;
            persistMainPatch({ selectedFiles: selectedFiles });
        },
        SET_SELECTED_FILE_DETAILS: function (state, selectedFileDetails) {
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
        SET_TERMINAL_OPEN: function (state, isTerminalOpen) {
            var termPatch = { isTerminalOpen: isTerminalOpen };
            if (isTerminalOpen === true && !state.terminal.dockCustomized && state.terminal.mainTab !== "assistant") {
                state.terminal.dockPosition = "bottom";
                termPatch.dockPosition = "bottom";
            }
            state.terminal.isTerminalOpen = isTerminalOpen;
            persistMainPatch({ terminal: termPatch });
        },
        SET_TERMINAL_MAIN_TAB: function (state, mainTab) {
            state.terminal.mainTab = mainTab;
            persistMainPatch({ terminal: { mainTab: mainTab } });
        },
        SET_TERMINAL_ACTIVE_TAB: function (state, activeTab) {
            state.terminal.activeTab = activeTab;
            persistMainPatch({ terminal: { activeTab: activeTab } });
        },
        SET_TERMINAL_LLM_ACTIVE_TAB: function (state, llmActiveTab) {
            state.terminal.llmActiveTab = llmActiveTab;
            persistMainPatch({ terminal: { llmActiveTab: llmActiveTab } });
        },
        SET_TERMINAL_HEIGHT: function (state, terminalHeight) {
            state.terminal.terminalHeight = terminalHeight;
            persistMainPatch({ terminal: { terminalHeight: terminalHeight } });
        },
        SET_TERMINAL_MAXIMIZED: function (state, isMaximized) {
            state.terminal.isMaximized = isMaximized;
            persistMainPatch({ terminal: { isMaximized: isMaximized } });
        },
        SET_TERMINAL_DOCK_POSITION: function (state, payload) {
            var isString = typeof payload === "string";
            var rawPosition = isString
                ? payload
                : (payload && typeof payload === "object" ? payload.position : undefined);
            var pos = normalizeDockPosition(rawPosition);
            state.terminal.dockPosition = pos;
            var termPatch = { dockPosition: pos };
            if (isString || (payload && typeof payload === "object" && payload.markCustomized !== false)) {
                state.terminal.dockCustomized = true;
                termPatch.dockCustomized = true;
            }
            persistMainPatch({ terminal: termPatch });
        },
        SET_TERMINAL_WIDTH: function (state, terminalWidth) {
            var width = clampTerminalWidth(terminalWidth);
            state.terminal.terminalWidth = width;
            persistMainPatch({ terminal: { terminalWidth: width } });
        },
        SET_TERMINAL_FLOAT_RECT: function (state, rect) {
            var normalized = normalizeFloatRect(rect);
            state.terminal.floatRect = normalized;
            persistMainPatch({ terminal: { floatRect: normalized } });
        },
        BUMP_ASSISTANT_STATUS_VERSION: function (state) {
            state.terminal.assistantStatusVersion += 1;
        },
    },
    actions: {
        setWorkspaceDirectory: function (context, currentDirectory) {
            context.commit("SET_WORKSPACE_CURRENT_DIRECTORY", currentDirectory);
        },
        resetPandoraSelectedFiles: function (context) {
            context.commit("SET_SELECTED_FILES", []);
            context.commit("SET_SELECTED_FILE_DETAILS", { id: null, columns: [], summary: [] });
        },
        toggleSideBar: function (context) {
            context.commit("TOGGLE_SIDEBAR");
        },
        closeSideBar: function (context, options) {
            var withoutAnimation = Boolean(options && options.withoutAnimation);
            context.commit("CLOSE_SIDEBAR", withoutAnimation);
        },
        openSideBar: function (context, options) {
            var withoutAnimation = Boolean(options && options.withoutAnimation);
            context.commit("OPEN_SIDEBAR", withoutAnimation);
        },
        setViewportWidth: function (context, width) {
            var state = context.state;
            var commit = context.commit;
            var prevDevice = state.device;
            var nextDevice = resolveDeviceType(width);
            commit("SET_VIEWPORT_WIDTH", width);
            if (prevDevice === "desktop" && nextDevice !== "desktop" && state.sidebar.opened) {
                commit("CLOSE_SIDEBAR", true);
            } else if (prevDevice !== "desktop" && nextDevice === "desktop") {
                var desktopOpened = !+estore.get("main-sidebar-opened");
                if (desktopOpened) {
                    commit("OPEN_SIDEBAR", true);
                } else {
                    commit("CLOSE_SIDEBAR", true);
                }
            }
        },
        setIsOnline: function (context, is_online) {
            context.commit("SET_IS_ONLINE", is_online);
        },
        setLanguage: function (context, language) {
            console.log("setting language: " + language);
            context.commit("SET_LANGUAGE", language);
        },
        setRegistrationCheckCounter: function (context, registration_check_counter) {
            context.commit("SET_REGISTRATION_CHECK_COUNTER", registration_check_counter);
        },
        setIsConfigured: function (context, status) {
            context.commit("SET_IS_CONFIGURED", status);
        },
        setSystemUpdate: function (context, systemUpdate) {
            context.commit("SET_BACKEND_SYSTEM_UPDATE", systemUpdate);
        },
        setSelectedFiles: function (context, selectedFiles) {
            context.commit("SET_SELECTED_FILES", selectedFiles);
        },
        setSelectedFileDetails: function (context, selectedFileDetails) {
            context.commit("SET_SELECTED_FILE_DETAILS", selectedFileDetails);
        },
        setBackendServerLoad: function (context) {
            var commit = context.commit;
            return new Promise(function (resolve, reject) {
                APIFetchServerLoad({ silentError: true })
                    .then(function (response) {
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
                    .catch(function (error) {
                        reject(error);
                    });
            });
        },
        setTerminalOpen: function (context, isTerminalOpen) {
            context.commit("SET_TERMINAL_OPEN", isTerminalOpen);
        },
        setTerminalMainTab: function (context, mainTab) {
            context.commit("SET_TERMINAL_MAIN_TAB", mainTab);
        },
        setTerminalActiveTab: function (context, activeTab) {
            context.commit("SET_TERMINAL_ACTIVE_TAB", activeTab);
        },
        setTerminalLlmActiveTab: function (context, llmActiveTab) {
            context.commit("SET_TERMINAL_LLM_ACTIVE_TAB", llmActiveTab);
        },
        setTerminalHeight: function (context, terminalHeight) {
            context.commit("SET_TERMINAL_HEIGHT", terminalHeight);
        },
        setTerminalMaximized: function (context, isMaximized) {
            context.commit("SET_TERMINAL_MAXIMIZED", isMaximized);
        },
        setTerminalDockPosition: function (context, payload) {
            context.commit("SET_TERMINAL_DOCK_POSITION", payload);
        },
        setTerminalWidth: function (context, terminalWidth) {
            context.commit("SET_TERMINAL_WIDTH", terminalWidth);
        },
        setTerminalFloatRect: function (context, rect) {
            context.commit("SET_TERMINAL_FLOAT_RECT", rect);
        },
        bumpAssistantStatusVersion: function (context) {
            context.commit("BUMP_ASSISTANT_STATUS_VERSION");
        },
        openAssistantPanel: function (context, options) {
            var state = context.state;
            var commit = context.commit;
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
        },
    },
};

export default main;
