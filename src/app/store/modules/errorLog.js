var MAX_ERROR_LOGS = 100;

function normalizeLog(log) {
    if (!log || typeof log !== "object") {
        return Object.freeze({
            message: String(log || ""),
            stack: "",
            vmTag: "unknown",
            info: "",
            url: "",
            timestamp: new Date().toISOString(),
        });
    }
    var vmTag = log.vmTag || (log.vm && log.vm.$vnode && log.vm.$vnode.tag ? String(log.vm.$vnode.tag) : "unknown");
    var message = typeof log.message === "string"
        ? log.message
        : (log.err ? (log.err.message ? String(log.err.message) : String(log.err)) : "");
    var stack = typeof log.stack === "string"
        ? log.stack
        : (log.err && log.err.stack ? String(log.err.stack) : "");
    return Object.freeze({
        message: message,
        stack: stack,
        vmTag: vmTag,
        info: log.info ? String(log.info) : "",
        url: log.url ? String(log.url) : "",
        timestamp: log.timestamp || new Date().toISOString(),
    });
}

const errorLog = {
    state: {
        logs: []
    },
    mutations: {
        ADD_LOG: (state, log) => {
            state.logs.push(normalizeLog(log));
            if (state.logs.length > MAX_ERROR_LOGS) {
                state.logs.splice(0, state.logs.length - MAX_ERROR_LOGS);
            }
        },
        CLEAR_LOG: (state) => {
            state.logs = [];
        }
    },
    actions: {
        addLog({ commit }, log) {
            commit("ADD_LOG", log);
        },
        clearLog({ commit }) {
            commit("CLEAR_LOG");
        }
    }
};

export default errorLog;
