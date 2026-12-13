/**
 * Shared visibility-aware polling utility.
 * Uses chained setTimeout (zero overlapping requests), pauses automatically when
 * document.hidden is true, runs an in-flight lock, and wakes cleanly when visible.
 * Babel 6 compatible (no optional chaining / nullish coalescing).
 */
export function createVisibilityPoller(options) {
    var opts = options || {};
    var fn = opts.fn;
    var getInterval =
        typeof opts.getInterval === "function"
            ? opts.getInterval
            : function () {
                  return typeof opts.interval === "number" ? opts.interval : 30000;
              };
    var shouldRun =
        typeof opts.shouldRun === "function"
            ? opts.shouldRun
            : function () {
                  return true;
              };
    var immediate = Boolean(opts.immediate);

    var timerId = null;
    var stopped = false;
    var inFlight = false;
    var lastRunAt = 0;

    function isHidden() {
        return typeof document !== "undefined" && Boolean(document.hidden);
    }

    function safeInterval() {
        var val = Number(getInterval());
        if (!isFinite(val) || val < 250) {
            return 250;
        }
        return val;
    }

    function jitterInterval(ms) {
        var factor = 0.88 + Math.random() * 0.24;
        return Math.max(50, Math.round(ms * factor));
    }

    function schedule(delay) {
        if (stopped || isHidden()) {
            return;
        }
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
        timerId = setTimeout(tick, Math.max(50, delay));
    }

    function tick() {
        timerId = null;
        if (stopped || isHidden() || inFlight) {
            return;
        }
        if (!shouldRun()) {
            schedule(jitterInterval(safeInterval()));
            return;
        }
        inFlight = true;
        lastRunAt = Date.now();
        Promise.resolve()
            .then(function () {
                return fn();
            })
            .catch(function () {
                // Individual callers handle errors / silentError
            })
            .then(function () {
                inFlight = false;
                if (!stopped && !isHidden()) {
                    schedule(jitterInterval(safeInterval()));
                }
            });
    }

    function onVisibilityChange() {
        if (stopped) {
            return;
        }
        if (isHidden()) {
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
        } else {
            var interval = safeInterval();
            var elapsed = lastRunAt ? Date.now() - lastRunAt : interval;
            var wakeJitter = 100 + Math.floor(Math.random() * 1100);
            schedule(elapsed >= interval ? wakeJitter : jitterInterval(interval - elapsed));
        }
    }

    if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisibilityChange);
    }

    if (immediate && !isHidden()) {
        tick();
    } else if (!isHidden()) {
        schedule(jitterInterval(safeInterval()));
    }

    return {
        trigger: function () {
            if (stopped) {
                return;
            }
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
            if (!isHidden()) {
                tick();
            }
        },
        reschedule: function () {
            if (stopped || isHidden() || inFlight) {
                return;
            }
            schedule(jitterInterval(safeInterval()));
        },
        isInFlight: function () {
            return inFlight;
        },
        stop: function () {
            stopped = true;
            if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
            }
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", onVisibilityChange);
            }
        },
    };
}
