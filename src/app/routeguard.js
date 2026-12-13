import router from "./router";
import { store } from "@/store";
import estore from "@/utils/storage/settings";
import { isAuthRouteAllowed, getSafeRedirect, buildLoginLocation } from "@/utils/viewState";
import { isTransientAuthVerifyError } from "@/utils/request";
import { tKey } from "@/utils/i18n";

var deferAuthHydrationForReadiness = false;

import { Message } from "element-ui";
import NProgress from "nprogress"; // progress bar

NProgress.configure({ showSpinner: false }); // NProgress Configuration

// Permission judge function
function hasInAppPermission(role, permissionRoles) {
    var roleNum = parseInt(role, 10) || 0;
    if (roleNum === 1) {
        return true;
    } // admin permission passed directly
    if (!permissionRoles || !Array.isArray(permissionRoles) || permissionRoles.length === 0) {
        return true;
    }
    return permissionRoles.indexOf(roleNum) >= 0;
}

function isAuthenticatePath(path) {
    return path === "/authenticate" || path === "/authenticate/";
}

function buildReplaceLocation(rawRedirect, fallbackPath) {
    var target = getSafeRedirect(rawRedirect) || fallbackPath || "/dashboard";
    try {
        var resolved = router.resolve(target);
        if (resolved && resolved.location && resolved.location.path) {
            var resolvedLoc = {
                path: resolved.location.path,
                query: resolved.location.query || {},
                replace: true,
            };
            if (resolved.location.hash) {
                resolvedLoc.hash = resolved.location.hash;
            }
            return resolvedLoc;
        }
    } catch (e) {
        // Fall back to manual path/query split below
    }
    var hash = "";
    var hashIdx = target.indexOf("#");
    if (hashIdx !== -1) {
        hash = target.slice(hashIdx);
        target = target.slice(0, hashIdx);
    }
    var query = {};
    var qIdx = target.indexOf("?");
    var path = target;
    if (qIdx !== -1) {
        path = target.slice(0, qIdx) || "/dashboard";
        var search = target.slice(qIdx + 1);
        if (search) {
            var pairs = search.split("&");
            for (var i = 0; i < pairs.length; i++) {
                var pair = pairs[i];
                if (!pair) {
                    continue;
                }
                var eqIdx = pair.indexOf("=");
                var rawKey = eqIdx !== -1 ? pair.slice(0, eqIdx) : pair;
                var rawVal = eqIdx !== -1 ? pair.slice(eqIdx + 1) : "";
                try {
                    var key = decodeURIComponent(rawKey);
                    var val = decodeURIComponent(rawVal);
                    if (key) {
                        if (Object.prototype.hasOwnProperty.call(query, key)) {
                            if (Array.isArray(query[key])) {
                                query[key].push(val);
                            } else {
                                query[key] = [query[key], val];
                            }
                        } else {
                            query[key] = val;
                        }
                    }
                } catch (err) {
                    // Skip malformed query parameter
                }
            }
        }
    }
    var loc = { path: path, query: query, replace: true };
    if (hash) {
        loc.hash = hash;
    }
    return loc;
}

router.beforeEach((to, from, next) => {
    NProgress.start();

    // Always allow static error pages without triggering auth/role redirect loops
    if (to.path === "/404" || to.path === "/401") {
        next();
        return;
    }

    const isConfigured = estore.get("main-is_configured");
    const userAuthToken = estore.get("user-auth_token");
    const hasAuthToken = typeof userAuthToken !== "undefined" && userAuthToken !== null && userAuthToken !== "";
    const onAuthPath = isAuthenticatePath(to.path);
    const pendingRedirect = to.query && typeof to.query.redirect === "string" ? to.query.redirect : "";

    // 1st check if Settings are configured if not always redirect to login page where they will be configured
    if (typeof isConfigured === "undefined" || isConfigured === false) {
        if (isAuthRouteAllowed(to)) {
            console.log("Allow authentication");
            next();
            return;
        }
    }

    // 2nd check if user is logged in
    if (hasAuthToken) {
        if (onAuthPath && deferAuthHydrationForReadiness) {
            deferAuthHydrationForReadiness = false;
            next();
            return;
        }
        if (!store.getters.user_role) {
            store
                .dispatch("getUserDetails")
                .then((response) => {
                    var resolvedRole = response && response !== false ? parseInt(response.account_type, 10) || 0 : 0;
                    if (response !== false && resolvedRole > 0) {
                        // Not used all routes are already defined in Router
                        store.dispatch("generateUserSpecificRoutes", resolvedRole).then(() => {
                            console.log("Adding user / application routes");
                            if (onAuthPath) {
                                next(buildReplaceLocation(pendingRedirect, "/dashboard"));
                                NProgress.done();
                            } else {
                                const requiredRoles = to.meta ? to.meta.roles : undefined;
                                if (hasInAppPermission(resolvedRole, requiredRoles) === true) {
                                    next(Object.assign({}, to, { replace: true }));
                                } else {
                                    next({
                                        path: "/401",
                                        replace: true,
                                        query: { noGoBack: true },
                                    });
                                    NProgress.done();
                                }
                            }
                        });
                    } else {
                        // Clear rejected token and workspace state so redirecting to /authenticate cannot loop
                        store.dispatch("clearClientSession", { preserveConfig: true });
                        next(Object.assign({}, buildLoginLocation(onAuthPath ? pendingRedirect : to.fullPath, "login"), { replace: true }));
                        NProgress.done();
                    }
                })
                .catch((error) => {
                    console.log("Auth error: store.getters.user_role 1:");
                    console.log(error);

                    var loginTarget = Object.assign({}, buildLoginLocation(onAuthPath ? pendingRedirect : to.fullPath, "login"), { replace: true });
                    // Preserve the stored token when the server is restarting, rate-limited, or momentarily unreachable
                    // so the authenticate startup gate waits for readiness and returns the user seamlessly.
                    if (isTransientAuthVerifyError(error)) {
                        if (onAuthPath) {
                            next();
                            return;
                        }
                        deferAuthHydrationForReadiness = true;
                        next(loginTarget);
                        NProgress.done();
                        return;
                    }
                    store
                        .dispatch("userLogout")
                        .then(() => {
                            Message.error(tKey("globals.errors.verification_failed"));
                            next(loginTarget);
                            NProgress.done();
                        })
                        .catch((logoutError) => {
                            console.log("Auth error: store.getters.user_role 2:");
                            console.log(logoutError);
                            next(loginTarget);
                            NProgress.done();
                        });
                });
        } else if (onAuthPath) {
            next(buildReplaceLocation(pendingRedirect, "/dashboard"));
            NProgress.done();
        } else {
            // Ensure sidebar routes are populated for the active numeric user_role after login or page reloads
            var existingRoutes = store.getters.permission_routers;
            var currentNumericRole = parseInt(store.getters.user_role, 10) || 0;
            var generatedRole = store.state && store.state.permission ? store.state.permission.generatedForRole : null;
            var ensureRoutes =
                Array.isArray(existingRoutes) && existingRoutes.length > 0 && generatedRole === currentNumericRole
                    ? Promise.resolve()
                    : store.dispatch("generateUserSpecificRoutes", currentNumericRole);

            ensureRoutes.then(() => {
                // 3rd check some app specific restrictions
                const requiredRoles = to.meta ? to.meta.roles : undefined;
                if (hasInAppPermission(store.getters.user_role, requiredRoles) === true) {
                    next();
                } else {
                    next({
                        path: "/401",
                        replace: true,
                        query: { noGoBack: true },
                    });
                }
            });
        }
    } else {
        /* has no token*/
        if (isAuthRouteAllowed(to)) {
            next();
        } else {
            next(Object.assign({}, buildLoginLocation(onAuthPath ? pendingRedirect : to.fullPath, "login"), { replace: true }));
            NProgress.done();
        }
    }
});

router.afterEach((to, from) => {
    NProgress.done();
});
