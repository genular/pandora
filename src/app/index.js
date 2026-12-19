/*
 * @Author: LogIN-
 * @Date:   2019-01-14 16:20:23
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2021-01-21 10:13:54
 */
import "./utils/bootstrapRuntimeConfig";
import Vue from "vue";
import env_vars from "env_vars";

import Element from "element-ui";
import "@/styles/main.scss"; // require styles using webpack alias

import Database from "./utils/storage/index";
Vue.prototype.$db = Database;

import App from "./App";
import router from "./router";
import store from "./store";

import i18n from "./translations"; // Internationalization
import HelpTooltip from "@/components/HelpTooltip";
Vue.component("HelpTooltip", HelpTooltip);
import PandoraSkeleton from "@/components/PandoraSkeleton";
Vue.component("pandora-skeleton", PandoraSkeleton);
import PandoraRecoveryCard from "@/components/PandoraRecoveryCard";
Vue.component("pandora-recovery-card", PandoraRecoveryCard);

import "./errorLog"; // error log
import "./routeguard"; // permission control
import { attemptChunkReload } from "./utils/chunkRecovery";
import { initTouchScrollableTabs } from "./utils/touchTabs";
import { initAuthenticatedDownloadHandler } from "./utils/templates";
import { installTooltipLifecycleGuard } from "./utils/tooltipGuard";

if (typeof window !== "undefined") {
	if (typeof navigator !== "undefined" && typeof document !== "undefined" && /Android.+Firefox\//i.test(navigator.userAgent)) {
		document.documentElement.classList.add("is-firefox-android");
	}
	initTouchScrollableTabs();
	initAuthenticatedDownloadHandler();
	window.addEventListener("unhandledrejection", function (event) {
		if (event && event.reason) {
			attemptChunkReload(event.reason);
		}
	});
}

env_vars.isDemoServer = env_vars.name == "production" && env_vars.isDemoServer == true;
Vue.prototype.$config = env_vars;

import * as filters from "./filters"; // global filters

Vue.use(Element, {
	size: "small", // set element-ui default size
	i18n: (key, value) => i18n.t(key, value),
});
installTooltipLifecycleGuard(Vue);

Vue.config.productionTip = env_vars.name == "production";

// Register global utility filters from  './filters'
Object.keys(filters).forEach((key) => {
	Vue.filter(key, filters[key]);
});

const app = new Vue({
	router,
	store,
	i18n,
	render: (h) => h(App),
});

app.$mount("#app");

if (module.hot) {
	module.hot.accept();
}
