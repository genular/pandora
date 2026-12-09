/*
* @Author: LogIN-
* @Date:   2018-04-13 12:01:02
* @Last Modified by:   LogIN-
* @Last Modified time: 2018-04-13 12:13:25
*/
import { validateUsername, validateEmail, validatePassword } from "@/utils/validate";

export function isValidUsername(rule, value, cb) {
    if (!validateUsername(value)) {
        cb(new Error("Please enter valid user-name. Only number, letter and _, ., - characters are allowed."));
    } else {
        cb();
    }
}

export function isValidLoginIdentifier(rule, value, cb) {
    if (typeof value !== "string" || value.trim().length === 0) {
        cb(new Error("Please enter your username or email address."));
        return;
    }
    var trimmed = value.trim();
    if (trimmed.length > 254) {
        cb(new Error("Username or email address must be 254 characters or fewer."));
        return;
    }
    if (trimmed.indexOf("@") !== -1) {
        if (!validateEmail(trimmed)) {
            cb(new Error("Please enter a valid email address."));
            return;
        }
        cb();
        return;
    }
    if (!validateUsername(trimmed)) {
        cb(new Error("Please enter a valid username or email address."));
        return;
    }
    cb();
}

export function isRequiredLoginPassword(rule, value, cb) {
    if (typeof value !== "string" || value.length === 0) {
        cb(new Error("Please enter your password."));
    } else if (value.length > 128) {
        cb(new Error("Password cannot exceed 128 characters."));
    } else {
        cb();
    }
}

export function isValidPassword(rule, value, cb) {
    if (!validatePassword(value)) {
        cb(new Error("The password must be between 8 and 128 characters."));
    } else if (value.length > 128) {
        cb(new Error("The password cannot exceed 128 characters."));
    } else {
        cb();
    }
}

export function isValidEmail(rule, value, cb) {
    var trimmed = typeof value === "string" ? value.trim() : "";
    if (!validateEmail(trimmed)) {
        cb(new Error("Please enter valid email."));
    } else {
        cb();
    }
}
