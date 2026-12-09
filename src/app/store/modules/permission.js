import { asyncRouterMap, constantRouterMap } from "@/router";

/**
 * @param roles
 * @param route
 */
function hasPermission(account_role, route) {
    var roleNum = parseInt(account_role, 10) || 0;
    if (roleNum === 1) {
        return true;
    }
    if (route && route.meta && Array.isArray(route.meta.roles) && route.meta.roles.length > 0) {
        return route.meta.roles.indexOf(roleNum) !== -1;
    } else {
        return true;
    }
}

/**
 * @param routeList
 * @param account_role
 */
function filterAsyncRouter(routeList, account_role) {
    var list = Array.isArray(routeList) ? routeList : [];
    const accessedRouters = list
        .filter(route => hasPermission(account_role, route))
        .map(route => {
            var copy = Object.assign({}, route);
            if (Array.isArray(copy.children) && copy.children.length) {
                copy.children = filterAsyncRouter(copy.children, account_role);
            }
            return copy;
        });
    return accessedRouters;
}

const permission = {
    state: {
        routers: [],
        addRouters: [],
        generatedForRole: null
    },
    mutations: {
        SET_ROUTERS: (state, payload) => {
            var roleNum = payload && typeof payload.role !== "undefined" ? parseInt(payload.role, 10) || 0 : 0;
            var extra = payload && Array.isArray(payload.extra) ? payload.extra : Array.isArray(payload) ? payload : [];
            var filteredBase = filterAsyncRouter(constantRouterMap, roleNum);
            state.addRouters = extra;
            state.routers = filteredBase.concat(extra);
            state.generatedForRole = roleNum;
        }
    },
    actions: {
        generateUserSpecificRoutes({ commit }, account_role) {
            return new Promise(resolve => {
                var roleNum = parseInt(account_role, 10) || 0;
                let accessedRouters;
                // Check if Global Administrator
                if (roleNum === 1) {
                    accessedRouters = Array.isArray(asyncRouterMap) ? asyncRouterMap : [];
                } else {
                    accessedRouters = filterAsyncRouter(asyncRouterMap, roleNum);
                }
                commit("SET_ROUTERS", { role: roleNum, extra: accessedRouters });
                resolve();
            });
        }
    }
};

export default permission;
