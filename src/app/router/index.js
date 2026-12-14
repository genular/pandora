import Vue from "vue";
import Router from "vue-router";
import { attemptChunkReload, loadAsyncChunk } from "@/utils/chunkRecovery";

Vue.use(Router);

const originalPush = Router.prototype.push;
Router.prototype.push = function push(location, onResolve, onReject) {
    if (onResolve || onReject) {
        return originalPush.call(this, location, onResolve, onReject);
    }
    const result = originalPush.call(this, location);
    if (result && typeof result.catch === "function") {
        return result.catch(function (err) {
            if (err && (err.name === "NavigationDuplicated" || (err.message && err.message.indexOf("Redirected when going from") !== -1))) {
                return err;
            }
            return Promise.reject(err);
        });
    }
    return result;
};

const originalReplace = Router.prototype.replace;
Router.prototype.replace = function replace(location, onResolve, onReject) {
    if (onResolve || onReject) {
        return originalReplace.call(this, location, onResolve, onReject);
    }
    const result = originalReplace.call(this, location);
    if (result && typeof result.catch === "function") {
        return result.catch(function (err) {
            if (
                err &&
                (err.name === "NavigationDuplicated" ||
                    (err.message && err.message.indexOf("Redirected when going from") !== -1) ||
                    (err.message && err.message.indexOf("redundant navigation") !== -1))
            ) {
                return err;
            }
            return Promise.reject(err);
        });
    }
    return result;
};

/* Layout */
import Layout from "../views/layout/Layout";

/** note: submenu only apppear when children.length>=1
 *   detail see  https://panjiachen.github.io/vue-element-admin-site/#/router-and-nav?id=sidebar
 **/

/**
* hidden: true                   if `hidden:true` will not show in the sidebar(default is false)
* redirect: noredirect           if `redirect:noredirect` will no redirct in the breadcrumb
* name:'router-name'             the name is used by <keep-alive> (must set!!!)
* meta : {
    roles: ['admin','editor']     will control the page roles (you can set multiple roles)
    title: 'title'               the name show in submenu and breadcrumb (recommend set)
    icon: 'svg-name'             the icon show in the sidebar,
    noCache: true                if fasle ,the page will no be cached(default is false)
  }
**/

export const constantRouterMap = [
    {
        path: "/404",
        component: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "view-404" */ "@/views/errorPage/404.vue");
            });
        },
        hidden: true,
    },
    {
        path: "/401",
        component: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "view-401" */ "@/views/errorPage/401.vue");
            });
        },
        hidden: true,
    },
    {
        path: "/authenticate",
        name: "authenticate",
        component: function () {
            return loadAsyncChunk(function () {
                return import(/* webpackChunkName: "view-authenticate" */ "@/views/authenticate/index.vue");
            });
        },
        hidden: true,
        props: (route) => ({
            action: route.query.action || "login", // login  or register
            usertype: route.query.usertype, // private or organization
            step: parseInt(route.query.step) || 0, // current step number
        }),
    },
    {
        path: "/",
        component: Layout,
        redirect: "/dashboard",
        children: [
            {
                path: "dashboard",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-dashboard" */ "@/views/dashboard/index.vue");
                    });
                },
                name: "dashboard",
                meta: {
                    title: "dashboard",
                    icon: "fa fa-icon fa-tachometer",
                    noCache: true,
                },
            },
        ],
    },
    {
        path: "/settings",
        component: Layout,
        redirect: (to) => ({ path: "/settings/index", query: to.query }),
        hidden: true,
        children: [
            {
                path: "index",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-settings" */ "@/views/settings/index.vue");
                    });
                },
                name: "settings",
                props: (route) => ({ startIndex: parseInt(route.query.startIndex, 10) || 0 }),
                meta: {
                    title: "settings",
                    icon: "fa fa-icon fa-plus",
                    noCache: true,
                },
            },
        ],
    },
    {
        path: "/workspace",
        component: Layout,
        redirect: "/workspace/index",
        children: [
            {
                path: "index",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-workspace" */ "@/views/workspace/index.vue");
                    });
                },
                name: "workspace",
                meta: {
                    title: "workspace",
                    icon: "fa fa-icon fa-sitemap",
                    noCache: true,
                },
            },
        ],
    },

    {
        path: "/apps/supervised-learning",
        component: Layout,
        redirect: "noredirect",
        name: "supervised_learning",
        meta: {
            title: "supervised_learning",
            icon: "fa fa-icon fa-plus",
        },
        children: [
            {
                path: "start-analysis",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-analysis" */ "@/views/apps/supervised_learning/analysis/index.vue");
                    });
                },
                name: "analysis",
                meta: {
                    title: "supervised_learning_analysis",
                    tabTitle: "newAnalysis",
                    icon: "fa fa-icon fa-play",
                    restrictions: { file: true, extension: ["csv"] },
                },
            },
            {
                path: "start-exploration",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-exploration" */ "@/views/apps/supervised_learning/exploration/index.vue");
                    });
                },
                name: "exploration",
                meta: {
                    title: "supervised_learning_analysis_exploratory",
                    icon: "fa fa-icon fa-area-chart",
                    restrictions: { action: true, actionType: "pandoraExplorationSelectedQueueID", checkType: "string" },
                },
            },
        ],
    },
    {
        path: "/apps/unsupervised-learning",
        component: Layout,
        redirect: "noredirect",
        name: "unsupervised_learning",
        meta: {
            title: "unsupervised_learning",
            icon: "fa fa-icon fa-plus",
            alwaysShow: true,
        },
        children: [
            {
                path: "start-exploration",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-discovery" */ "@/views/apps/unsupervised_learning/editing/index.vue");
                    });
                },
                name: "unsupervised_learning_exploration",
                meta: {
                    title: "unsupervised_learning_exploration",
                    tabTitle: "dataDiscovery",
                    icon: "fa fa-icon fa-play",
                    restrictions: { file: true, extension: ["csv"] },
                },
                hidden: false,
            },
        ],
    },
    {
        path: "/api",
        component: Layout,
        redirect: "/api/index",
        children: [
            {
                path: "index",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-api" */ "@/views/apiDocs/index.vue");
                    });
                },
                name: "api_docs",
                meta: {
                    title: "api_docs",
                    icon: "fa fa-icon fa-key",
                    noCache: true,
                },
            },
        ],
    },
    {
        path: "/admin",
        component: Layout,
        redirect: "/admin/index",
        meta: {
            title: "administration",
            icon: "fa fa-icon fa-shield",
            roles: [1],
        },
        children: [
            {
                path: "index",
                component: function () {
                    return loadAsyncChunk(function () {
                        return import(/* webpackChunkName: "view-admin" */ "@/views/admin/index.vue");
                    });
                },
                name: "administration",
                meta: {
                    title: "administration",
                    icon: "fa fa-icon fa-shield",
                    noCache: true,
                    roles: [1],
                },
            },
        ],
    },
    // {
    //     path: "/apps/modules",
    //     component: Layout,
    //     redirect: "noredirect",
    //     name: "additional_modules",
    //     meta: {
    //         title: "additional_modules",
    //         icon: "fa fa-icon fa-plus",
    //     },
    //     children: [
    //         {
    //             path: "RNA-seq",
    //             // component: _import("apps/modules/rna_sec/index"),
    //             name: "additional_modules_rnaseq",
    //             meta: {
    //                 title: "additional_modules_rnaseq",
    //                 icon: "fa fa-icon fa-play",
    //                 restrictions: { file: true, extension: ["gz"] },
    //             },
    //             hidden: false,
    //         },
    //     ],
    // },
    { path: "*", redirect: "/404", hidden: true },
];

var router = new Router({
    scrollBehavior: () => ({ y: 0 }),
    routes: constantRouterMap,
});

router.onError(function (err) {
    attemptChunkReload(err);
});

export default router;

export const asyncRouterMap = [];
