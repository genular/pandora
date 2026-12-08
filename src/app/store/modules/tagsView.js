const tagsView = {
    state: {
        visitedViews: [],
        cachedViews: []
    },
    mutations: {
        ADD_VISITED_VIEWS: (state, view) => {
            if (!view || !view.path) return;
            if (state.visitedViews.some(v => v.path === view.path)) return;
            var meta = view.meta || {};
            state.visitedViews.push({
                name: view.name,
                path: view.path,
                title: meta.tabTitle || meta.title || "no-name"
            });
            if (!meta.noCache && view.name && state.cachedViews.indexOf(view.name) === -1) {
                state.cachedViews.push(view.name);
            }
        },
        DEL_VISITED_VIEWS: (state, view) => {
            for (const [i, v] of state.visitedViews.entries()) {
                if (v.path === view.path) {
                    state.visitedViews.splice(i, 1);
                    break;
                }
            }
            const cacheIndex = state.cachedViews.indexOf(view.name);
            if (cacheIndex !== -1) {
                state.cachedViews.splice(cacheIndex, 1);
            }
        },
        DEL_OTHERS_VIEWS: (state, view) => {
            let foundVisited = false;
            for (const [i, v] of state.visitedViews.entries()) {
                if (v.path === view.path) {
                    state.visitedViews = state.visitedViews.slice(i, i + 1);
                    foundVisited = true;
                    break;
                }
            }
            if (!foundVisited) {
                state.visitedViews = [];
            }
            const cacheIndex = state.cachedViews.indexOf(view.name);
            if (cacheIndex !== -1) {
                state.cachedViews = state.cachedViews.slice(cacheIndex, cacheIndex + 1);
            } else {
                state.cachedViews = [];
            }
        },
        DEL_ALL_VIEWS: state => {
            state.visitedViews = [];
            state.cachedViews = [];
        }
    },
    actions: {
        addVisitedViews({ commit }, view) {
            commit("ADD_VISITED_VIEWS", view);
        },
        delVisitedViews({ commit, state }, view) {
            return new Promise(resolve => {
                commit("DEL_VISITED_VIEWS", view);
                resolve([...state.visitedViews]);
            });
        },
        delOthersViews({ commit, state }, view) {
            return new Promise(resolve => {
                commit("DEL_OTHERS_VIEWS", view);
                resolve([...state.visitedViews]);
            });
        },
        delAllViews({ commit, state }) {
            return new Promise(resolve => {
                commit("DEL_ALL_VIEWS");
                resolve([...state.visitedViews]);
            });
        }
    }
};

export default tagsView;
