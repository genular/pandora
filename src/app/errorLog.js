import Vue from "vue";
import env_vars from "env_vars";
import { store } from "./store";
import { safeSerializeForLog } from "@/utils/helpers";

var MAX_CONSOLE_ENTRIES = 500;

function pushConsoleEntry(type, args) {
    if (!Array.isArray(console.everything)) {
        return;
    }
    var serialized = [];
    for (var i = 0; i < args.length; i++) {
        serialized.push(safeSerializeForLog(args[i], 3, 1500));
    }
    var currentURI = (window.location.pathname || "").substr(1) + (window.location.hash || "");
    console.everything.push({
        type: type,
        datetime: new Date().toISOString(),
        pathname: currentURI,
        value: serialized,
    });
    if (console.everything.length > MAX_CONSOLE_ENTRIES) {
        console.everything.splice(0, console.everything.length - MAX_CONSOLE_ENTRIES);
    }
}

Vue.config.errorHandler = function (err, vm, info) {
    // Extract plain immutable strings immediately so live Vue component instances can be GC'd
    var vmTag = "unknown";
    if (vm && vm.$vnode && vm.$vnode.tag) {
        vmTag = String(vm.$vnode.tag);
    } else if (vm && vm.$options && vm.$options.name) {
        vmTag = String(vm.$options.name);
    }
    var payload = Object.freeze({
        message: err && err.message ? String(err.message) : String(err || "Unknown error"),
        stack: err && err.stack ? String(err.stack) : "",
        vmTag: vmTag,
        info: info ? String(info) : "",
        url: window.location.href,
        timestamp: new Date().toISOString(),
    });

    // detail see https://forum.vuejs.org/t/dispatch-in-vue-config-errorhandler-has-some-problem/23500
    Vue.nextTick(function () {
        if (env_vars.name === "development") {
            console.error("[Vue errorHandler]", payload.message, payload.vmTag, payload.info);
        } else {
            if (typeof store.dispatch !== "undefined") {
                store.dispatch("addLog", payload);
            } else {
                console.error("store.dispatch is undefined", payload.message);
            }
        }
    });
};

// Save bounded ring buffer of sanitized console logs for the session
if (console.everything === undefined) {
    console.everything = [];

    console.defaultLog = console.log.bind(console);
    console.log = function () {
        pushConsoleEntry("log", arguments);
        console.defaultLog.apply(console, arguments);
    };

    console.defaultError = console.error.bind(console);
    console.error = function () {
        pushConsoleEntry("error", arguments);
        console.defaultError.apply(console, arguments);
    };

    console.defaultWarn = console.warn.bind(console);
    console.warn = function () {
        pushConsoleEntry("warn", arguments);
        console.defaultWarn.apply(console, arguments);
    };

    console.defaultDebug = console.debug.bind(console);
    console.debug = function () {
        pushConsoleEntry("debug", arguments);
        console.defaultDebug.apply(console, arguments);
    };
}
