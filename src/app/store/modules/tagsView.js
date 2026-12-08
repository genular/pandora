import { readSessionState, writeSessionState } from "@/utils/viewState";

var MAX_VISITED_VIEWS = 12;
var TAGS_SESSION_KEY = "tagsView";
var DISALLOWED_TAG_PATHS = ["/authenticate", "/404", "/401"];
var ALLOWED_TAG_PATHS = [
    "/dashboard",
    "/workspace/index",
    "/settings/index",
    "/apps/supervised-learning/start-analysis",
    "/apps/supervised-learning/start-exploration",
    "/apps/unsupervised-learning/start-exploration",
];

function normalizePath(path) {
    if (typeof path !== "string") {
        return "";
    }
    var trimmed = path.trim();
    if (!trimmed || trimmed.charAt(0) !== "/" || trimmed.indexOf("//") === 0 || trimmed.indexOf("\\") !== -1) {
        return "";
    }
    if (/[\x00-\x1f\x7f\r\n]/.test(trimmed)) {
        return "";
    }
    return trimmed.replace(/\/+$/, "") || "/";
}

function isAllowedTagPath(path) {
    var normalized = normalizePath(path);
    if (!normalized || DISALLOWED_TAG_PATHS.indexOf(normalized) !== -1) {
        return false;
    }
    return ALLOWED_TAG_PATHS.indexOf(normalized) !== -1;
}

function cloneQuery(rawQuery) {
    var out = {};
    if (!rawQuery || typeof rawQuery !== "object" || Array.isArray(rawQuery)) {
        return out;
    }
    var keys = Object.keys(rawQuery);
    for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var v = rawQuery[k];
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
            out[k] = String(v);
        } else if (Array.isArray(v)) {
            out[k] = v
                .filter(function (item) {
                    return typeof item === "string" || typeof item === "number" || typeof item === "boolean";
                })
                .map(function (item) {
                    return String(item);
                });
        }
    }
    return out;
}

function sanitizeFullPath(rawFullPath, normalizedPath) {
    if (typeof rawFullPath !== "string") {
        return normalizedPath;
    }
    var trimmed = rawFullPath.trim();
    if (!trimmed || trimmed.charAt(0) !== "/" || trimmed.indexOf("//") === 0 || trimmed.indexOf("\\") !== -1) {
        return normalizedPath;
    }
    if (/[\x00-\x1f\x7f\r\n]/.test(trimmed)) {
        return normalizedPath;
    }
    var basePart = trimmed.split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
    if (basePart !== normalizedPath) {
        return normalizedPath;
    }
    return trimmed;
}

function hydrateVisitedViews() {
    var saved = readSessionState(TAGS_SESSION_KEY, []);
    if (!Array.isArray(saved) || saved.length === 0) {
        return [];
    }
    var out = [];
    var seen = Object.create(null);
    for (var i = 0; i < saved.length; i++) {
        var item = saved[i];
        if (!item || typeof item !== "object") {
            continue;
        }
        var normPath = normalizePath(item.path);
        if (!isAllowedTagPath(normPath) || seen[normPath]) {
            continue;
        }
        seen[normPath] = true;
        out.push({
            name: typeof item.name === "string" ? item.name : "",
            path: normPath,
            fullPath: sanitizeFullPath(item.fullPath, normPath),
            query: cloneQuery(item.query),
            title: typeof item.title === "string" && item.title.trim() ? item.title : "no-name",
        });
        if (out.length >= MAX_VISITED_VIEWS) {
            break;
        }
    }
    return out;
}

function persistVisitedViews(views) {
    writeSessionState(TAGS_SESSION_KEY, views);
}

const tagsView = {
    state: {
        visitedViews: hydrateVisitedViews(),
        cachedViews: []
    },
    mutations: {
        ADD_VISITED_VIEWS: (state, view) => {
            if (!view || !view.path) return;
            var normPath = normalizePath(view.path);
            if (!isAllowedTagPath(normPath)) return;
            var meta = view.meta || {};
            var title = meta.tabTitle || meta.title || "no-name";
            var fullPath = sanitizeFullPath(view.fullPath || normPath, normPath);
            var queryCopy = cloneQuery(view.query);
            var existing = null;
            for (var i = 0; i < state.visitedViews.length; i++) {
                if (state.visitedViews[i].path === normPath) {
                    existing = state.visitedViews[i];
                    break;
                }
            }
            if (existing) {
                existing.fullPath = fullPath;
                existing.query = queryCopy;
                existing.title = title;
                if (typeof view.name === "string" && view.name) {
                    existing.name = view.name;
                }
            } else {
                state.visitedViews.push({
                    name: typeof view.name === "string" ? view.name : "",
                    path: normPath,
                    fullPath: fullPath,
                    query: queryCopy,
                    title: title
                });
                if (state.visitedViews.length > MAX_VISITED_VIEWS) {
                    state.visitedViews = state.visitedViews.slice(state.visitedViews.length - MAX_VISITED_VIEWS);
                }
            }
            if (!meta.noCache && view.name && state.cachedViews.indexOf(view.name) === -1) {
                state.cachedViews.push(view.name);
            }
            persistVisitedViews(state.visitedViews);
        },
        DEL_VISITED_VIEWS: (state, view) => {
            if (!view || !view.path) return;
            for (var i = 0; i < state.visitedViews.length; i++) {
                if (state.visitedViews[i].path === view.path) {
                    state.visitedViews.splice(i, 1);
                    break;
                }
            }
            if (view.name) {
                var cacheIndex = state.cachedViews.indexOf(view.name);
                if (cacheIndex !== -1) {
                    state.cachedViews.splice(cacheIndex, 1);
                }
            }
            persistVisitedViews(state.visitedViews);
        },
        DEL_OTHERS_VIEWS: (state, view) => {
            if (!view || !view.path) {
                state.visitedViews = [];
                state.cachedViews = [];
                persistVisitedViews(state.visitedViews);
                return;
            }
            var foundVisited = false;
            for (var i = 0; i < state.visitedViews.length; i++) {
                if (state.visitedViews[i].path === view.path) {
                    state.visitedViews = state.visitedViews.slice(i, i + 1);
                    foundVisited = true;
                    break;
                }
            }
            if (!foundVisited) {
                state.visitedViews = [];
            }
            var cacheIndex = view.name ? state.cachedViews.indexOf(view.name) : -1;
            if (cacheIndex !== -1) {
                state.cachedViews = state.cachedViews.slice(cacheIndex, cacheIndex + 1);
            } else {
                state.cachedViews = [];
            }
            persistVisitedViews(state.visitedViews);
        },
        DEL_ALL_VIEWS: state => {
            state.visitedViews = [];
            state.cachedViews = [];
            persistVisitedViews(state.visitedViews);
        }
    },
    actions: {
        addVisitedViews({ commit }, view) {
            commit("ADD_VISITED_VIEWS", view);
        },
        delVisitedViews({ commit, state }, view) {
            return new Promise(resolve => {
                commit("DEL_VISITED_VIEWS", view);
                resolve(state.visitedViews.slice());
            });
        },
        delOthersViews({ commit, state }, view) {
            return new Promise(resolve => {
                commit("DEL_OTHERS_VIEWS", view);
                resolve(state.visitedViews.slice());
            });
        },
        delAllViews({ commit, state }) {
            return new Promise(resolve => {
                commit("DEL_ALL_VIEWS");
                resolve(state.visitedViews.slice());
            });
        }
    }
};

export default tagsView;
