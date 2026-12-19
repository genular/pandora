var trackedTooltips = [];

function isReferenceVisible(refEl) {
    if (!refEl || refEl.nodeType !== 1) {
        return false;
    }
    if (typeof document !== "undefined" && document.body && !document.body.contains(refEl)) {
        return false;
    }
    if (typeof refEl.getBoundingClientRect !== "function") {
        return false;
    }
    var rect = refEl.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) {
        return false;
    }
    if (typeof window !== "undefined" && window.getComputedStyle) {
        var cs = window.getComputedStyle(refEl);
        if (cs && (cs.display === "none" || cs.visibility === "hidden")) {
            return false;
        }
    }
    return true;
}

function isTooltipActiveOrPending(vm) {
    if (!vm) {
        return false;
    }
    return Boolean(
        vm.showPopper ||
            vm.expectedState ||
            vm.timeout ||
            vm.timeoutPending ||
            (vm.popperElm && typeof document !== "undefined" && vm.popperElm.parentNode === document.body)
    );
}

function forceCloseTooltipInstance(vm) {
    if (!vm) {
        return;
    }
    if (vm.timeout) {
        clearTimeout(vm.timeout);
        vm.timeout = null;
    }
    if (vm.timeoutPending) {
        clearTimeout(vm.timeoutPending);
        vm.timeoutPending = null;
    }
    if (typeof vm.setExpectedState === "function") {
        vm.setExpectedState(false);
    } else {
        vm.expectedState = false;
    }
    vm.focusing = false;
    if (vm.debounceClose && typeof vm.debounceClose.cancel === "function") {
        vm.debounceClose.cancel();
    }
    vm.showPopper = false;
    if (typeof vm.doDestroy === "function") {
        vm.doDestroy(true);
    }
    if (vm.popperElm) {
        if (vm.popperElm.style) {
            vm.popperElm.style.display = "none";
        }
        if (typeof document !== "undefined" && vm.popperElm.parentNode === document.body) {
            try {
                document.body.removeChild(vm.popperElm);
            } catch (e) {
                // Ignore if already detached
            }
        }
    }
}

function sweepDomPoppers(onlyOrphaned) {
    if (typeof document === "undefined" || !document.body) {
        return;
    }
    var poppers = document.body.querySelectorAll(".el-tooltip__popper");
    for (var i = 0; i < poppers.length; i++) {
        var popper = poppers[i];
        if (!popper) {
            continue;
        }
        if (onlyOrphaned && popper.id) {
            var refEl = document.querySelector('[aria-describedby="' + popper.id + '"]');
            if (refEl && isReferenceVisible(refEl)) {
                continue;
            }
        }
        if (popper.style) {
            popper.style.display = "none";
        }
        if (popper.parentNode === document.body) {
            try {
                document.body.removeChild(popper);
            } catch (e) {
                // Ignore
            }
        }
    }
}

export function dismissAllTooltips() {
    for (var i = 0; i < trackedTooltips.length; i++) {
        forceCloseTooltipInstance(trackedTooltips[i]);
    }
    sweepDomPoppers(false);
}

export function dismissOrphanedTooltips() {
    for (var i = 0; i < trackedTooltips.length; i++) {
        var vm = trackedTooltips[i];
        if (!vm || !isTooltipActiveOrPending(vm)) {
            continue;
        }
        if (vm._inactive || vm._isDestroyed || !isReferenceVisible(vm.referenceElm)) {
            forceCloseTooltipInstance(vm);
        }
    }
    sweepDomPoppers(true);
}

export function installTooltipLifecycleGuard(Vue) {
    if (!Vue || Vue._pandoraTooltipGuardInstalled) {
        return;
    }
    Vue._pandoraTooltipGuardInstalled = true;

    Vue.mixin({
        mounted: function () {
            if (!this.$options || (this.$options.name !== "ElTooltip" && this.$options.name !== "ElPopover")) {
                return;
            }
            if (trackedTooltips.indexOf(this) === -1) {
                trackedTooltips.push(this);
            }
            if (this.$options.name === "ElTooltip" && !this._pandoraShowPatched && typeof this.handleShowPopper === "function") {
                this._pandoraShowPatched = true;
                var origHandleShowPopper = this.handleShowPopper;
                this.handleShowPopper = function () {
                    if (this._inactive || this._isDestroyed || !isReferenceVisible(this.referenceElm)) {
                        forceCloseTooltipInstance(this);
                        return;
                    }
                    return origHandleShowPopper.apply(this, arguments);
                };
            }
        },
        watch: {
            showPopper: function (val) {
                if (!val || !this.$options || this.$options.name !== "ElTooltip") {
                    return;
                }
                if (this._inactive || this._isDestroyed || !isReferenceVisible(this.referenceElm)) {
                    forceCloseTooltipInstance(this);
                }
            },
        },
        deactivated: function () {
            if (!this.$options || (this.$options.name !== "ElTooltip" && this.$options.name !== "ElPopover")) {
                return;
            }
            forceCloseTooltipInstance(this);
        },
        beforeDestroy: function () {
            if (!this.$options || (this.$options.name !== "ElTooltip" && this.$options.name !== "ElPopover")) {
                return;
            }
            forceCloseTooltipInstance(this);
            var idx = trackedTooltips.indexOf(this);
            if (idx !== -1) {
                trackedTooltips.splice(idx, 1);
            }
        },
    });
}
