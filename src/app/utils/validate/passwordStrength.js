/*
 * Password strength estimator and lockout countdown formatter.
 * Strictly ES5/ES2015 syntax for Vue 2.6 + Webpack 4 + Babel 6 compatibility.
 */
import { tKey } from "@/utils/i18n";

export function evaluatePasswordStrength(password) {
    var pwd = typeof password === "string" ? password : "";
    var checks = {
        length: pwd.length >= 8,
        lower: /[a-z]/.test(pwd),
        upper: /[A-Z]/.test(pwd),
        number: /[0-9]/.test(pwd),
        symbol: /[^A-Za-z0-9]/.test(pwd),
    };

    if (pwd.length === 0) {
        return {
            score: 0,
            label: "",
            color: "#e2e8f0",
            checks: checks,
        };
    }

    var variety =
        (checks.lower ? 1 : 0) +
        (checks.upper ? 1 : 0) +
        (checks.number ? 1 : 0) +
        (checks.symbol ? 1 : 0);

    var score = 1;
    if (!checks.length) {
        score = pwd.length >= 6 && variety >= 2 ? 2 : 1;
    } else {
        var points = 1;
        if (variety >= 2) {
            points += 1;
        }
        if (variety >= 3) {
            points += 1;
        }
        if (pwd.length >= 12 || variety === 4) {
            points += 1;
        }
        if (/^(.)\1+$/.test(pwd)) {
            points = 1;
        }
        score = Math.max(1, Math.min(4, points));
    }

    var levels = {
        1: { label: tKey("utils.core.password_strength.weak"), color: "#dc2626" },
        2: { label: tKey("utils.core.password_strength.fair"), color: "#d97706" },
        3: { label: tKey("utils.core.password_strength.good"), color: "#0284c7" },
        4: { label: tKey("utils.core.password_strength.strong"), color: "#16a34a" },
    };

    return {
        score: score,
        label: levels[score].label,
        color: levels[score].color,
        checks: checks,
    };
}

export function formatCountdown(totalSeconds) {
    var secs = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
    var minutes = Math.floor(secs / 60);
    var remainder = secs % 60;
    return minutes + ":" + (remainder < 10 ? "0" : "") + remainder;
}
