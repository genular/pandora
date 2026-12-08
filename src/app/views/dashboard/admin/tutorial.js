/*
 * @Author: LogIN-
 * @Date:   2019-01-25 17:05:53
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2026-12-08 13:45:00
 */

function translateOr(vm, key, fallback) {
	if (vm && typeof vm.$te === "function" && typeof vm.$t === "function" && vm.$te(key)) {
		return vm.$t(key);
	}
	return fallback;
}

/**
 * Build interactive QuickTour steps for the PANDORA dashboard.
 * Missing or off-viewport targets gracefully fall back to the next selector
 * or render as a centered card inside QuickTour so popovers never clip offscreen.
 *
 * @param {object} [vm] Vue component instance for optional i18n lookups
 * @returns {Array<object>}
 */
export function buildTourSteps(vm) {
	return [
		{
			selector: null,
			icon: "el-icon-discover",
			badge: translateOr(vm, "views.dashboard.admin.quicktour.step_1.badge", "Welcome"),
			title: translateOr(vm, "views.dashboard.admin.quicktour.step_1.title", "Welcome to PANDORA"),
			description: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_1.description",
				"Run end-to-end biomedical & tabular data analysis in 3 simple stages: 1. Upload dataset \u2192 2. Explore or train ML models \u2192 3. Inspect interactive results."
			),
			tip: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_1.tip",
				"Use arrow keys or swipe controls to navigate this guide."
			),
			placement: "auto",
		},
		{
			selector: ".dashboard-inner-panel-group",
			icon: "el-icon-odometer",
			badge: translateOr(vm, "views.dashboard.admin.quicktour.step_2.badge", "KPIs"),
			title: translateOr(vm, "views.dashboard.admin.quicktour.step_2.title", "Workspace Overview"),
			description: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_2.description",
				"Track live counts of your analysis tasks, uploaded datasets, trained ML models, and analyzed features at a glance."
			),
			tip: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_2.tip",
				"Counters refresh automatically while this tab stays visible."
			),
			placement: "bottom",
		},
		{
			selector: ".quickstart-banner, .filter-container",
			icon: "el-icon-guide",
			badge: translateOr(vm, "views.dashboard.admin.quicktour.step_3.badge", "Workflow"),
			title: translateOr(vm, "views.dashboard.admin.quicktour.step_3.title", "Quick-Start Workflow"),
			description: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_3.description",
				"Jump right into Workspace to upload a CSV or import a sample dataset, then launch Discovery or Predictive modeling in one click."
			),
			actionLabel: translateOr(vm, "views.dashboard.admin.quicktour.step_3.action", "Open Workspace"),
			actionRoute: "/workspace/index",
			placement: "bottom",
		},
		{
			selector: ".filter-container",
			icon: "el-icon-search",
			badge: translateOr(vm, "views.dashboard.admin.quicktour.step_4.badge", "Toolbar"),
			title: translateOr(vm, "views.dashboard.admin.quicktour.step_4.title", "Filter, Sort & Live Polling"),
			description: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_4.description",
				"Search tasks by ID, keep newest runs first, trigger a manual refresh, or export the task table. Adaptive auto-refresh polls every 5s when running and every 60s when idle."
			),
			tip: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_4.tip",
				"Background polling pauses automatically while renaming a task or viewing another tab."
			),
			placement: "bottom",
		},
		{
			selector: ".mobile-queue-cards, .queue-list-container-table",
			icon: "el-icon-tickets",
			badge: translateOr(vm, "views.dashboard.admin.quicktour.step_5.badge", "Tasks"),
			title: translateOr(vm, "views.dashboard.admin.quicktour.step_5.title", "Your Analysis Queue"),
			description: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_5.description",
				"Click Explore on any completed job to inspect interactive models, open Info for detailed metrics, Pause / Resume / Cancel active runs, rename inline, or download outputs."
			),
			tip: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_5.tip",
				"Use checkboxes to select multiple finished tasks for bulk cleanup."
			),
			placement: "top",
		},
		{
			selector: ".sidebar-container, .hamburger-container",
			icon: "el-icon-menu",
			badge: translateOr(vm, "views.dashboard.admin.quicktour.step_6.badge", "Navigation"),
			title: translateOr(vm, "views.dashboard.admin.quicktour.step_6.title", "Navigation & System Status"),
			description: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_6.description",
				"Move seamlessly between Workspace, Discovery (PCA, t-SNE, UMAP, Heatmap, Correlation), Predictive (SIMON ML), the live Terminal, and the top-right System Info menu."
			),
			tip: translateOr(
				vm,
				"views.dashboard.admin.quicktour.step_6.tip",
				"Reopen this guide anytime using the Guide button or the System Info popover."
			),
			placement: "right",
		},
	];
}

/**
 * Backwards-compatible alias for buildTourSteps().
 * @param {object} [vm]
 * @returns {Array<object>}
 */
export function tutorial(vm) {
	return buildTourSteps(vm || this);
}
