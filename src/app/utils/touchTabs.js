/**
 * Enhances native horizontal touch scrolling on tab strips (Element UI el-tabs
 * and custom scrollable nav rails like .admin-tab-nav) on mobile and coarse-pointer
 * viewports (<= 1023px or hover: none & pointer: coarse):
 *   1. Toggles subtle CSS mask edge-fade hint classes (.is-can-scroll-left / .is-can-scroll-right).
 *   2. Horizontally scrolls tapped or deep-linked active tabs into comfortable view inside
 *      the tab strip container only (without jumping outer vertical page scroll).
 *
 * Touch panning itself stays 100% native (CSS overflow-x: auto + touch-action: pan-x pan-y)
 * so Android Firefox, Chrome, and iOS Safari retain compositor-driven momentum scrolling.
 */

var SCROLLER_SELECTOR = ".el-tabs__nav-scroll, .admin-tab-nav";
var TAB_ITEM_SELECTOR = ".el-tabs__item, .admin-tab-btn";
var MEDIA_QUERY = "(max-width: 1023px), (hover: none) and (pointer: coarse)";
var EDGE_EPSILON = 2;
var EDGE_PADDING = 24;

var initialized = false;
var rafPending = false;
var mediaQueryList = null;

function isTouchOrCompact() {
    if (typeof window === "undefined") {
        return false;
    }
    if (window.matchMedia) {
        if (!mediaQueryList) {
            mediaQueryList = window.matchMedia(MEDIA_QUERY);
        }
        return Boolean(mediaQueryList.matches);
    }
    return window.innerWidth <= 1023;
}

function prefersReducedMotion() {
    return Boolean(
        typeof window !== "undefined" &&
            window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

function matchesSelector(el, selector) {
    if (!el || el.nodeType !== 1) {
        return false;
    }
    var fn = el.matches || el.msMatchesSelector || el.webkitMatchesSelector;
    return fn ? fn.call(el, selector) : false;
}

function findClosest(el, selector) {
    var node = el;
    while (node && node.nodeType === 1) {
        if (matchesSelector(node, selector)) {
            return node;
        }
        node = node.parentElement;
    }
    return null;
}

function updateScrollHints(scroller) {
    if (!scroller || scroller.nodeType !== 1) {
        return;
    }
    if (!isTouchOrCompact()) {
        scroller.classList.remove("is-can-scroll-left");
        scroller.classList.remove("is-can-scroll-right");
        return;
    }
    var maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= EDGE_EPSILON) {
        scroller.classList.remove("is-can-scroll-left");
        scroller.classList.remove("is-can-scroll-right");
        return;
    }
    var left = scroller.scrollLeft;
    scroller.classList.toggle("is-can-scroll-left", left > EDGE_EPSILON);
    scroller.classList.toggle("is-can-scroll-right", left < maxScroll - EDGE_EPSILON);
}

function scrollTabIntoView(scroller, tabEl, smooth) {
    if (!scroller || !tabEl || !isTouchOrCompact()) {
        return;
    }
    var maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= EDGE_EPSILON) {
        return;
    }
    var scrollerRect = scroller.getBoundingClientRect();
    var tabRect = tabEl.getBoundingClientRect();
    if (tabRect.width <= 0 || scrollerRect.width <= 0) {
        return;
    }

    var currentLeft = scroller.scrollLeft;
    var tabStart = currentLeft + (tabRect.left - scrollerRect.left);
    var tabEnd = tabStart + tabRect.width;
    var viewStart = currentLeft + EDGE_PADDING;
    var viewEnd = currentLeft + scrollerRect.width - EDGE_PADDING;

    var targetLeft = null;
    if (tabStart < viewStart) {
        targetLeft = Math.max(0, tabStart - EDGE_PADDING);
    } else if (tabEnd > viewEnd) {
        targetLeft = Math.min(maxScroll, tabEnd - scrollerRect.width + EDGE_PADDING);
    }

    if (targetLeft === null || Math.abs(targetLeft - currentLeft) < 1) {
        return;
    }

    if (typeof scroller.scrollTo === "function") {
        try {
            scroller.scrollTo({
                left: targetLeft,
                behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto",
            });
            return;
        } catch (e) {
            // Fall back to direct assignment on older browsers
        }
    }
    scroller.scrollLeft = targetLeft;
}

function refreshAllScrollers(alignActive) {
    if (typeof document === "undefined") {
        return;
    }
    var scrollers = document.querySelectorAll(SCROLLER_SELECTOR);
    for (var i = 0; i < scrollers.length; i++) {
        var scroller = scrollers[i];
        if (alignActive && isTouchOrCompact() && scroller.scrollWidth > scroller.clientWidth + EDGE_EPSILON) {
            var activeTab = scroller.querySelector(".el-tabs__item.is-active, .admin-tab-btn.is-active");
            if (activeTab && scroller.getAttribute("data-touch-tab-aligned") !== "1") {
                scrollTabIntoView(scroller, activeTab, false);
                scroller.setAttribute("data-touch-tab-aligned", "1");
            }
        }
        updateScrollHints(scroller);
    }
}

function scheduleRefresh(alignActive) {
    if (rafPending) {
        return;
    }
    rafPending = true;
    var run = function () {
        rafPending = false;
        refreshAllScrollers(Boolean(alignActive));
    };
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(run);
    } else {
        setTimeout(run, 16);
    }
}

export function initTouchScrollableTabs() {
    if (initialized || typeof window === "undefined" || typeof document === "undefined") {
        return;
    }
    initialized = true;

    // Capture passive scroll events emitted by any scrollable tab strip
    document.addEventListener(
        "scroll",
        function (event) {
            var target = event && event.target;
            if (matchesSelector(target, SCROLLER_SELECTOR)) {
                updateScrollHints(target);
            }
        },
        { capture: true, passive: true }
    );

    // Smoothly keep tapped tab comfortably inside the horizontal viewport
    document.addEventListener(
        "click",
        function (event) {
            if (!isTouchOrCompact()) {
                return;
            }
            var tabEl = findClosest(event && event.target, TAB_ITEM_SELECTOR);
            if (!tabEl || tabEl.classList.contains("is-disabled")) {
                return;
            }
            var scroller = findClosest(tabEl.parentElement, SCROLLER_SELECTOR);
            if (!scroller) {
                return;
            }
            window.requestAnimationFrame(function () {
                scrollTabIntoView(scroller, tabEl, true);
                updateScrollHints(scroller);
                scheduleRefresh(true);
            });
        },
        { passive: true }
    );

    window.addEventListener(
        "resize",
        function () {
            scheduleRefresh(false);
        },
        { passive: true }
    );
    window.addEventListener(
        "orientationchange",
        function () {
            scheduleRefresh(false);
        },
        { passive: true }
    );
    window.addEventListener(
        "hashchange",
        function () {
            setTimeout(function () {
                scheduleRefresh(true);
            }, 120);
        },
        { passive: true }
    );

    // Observe newly mounted views/dialogs with tab strips (coalesced per frame)
    if (typeof MutationObserver !== "undefined" && document.body) {
        var observer = new MutationObserver(function (mutations) {
            if (!isTouchOrCompact()) {
                return;
            }
            for (var i = 0; i < mutations.length; i++) {
                var m = mutations[i];
                if (m.addedNodes && m.addedNodes.length > 0) {
                    scheduleRefresh(true);
                    return;
                }
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    scheduleRefresh(true);
}
