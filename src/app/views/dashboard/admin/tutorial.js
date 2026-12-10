/*
 * @Author: LogIN-
 * @Date:   2019-01-25 17:05:53
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2026-12-10 12:45:00
 */
import { tKey } from "@/utils/i18n";

/**
 * Build interactive QuickTour steps for the PANDORA dashboard.
 * Missing or off-viewport targets gracefully fall back to the next selector
 * or render as a centered card inside QuickTour so popovers never clip offscreen.
 *
 * @returns {Array<object>}
 */
export function buildTourSteps() {
	return [
		{
			selector: null,
			icon: "el-icon-discover",
			badge: tKey("views.dashboard.admin.quicktour.step_1.badge"),
			title: tKey("views.dashboard.admin.quicktour.step_1.title"),
			description: tKey("views.dashboard.admin.quicktour.step_1.description"),
			tip: tKey("views.dashboard.admin.quicktour.step_1.tip"),
			placement: "auto",
		},
		{
			selector: ".dashboard-inner-panel-group",
			icon: "el-icon-odometer",
			badge: tKey("views.dashboard.admin.quicktour.step_2.badge"),
			title: tKey("views.dashboard.admin.quicktour.step_2.title"),
			description: tKey("views.dashboard.admin.quicktour.step_2.description"),
			tip: tKey("views.dashboard.admin.quicktour.step_2.tip"),
			placement: "bottom",
		},
		{
			selector: ".quickstart-banner, .filter-container",
			icon: "el-icon-guide",
			badge: tKey("views.dashboard.admin.quicktour.step_3.badge"),
			title: tKey("views.dashboard.admin.quicktour.step_3.title"),
			description: tKey("views.dashboard.admin.quicktour.step_3.description"),
			actionLabel: tKey("views.dashboard.admin.quicktour.step_3.action"),
			actionRoute: "/workspace/index",
			placement: "bottom",
		},
		{
			selector: ".filter-container",
			icon: "el-icon-search",
			badge: tKey("views.dashboard.admin.quicktour.step_4.badge"),
			title: tKey("views.dashboard.admin.quicktour.step_4.title"),
			description: tKey("views.dashboard.admin.quicktour.step_4.description"),
			tip: tKey("views.dashboard.admin.quicktour.step_4.tip"),
			placement: "bottom",
		},
		{
			selector: ".mobile-queue-cards, .queue-list-container-table",
			icon: "el-icon-tickets",
			badge: tKey("views.dashboard.admin.quicktour.step_5.badge"),
			title: tKey("views.dashboard.admin.quicktour.step_5.title"),
			description: tKey("views.dashboard.admin.quicktour.step_5.description"),
			tip: tKey("views.dashboard.admin.quicktour.step_5.tip"),
			placement: "top",
		},
		{
			selector: ".sidebar-container, .hamburger-container",
			icon: "el-icon-menu",
			badge: tKey("views.dashboard.admin.quicktour.step_6.badge"),
			title: tKey("views.dashboard.admin.quicktour.step_6.title"),
			description: tKey("views.dashboard.admin.quicktour.step_6.description"),
			tip: tKey("views.dashboard.admin.quicktour.step_6.tip"),
			placement: "right",
		},
	];
}

/**
 * Backwards-compatible alias for buildTourSteps().
 * @returns {Array<object>}
 */
export function tutorial() {
	return buildTourSteps();
}
