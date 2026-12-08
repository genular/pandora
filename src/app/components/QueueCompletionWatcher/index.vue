<script>
import axios from "axios";
import { fetchQueueList } from "@/api/backend";
import queueWatcherBus, { TERMINAL_SUCCESS, TERMINAL_ERROR } from "@/utils/queueWatcherBus";

var INITIAL_SNAPSHOT_FRESH_MS = 5000;
var BACKGROUND_POLL_INTERVAL_MS = 12000;
var TOAST_DURATION_MS = 9000;

export default {
    name: "QueueCompletionWatcher",
    render: function () {
        return null;
    },
    computed: {
        authToken: function () {
            return this.$store && this.$store.getters ? this.$store.getters.auth_token : "";
        },
        isAuthenticated: function () {
            return Boolean(this.authToken);
        },
        userId: function () {
            return this.$store && this.$store.getters ? this.$store.getters.user_id : 0;
        },
    },
    watch: {
        "$route.path": function () {
            this.syncPollTimer();
        },
        isAuthenticated: function (authed) {
            if (!authed) {
                this.clearPollTimer();
                this.cancelInFlight();
            } else {
                this.syncPollTimer();
            }
        },
        userId: function () {
            this.syncPollTimer();
        },
    },
    created: function () {
        this._pollTimer = null;
        this._cancelSource = null;
        this._inFlight = false;
        this._destroyed = false;
        this._unsubscribe = null;
        this._emittedKeys = Object.create(null);
        this._boundVisibilityChange = this.handleVisibilityChange.bind(this);
    },
    mounted: function () {
        this._unsubscribe = queueWatcherBus.subscribe(this.handleBusEvent.bind(this));
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", this._boundVisibilityChange);
        }

        var lastAt = queueWatcherBus.getLastSnapshotAt();
        var isFresh = lastAt > 0 && Date.now() - lastAt < INITIAL_SNAPSHOT_FRESH_MS;
        if (this.isAuthenticated && !isFresh) {
            this.fetchSnapshot();
        } else {
            this.syncPollTimer();
        }
    },
    beforeDestroy: function () {
        this._destroyed = true;
        if (this._unsubscribe) {
            this._unsubscribe();
            this._unsubscribe = null;
        }
        if (typeof document !== "undefined") {
            document.removeEventListener("visibilitychange", this._boundVisibilityChange);
        }
        this.clearPollTimer();
        this.cancelInFlight();
    },
    methods: {
        isOnDashboard: function () {
            var p = this.$route && typeof this.$route.path === "string" ? this.$route.path.replace(/\/+$/, "") : "";
            return p === "/dashboard";
        },
        isDocumentVisible: function () {
            if (typeof document === "undefined") {
                return true;
            }
            if (typeof document.visibilityState === "string") {
                return document.visibilityState === "visible";
            }
            return !document.hidden;
        },
        clearPollTimer: function () {
            if (this._pollTimer !== null) {
                clearTimeout(this._pollTimer);
                this._pollTimer = null;
            }
        },
        cancelInFlight: function () {
            if (this._cancelSource) {
                this._cancelSource.cancel("Queue watcher cancelled");
                this._cancelSource = null;
            }
            this._inFlight = false;
        },
        handleVisibilityChange: function () {
            if (!this.isDocumentVisible()) {
                this.clearPollTimer();
                return;
            }
            this.syncPollTimer();
        },
        handleBusEvent: function (event) {
            if (this._destroyed) {
                return;
            }
            if (event && event.type === "clear") {
                this._emittedKeys = Object.create(null);
            }
            if (event && Array.isArray(event.transitions) && event.transitions.length > 0) {
                for (var i = 0; i < event.transitions.length; i++) {
                    this.emitCompletionToast(event.transitions[i]);
                }
            }
            this.syncPollTimer();
        },
        syncPollTimer: function () {
            if (this._destroyed || !this.isAuthenticated) {
                this.clearPollTimer();
                return;
            }
            var activeIds = queueWatcherBus.getActiveTaskIds();
            if (activeIds.length === 0 || this.isOnDashboard() || !this.isDocumentVisible()) {
                this.clearPollTimer();
                return;
            }
            if (this._pollTimer === null && !this._inFlight) {
                var self = this;
                this._pollTimer = setTimeout(function () {
                    self._pollTimer = null;
                    if (self._destroyed || !self.isAuthenticated || self.isOnDashboard() || !self.isDocumentVisible()) {
                        return;
                    }
                    if (queueWatcherBus.getActiveTaskIds().length === 0) {
                        return;
                    }
                    self.fetchSnapshot();
                }, BACKGROUND_POLL_INTERVAL_MS);
            }
        },
        fetchSnapshot: function () {
            if (this._destroyed || !this.isAuthenticated) {
                return;
            }
            this.cancelInFlight();
            var source = axios.CancelToken.source();
            this._cancelSource = source;
            this._inFlight = true;
            var self = this;

            fetchQueueList(
                { page: 1, limit: 20, sort: "-" },
                { silentError: true, cancelToken: source.token }
            )
                .then(function (response) {
                    if (self._destroyed || self._cancelSource !== source) {
                        return;
                    }
                    self._cancelSource = null;
                    self._inFlight = false;

                    var payload = response && response.data ? response.data : null;
                    if (payload && payload.success === true) {
                        var msg = payload.message;
                        var rows = msg && Array.isArray(msg.queueList) ? msg.queueList : [];
                        var total =
                            msg && typeof msg.queueTotalItems !== "undefined"
                                ? Number(msg.queueTotalItems) || rows.length
                                : rows.length;
                        queueWatcherBus.updateSnapshot(rows, { complete: true, total: total });
                    } else {
                        self.syncPollTimer();
                    }
                })
                .catch(function (err) {
                    if (axios.isCancel(err) || self._destroyed) {
                        return;
                    }
                    if (self._cancelSource === source) {
                        self._cancelSource = null;
                        self._inFlight = false;
                    }
                    self.syncPollTimer();
                });
        },
        emitCompletionToast: function (transition) {
            if (!transition || typeof this.$notify !== "function") {
                return;
            }
            var id = String(transition.id || "").trim();
            var status = Number(transition.status);
            if (!id || (status !== TERMINAL_SUCCESS && status !== TERMINAL_ERROR)) {
                return;
            }
            var key = id + ":" + String(status);
            if (this._emittedKeys[key]) {
                return;
            }
            this._emittedKeys[key] = true;

            var label =
                transition.name && String(transition.name).trim()
                    ? String(transition.name).trim()
                    : "Task #" + id;
            var self = this;
            var notifInstance = null;

            if (status === TERMINAL_SUCCESS) {
                notifInstance = this.$notify({
                    type: "success",
                    title: "Analysis #" + id + " completed",
                    message: label + " is ready — click to explore trained models & ROC curves.",
                    duration: TOAST_DURATION_MS,
                    customClass: "pandora-queue-toast",
                    onClick: function () {
                        if (notifInstance && typeof notifInstance.close === "function") {
                            notifInstance.close();
                        }
                        if (self.$store && self.$router) {
                            Promise.resolve(self.$store.dispatch("setSimonExplorationSelectedQueueID", String(id))).then(function () {
                                self.$router.push({
                                    path: "/apps/supervised-learning/start-exploration",
                                    query: { queue: String(id) },
                                });
                            });
                        }
                    },
                });
            } else if (status === TERMINAL_ERROR) {
                notifInstance = this.$notify({
                    type: "error",
                    title: "Analysis #" + id + " finished with errors",
                    message: label + " — click to inspect details on Dashboard.",
                    duration: TOAST_DURATION_MS,
                    customClass: "pandora-queue-toast",
                    onClick: function () {
                        if (notifInstance && typeof notifInstance.close === "function") {
                            notifInstance.close();
                        }
                        if (self.$router) {
                            self.$router.push({
                                path: "/dashboard",
                                query: { details: String(id) },
                            });
                        }
                    },
                });
            }
        },
    },
};
</script>
