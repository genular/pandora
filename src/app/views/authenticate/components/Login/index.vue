<template>
    <div class="login-tab-container">
        <div class="auth-panel-head">
            <h1 class="auth-panel-title">{{ $t("views.authenticate.components.Login.sign_in") }}</h1>
            <p class="auth-panel-lead">{{ $t("views.authenticate.components.Login.lead") }}</p>
        </div>

        <el-form
            ref="loginForm"
            :model="loginForm"
            :rules="loginRules"
            class="login-form login-tab-form"
            novalidate
            @submit.native.prevent="handleLogin"
            @validate="onFormValidate"
        >
            <div
                v-if="alertMessage"
                role="alert"
                aria-live="assertive"
                class="auth-alert"
                :class="'is-' + alertType"
            >
                <i :class="alertIconClass" class="auth-alert-icon" aria-hidden="true"></i>
                <div class="auth-alert-body">
                    <div class="auth-alert-text">{{ alertMessage }}</div>
                    <div v-if="lockoutSeconds > 0" class="auth-alert-countdown">
                        {{ $t("views.authenticate.components.Login.try_again_in", { time: formattedLockout }) }}
                    </div>
                    <div v-else-if="attemptsRemainingText" class="auth-alert-meta">
                        {{ attemptsRemainingText }}
                    </div>
                </div>
            </div>

            <el-form-item prop="username" class="auth-form-item">
                <div class="auth-label-row">
                    <label for="login-username" class="auth-field-label">{{ $t("views.authenticate.components.Login.identifier_label") }}</label>
                </div>
                <el-input
                    ref="usernameInput"
                    id="login-username"
                    name="username"
                    type="text"
                    v-model="loginForm.username"
                    autocomplete="username"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    :aria-invalid="fieldErrors.username ? 'true' : 'false'"
                    :placeholder="$t('views.authenticate.components.Login.identifier_placeholder')"
                    @input="onFieldInput('username')"
                />
            </el-form-item>

            <el-form-item prop="password" class="auth-form-item">
                <div class="auth-label-row">
                    <label for="login-password" class="auth-field-label">{{ $t("views.authenticate.components.Login.password") }}</label>
                    <span v-if="capsLockOn" class="caps-lock-pill" role="status">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        {{ $t("views.authenticate.components.Login.caps_lock_on") }}
                    </span>
                </div>
                <div class="password-input-wrap">
                    <el-input
                        ref="passwordInput"
                        id="login-password"
                        name="password"
                        :type="passwordType"
                        v-model="loginForm.password"
                        autocomplete="current-password"
                        autocapitalize="none"
                        autocorrect="off"
                        spellcheck="false"
                        :aria-invalid="fieldErrors.password ? 'true' : 'false'"
                        :placeholder="$t('views.authenticate.components.Login.password')"
                        @input="onFieldInput('password')"
                        @keydown.native="handlePasswordKeydown"
                        @keyup.native="updateCapsLock"
                        @blur="capsLockOn = false"
                    />
                    <button
                        type="button"
                        class="password-toggle-btn"
                        tabindex="-1"
                        :aria-label="passwordType === 'password' ? $t('views.authenticate.components.Login.show_password') : $t('views.authenticate.components.Login.hide_password')"
                        :aria-pressed="passwordType !== 'password' ? 'true' : 'false'"
                        :title="passwordType === 'password' ? $t('views.authenticate.components.Login.show_password_shortcut') : $t('views.authenticate.components.Login.hide_password_shortcut')"
                        @click="togglePasswordVisibility"
                    >
                        <i class="fa fa-icon" :class="passwordType === 'password' ? 'fa-eye' : 'fa-eye-slash'" aria-hidden="true"></i>
                    </button>
                </div>
            </el-form-item>

            <div v-if="requiresCaptcha && captchaChallenge" class="auth-captcha-slot">
                <auth-captcha
                    ref="authCaptcha"
                    v-model="captchaAnswer"
                    :captcha.sync="captchaChallenge"
                    purpose="login"
                    :error="captchaError"
                    :disabled="loadingWizard || lockoutSeconds > 0"
                    input-id="login-captcha-input"
                    @input="captchaError = ''"
                    @refreshed="onCaptchaRefreshed"
                    @rate-limited="handleCaptchaRateLimit"
                />
            </div>

            <el-button
                type="primary"
                native-type="submit"
                class="auth-submit-btn button-login"
                :loading="loadingWizard"
                :disabled="loadingWizard || lockoutSeconds > 0"
            >
                <span v-if="lockoutSeconds > 0">{{ $t("views.authenticate.components.Login.try_again_in", { time: formattedLockout }) }}</span>
                <span v-else-if="loadingWizard">{{ $t("views.authenticate.components.Login.signing_in") }}</span>
                <span v-else>{{ $t("views.authenticate.components.Login.sign_in") }}</span>
            </el-button>
        </el-form>

        <div class="auth-secondary-links">
            <button
                type="button"
                class="auth-link-btn"
                :class="{ 'is-disabled': isDemoServer }"
                :aria-disabled="isDemoServer ? 'true' : 'false'"
                @click="navigateTo('reset')"
            >
                {{ $t("views.authenticate.components.Login.forgot_password_link") }}
            </button>
            <button
                type="button"
                class="auth-link-btn is-accent"
                :class="{ 'is-disabled': isDemoServer }"
                :aria-disabled="isDemoServer ? 'true' : 'false'"
                @click="navigateTo('register&usertype=private&step=0')"
            >
                {{ $t("views.authenticate.components.Login.create_account_link") }}
            </button>
        </div>
    </div>
</template>
<script>
import AuthCaptcha from "@/components/AuthCaptcha";
import { fetchAuthCaptcha } from "@/api/backend";
import { isValidLoginIdentifier, isRequiredLoginPassword } from "@/utils/validate/forms";
import { formatCountdown } from "@/utils/validate/passwordStrength";
import { getSafeRedirect } from "@/utils/viewState";

function getInnerInput(refComp) {
    if (!refComp || !refComp.$el) {
        return null;
    }
    return refComp.$el.querySelector("input");
}

export default {
    name: "Login",
    components: {
        "auth-captcha": AuthCaptcha,
    },
    props: {
        action: {
            default: "login",
            type: String,
        },
    },
    data() {
        return {
            loginForm: {
                username: "",
                password: "",
            },
            loginRules: {
                username: [
                    {
                        required: true,
                        trigger: "blur",
                        validator: isValidLoginIdentifier,
                    },
                ],
                password: [
                    {
                        required: true,
                        trigger: "blur",
                        validator: isRequiredLoginPassword,
                    },
                ],
            },
            fieldErrors: {
                username: false,
                password: false,
            },
            passwordType: "password",
            capsLockOn: false,
            loadingWizard: false,
            alertMessage: "",
            alertType: "error",
            attemptsUntilLockout: null,
            lockoutSeconds: 0,
            requiresCaptcha: false,
            captchaChallenge: null,
            captchaAnswer: "",
            captchaError: "",
        };
    },
    computed: {
        isDemoServer() {
            return Boolean(this.$config && this.$config.isDemoServer === true);
        },
        formattedLockout() {
            return formatCountdown(this.lockoutSeconds);
        },
        alertIconClass() {
            if (this.alertType === "warning") {
                return "el-icon-warning";
            }
            if (this.alertType === "info") {
                return "el-icon-info";
            }
            if (this.alertType === "success") {
                return "el-icon-success";
            }
            return "el-icon-error";
        },
        attemptsRemainingText: function () {
            if (typeof this.attemptsUntilLockout !== "number" || !isFinite(this.attemptsUntilLockout)) {
                return "";
            }
            if (this.attemptsUntilLockout <= 0 || this.attemptsUntilLockout > 3) {
                return "";
            }
            return this.$tc(
                "views.authenticate.components.Login.attempts_remaining",
                this.attemptsUntilLockout,
                { count: this.attemptsUntilLockout }
            );
        },
    },
    mounted() {
        if (this.isDemoServer) {
            this.loginForm.username = "demouser";
            this.loginForm.password = "demouser";
        } else if (typeof window !== "undefined" && window.innerWidth >= 768 && !this.loginForm.username) {
            var self = this;
            this.$nextTick(function () {
                var active = typeof document !== "undefined" ? document.activeElement : null;
                if (active && active.getAttribute && active.getAttribute("role") === "tab") {
                    return;
                }
                self.focusRef("usernameInput");
            });
        }
    },
    beforeDestroy() {
        this.clearLockoutTimer();
        this.loginForm.password = "";
        this.captchaAnswer = "";
    },
    methods: {
        focusRef: function (refName) {
            var comp = this.$refs[refName];
            if (!comp) {
                return;
            }
            if (typeof comp.focus === "function") {
                comp.focus();
                return;
            }
            var inputEl = getInnerInput(comp);
            if (inputEl && typeof inputEl.focus === "function") {
                inputEl.focus();
            }
        },
        focusCaptcha() {
            if (this.$refs.authCaptcha && typeof this.$refs.authCaptcha.focus === "function") {
                this.$refs.authCaptcha.focus();
            }
        },
        syncAutofilledValues() {
            var userEl = getInnerInput(this.$refs.usernameInput);
            if (userEl && typeof userEl.value === "string" && userEl.value !== this.loginForm.username) {
                this.loginForm.username = userEl.value;
            }
            var passEl = getInnerInput(this.$refs.passwordInput);
            if (passEl && typeof passEl.value === "string" && passEl.value !== this.loginForm.password) {
                this.loginForm.password = passEl.value;
            }
        },
        onFormValidate(prop, isValid) {
            if (Object.prototype.hasOwnProperty.call(this.fieldErrors, prop)) {
                this.fieldErrors[prop] = !isValid;
            }
        },
        onFieldInput(prop) {
            if (this.fieldErrors[prop] && this.$refs.loginForm) {
                this.$refs.loginForm.clearValidate(prop);
                this.fieldErrors[prop] = false;
            }
        },
        updateCapsLock(event) {
            if (event && typeof event.getModifierState === "function") {
                this.capsLockOn = Boolean(event.getModifierState("CapsLock"));
            }
        },
        handlePasswordKeydown(event) {
            this.updateCapsLock(event);
            if (event && event.altKey && event.shiftKey && event.key && event.key.toLowerCase() === "p") {
                event.preventDefault();
                this.togglePasswordVisibility();
            }
        },
        togglePasswordVisibility() {
            this.passwordType = this.passwordType === "password" ? "text" : "password";
        },
        clearLockoutTimer() {
            if (this._lockoutTimer) {
                clearInterval(this._lockoutTimer);
                this._lockoutTimer = null;
            }
        },
        startLockout(seconds) {
            this.clearLockoutTimer();
            var duration = Math.max(1, Math.ceil(Number(seconds) || 60));
            this.lockoutSeconds = duration;
            var self = this;
            this._lockoutTimer = setInterval(function () {
                if (self.lockoutSeconds <= 1) {
                    self.lockoutSeconds = 0;
                    self.clearLockoutTimer();
                    self.alertType = "info";
                    self.alertMessage = self.$t("views.authenticate.components.Login.cooldown_ended");
                    if (self.requiresCaptcha && !self.captchaChallenge) {
                        self.loadFreshCaptcha(false);
                    }
                } else {
                    self.lockoutSeconds -= 1;
                }
            }, 1000);
        },
        handleCaptchaRateLimit: function (retryAfter) {
            this.alertType = "warning";
            this.alertMessage = this.$t("views.authenticate.components.Login.captcha_rate_limited");
            this.attemptsUntilLockout = null;
            this.startLockout(retryAfter || 60);
        },
        onCaptchaRefreshed() {
            this.captchaError = "";
        },
        loadFreshCaptcha(shouldFocus) {
            var self = this;
            return fetchAuthCaptcha("login")
                .then(function (response) {
                    var data = response && response.data ? response.data : null;
                    if (data && data.success === true && data.captcha && data.captcha.image) {
                        self.requiresCaptcha = true;
                        self.captchaChallenge = data.captcha;
                        self.captchaAnswer = "";
                        if (shouldFocus) {
                            self.$nextTick(function () {
                                self.focusCaptcha();
                            });
                        }
                        return true;
                    }
                    return false;
                })
                .catch(function (error) {
                    var resp = error && error.response ? error.response : null;
                    if (resp && resp.status === 429) {
                        var retry = resp.data && Number(resp.data.retry_after) ? Math.ceil(Number(resp.data.retry_after)) : 60;
                        self.handleCaptchaRateLimit(retry);
                    }
                    return false;
                });
        },
        navigateTo: function (action) {
            if (this.isDemoServer) {
                this.alertType = "info";
                this.alertMessage = this.$t("globals.demo_server.function_disabled");
                return;
            }
            var query = {};
            var actionStr = typeof action === "string" ? action : "login";
            var parts = actionStr.split("&");
            query.action = parts[0] || "login";
            for (var i = 1; i < parts.length; i++) {
                var kv = parts[i].split("=");
                if (kv[0]) {
                    query[kv[0]] = kv.length > 1 ? kv.slice(1).join("=") : "";
                }
            }
            var redirect = getSafeRedirect(this.$route && this.$route.query ? this.$route.query.redirect : "");
            if (redirect) {
                query.redirect = redirect;
            }
            var nav = this.$router.replace({
                path: "/authenticate/",
                query: query,
            });
            if (nav && typeof nav.catch === "function") {
                nav.catch(function () {});
            }
        },
        handleLogin() {
            if (this.loadingWizard || this.lockoutSeconds > 0 || !this.$refs.loginForm) {
                return;
            }
            this.syncAutofilledValues();
            var self = this;
            this.$refs.loginForm.validate(function (valid, invalidFields) {
                if (!valid) {
                    var bad = invalidFields || {};
                    if (bad.username || !self.loginForm.username.trim()) {
                        self.focusRef("usernameInput");
                    } else {
                        self.focusRef("passwordInput");
                    }
                    return;
                }

                if (self.requiresCaptcha) {
                    if (!self.captchaChallenge || !self.captchaChallenge.id) {
                        self.alertType = "warning";
                        self.alertMessage = self.$t("views.authenticate.components.Login.captcha_loading");
                        self.loadFreshCaptcha(true);
                        return;
                    }
                    if (!self.captchaAnswer || !self.captchaAnswer.trim()) {
                        self.captchaError = self.$t("views.authenticate.components.Login.captcha_enter");
                        self.focusCaptcha();
                        return;
                    }
                }

                self.alertMessage = "";
                self.captchaError = "";
                self.attemptsUntilLockout = null;
                self.loadingWizard = true;

                var payload = {
                    username: self.loginForm.username.trim(),
                    password: self.loginForm.password,
                };
                if (self.requiresCaptcha && self.captchaChallenge && self.captchaChallenge.id) {
                    payload.captcha = {
                        id: self.captchaChallenge.id,
                        answer: self.captchaAnswer.trim().toUpperCase(),
                    };
                }

                self.$store
                    .dispatch("userLogin", payload)
                    .then(function (status) {
                        self.loadingWizard = false;
                        if (status === true) {
                            self.clearLockoutTimer();
                            self.loginForm.password = "";
                            self.captchaAnswer = "";
                            var safeTarget = getSafeRedirect(self.$route && self.$route.query ? self.$route.query.redirect : "");
                            var nav = self.$router.push(safeTarget || "/");
                            if (nav && typeof nav.catch === "function") {
                                nav.catch(function () {});
                            }
                        } else {
                            self.alertType = "error";
                            self.alertMessage = self.$t("views.authenticate.components.Login.login_error");
                        }
                    })
                    .catch(function (err) {
                        self.loadingWizard = false;
                        var status = err && typeof err.status === "number" ? err.status : 0;
                        var code = err && typeof err.code === "string" ? err.code : "";
                        var serverMsg = err && typeof err.message === "string" ? err.message : "";

                        if (err && err.requires_captcha) {
                            self.requiresCaptcha = true;
                        }
                        var rotatedCaptcha = false;
                        if (err && err.captcha && err.captcha.image) {
                            self.captchaChallenge = err.captcha;
                            self.captchaAnswer = "";
                            rotatedCaptcha = true;
                        } else if (err && err.requires_captcha && status !== 429) {
                            self.loadFreshCaptcha(true);
                        }

                        if (status === 429 || code === "rate_limited") {
                            self.alertType = "warning";
                            self.alertMessage =
                                serverMsg || self.$t("views.authenticate.components.Login.rate_limited");
                            self.attemptsUntilLockout = 0;
                            self.startLockout((err && err.retry_after) || 60);
                        } else if (code === "captcha_invalid") {
                            self.alertType = "error";
                            self.alertMessage =
                                serverMsg || self.$t("views.authenticate.components.Login.captcha_invalid");
                            self.captchaError = self.$t("views.authenticate.components.Login.captcha_invalid_inline");
                            if (rotatedCaptcha) {
                                self.$nextTick(function () {
                                    self.focusCaptcha();
                                });
                            }
                        } else if (code === "captcha_required") {
                            self.alertType = "warning";
                            self.alertMessage =
                                serverMsg || self.$t("views.authenticate.components.Login.captcha_required");
                            self.captchaError = self.$t("views.authenticate.components.Login.captcha_required_inline");
                            if (rotatedCaptcha) {
                                self.$nextTick(function () {
                                    self.focusCaptcha();
                                });
                            }
                        } else if (code === "account_suspended") {
                            self.alertType = "error";
                            self.alertMessage =
                                serverMsg || self.$t("views.authenticate.components.Login.account_suspended");
                        } else {
                            self.alertType = "error";
                            self.alertMessage =
                                serverMsg || self.$t("views.authenticate.components.Login.login_error");
                            self.attemptsUntilLockout =
                                err && typeof err.attempts_until_lockout === "number" ? err.attempts_until_lockout : null;
                            if (rotatedCaptcha && self.requiresCaptcha) {
                                self.$nextTick(function () {
                                    self.focusCaptcha();
                                });
                            }
                        }
                    });
            });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.login-tab-container {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    padding: 24px 24px 20px;
    box-sizing: border-box;

    .auth-panel-head {
        margin-bottom: 18px;
    }

    .auth-panel-title {
        margin: 0 0 4px;
        font-size: 21px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.015em;
        color: $text-primary;
    }

    .auth-panel-lead {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.4;
        color: $text-muted;
    }

    .login-tab-form {
        padding: 0;
    }

    .auth-form-item {
        margin-bottom: 16px;

        /deep/ .el-form-item__content {
            line-height: normal;
        }

        /deep/ .el-form-item__error {
            position: static;
            padding-top: 5px;
            padding-left: 1px;
            font-size: 12px;
            line-height: 1.35;
            color: #dc2626;
        }
    }

    .button-login {
        width: 100%;
        height: 44px;
        margin: 4px 0 0;
        font-size: 15px;
    }

    .auth-secondary-links {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid $border-subtle;
    }

    .auth-link-btn {
        appearance: none;
        border: 0;
        background: transparent;
        padding: 4px 2px;
        border-radius: 4px;
        font-size: 13px;
        font-weight: 500;
        color: $text-secondary;
        cursor: pointer;
        transition: color 0.15s ease;

        &:hover:not(.is-disabled) {
            color: $text-primary;
            text-decoration: underline;
        }

        &.is-accent {
            color: $accent-blue;
            font-weight: 600;

            &:hover:not(.is-disabled) {
                color: $accent-blue-hover;
            }
        }

        &.is-disabled {
            color: #94a3b8;
            cursor: not-allowed;
        }

        &:focus-visible {
            outline: 2px solid $accent-blue;
            outline-offset: 2px;
        }
    }
}

@media (max-width: 767px) {
    .login-tab-container {
        padding: 18px 16px 16px;
    }
}
</style>
