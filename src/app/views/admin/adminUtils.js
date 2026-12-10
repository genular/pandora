import { tKey } from "@/utils/i18n";

export function formatBytes(bytes) {
    var num = Number(bytes);
    if (!isFinite(num) || num <= 0) {
        return "0 B";
    }
    var units = ["B", "KB", "MB", "GB", "TB"];
    var idx = 0;
    while (num >= 1024 && idx < units.length - 1) {
        num = num / 1024;
        idx++;
    }
    return (idx === 0 ? String(Math.round(num)) : num.toFixed(idx >= 2 ? 2 : 1)) + " " + units[idx];
}

export function formatDuration(seconds) {
    var sec = Math.max(0, Math.round(Number(seconds) || 0));
    if (sec === 0) {
        return "0s";
    }
    if (sec < 60) {
        return sec + "s";
    }
    var mins = Math.floor(sec / 60);
    var remSec = sec % 60;
    if (mins < 60) {
        return mins + "m " + remSec + "s";
    }
    var hrs = Math.floor(mins / 60);
    var remMin = mins % 60;
    return hrs + "h " + remMin + "m";
}

export function roleMeta(role) {
    var r = parseInt(role, 10) || 2;
    if (r === 1) {
        return { label: tKey("views.admin.common.roles.global_admin"), tone: "admin", icon: "fa fa-shield" };
    }
    if (r === 3) {
        return { label: tKey("views.admin.common.roles.org_admin"), tone: "org-admin", icon: "el-icon-office-building" };
    }
    if (r === 4) {
        return { label: tKey("views.admin.common.roles.org_user"), tone: "org-user", icon: "el-icon-user" };
    }
    return { label: tKey("views.admin.common.roles.standard_user"), tone: "user", icon: "el-icon-user" };
}

export function queueStatusMeta(status) {
    var s = parseInt(status, 10);
    if (s === 0) {
        return { label: tKey("views.admin.common.statuses.draft"), tone: "muted" };
    }
    if (s === 1) {
        return { label: tKey("views.admin.common.statuses.queued"), tone: "info" };
    }
    if (s === 2) {
        return { label: tKey("views.admin.common.statuses.canceled"), tone: "muted" };
    }
    if (s === 3 || s === 4) {
        return { label: tKey("views.admin.common.statuses.running"), tone: "running" };
    }
    if (s === 5) {
        return { label: tKey("views.admin.common.statuses.completed"), tone: "success" };
    }
    if (s === 6) {
        return { label: tKey("views.admin.common.statuses.failed"), tone: "danger" };
    }
    if (s === 7) {
        return { label: tKey("views.admin.common.statuses.paused"), tone: "warning" };
    }
    if (s === 8) {
        return { label: tKey("views.admin.common.statuses.resumed"), tone: "running" };
    }
    return { label: tKey("views.admin.common.statuses.unknown_status", { status: s }), tone: "muted" };
}

export function copyTextToClipboard(text) {
    var val = String(text || "");
    if (!val) {
        return Promise.resolve(false);
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard.writeText(val).then(
            function () {
                return true;
            },
            function () {
                return fallbackCopy(val);
            }
        );
    }
    return Promise.resolve(fallbackCopy(val));
}

function fallbackCopy(val) {
    try {
        var ta = document.createElement("textarea");
        ta.value = val;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        return true;
    } catch (e) {
        return false;
    }
}
