<template>
    <div class="reset-tab-container">
        <div class="auth-panel-head">
            <h1 class="title">{{ tOr("views.authenticate.components.Reset.title", "Reset password") }}</h1>
            <p class="lead">Enter your account email, choose a new password, and confirm with your personal recovery key.</p>
        </div>

        <div v-if="resetSuccess" role="status" aria-live="polite" class="reset-success-panel">
            <div class="auth-alert is-success">
                <i class="el-icon-success auth-alert-icon" aria-hidden="true"></i>
                <div class="auth-alert-body">
                    <div class="auth-alert-text">
                        <strong>Password updated.</strong> All active sessions for your account have been signed out.
                    </div>
                    <div class="auth-alert-meta">
                        Redirecting to Sign In in {{ redirectCountdown }}s...
                    </div>
                </div>
            </div>
            <el-button type="primary" class="auth-submit-btn button-reset" @click="goToLoginNow">
                Sign in now
                <i class="el-icon-arrow-right el-icon-right" aria-hidden="true"></i>
            </el-button>
        </div>

        <el-form
            v-else
            ref="resetForm"
            :model="resetForm"
            :rules="resetRules"
            class="reset-form reset-tab-form"
            novalidate
            @submit.native.prevent="resetPassword"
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
                        Try again in <strong>{{ formattedLockout }}</strong>
                    </div>
                    <div v-else-if="attemptsRemainingText" class="auth-alert-meta">
                        {{ attemptsRemainingText }}
                    </div>
                </div>
            </div>

            <el-form-item prop="email" class="auth-form-item">
                <div class="auth-label-row">
                    <label for="reset-email" class="auth-field-label">
                        Account email<span class="req-mark" aria-hidden="true">*</span>
                    </label>
                </div>
                <el-input
                    ref="emailInput"
                    id="reset-email"
                    name="email"
                    type="email"
                    v-model="resetForm.email"
                    autocomplete="email"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    :aria-invalid="fieldErrors.email ? 'true' : 'false'"
                    :placeholder="tOr('views.authenticate.components.Reset.email', 'name@institution.org')"
                    @input="onFieldInput('email')"
                />
            </el-form-item>

            <el-form-item prop="password" class="auth-form-item">
                <div class="auth-label-row">
                    <label for="reset-password" class="auth-field-label">
                        New password<span class="req-mark" aria-hidden="true">*</span>
                    </label>
                    <span v-if="capsLockOn" class="caps-lock-pill" role="status">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        Caps Lock is on
                    </span>
                </div>
                <div class="password-input-wrap">
                    <el-input
                        ref="passwordInput"
                        id="reset-password"
                        name="password"
                        :type="passwordType"
                        v-model="resetForm.password"
                        autocomplete="new-password"
                        autocapitalize="none"
                        autocorrect="off"
                        spellcheck="false"
                        :aria-invalid="fieldErrors.password ? 'true' : 'false'"
                        aria-describedby="reset-password-strength"
                        :placeholder="tOr('views.authenticate.components.Reset.password', 'At least 8 characters')"
                        @input="onPasswordInput"
                        @keydown.native="handlePasswordKeydown($event, 'password')"
                        @keyup.native="updateCapsLock"
                        @blur="capsLockOn = false"
                    />
                    <button
                        type="button"
                        class="password-toggle-btn"
                        tabindex="-1"
                        :aria-label="passwordType === 'password' ? 'Show password' : 'Hide password'"
                        :aria-pressed="passwordType !== 'password' ? 'true' : 'false'"
                        :title="passwordType === 'password' ? 'Show password (Alt+Shift+P)' : 'Hide password (Alt+Shift+P)'"
                        @click="togglePasswordVisibility('password')"
                    >
                        <i class="fa fa-icon" :class="passwordType === 'password' ? 'fa-eye' : 'fa-eye-slash'" aria-hidden="true"></i>
                    </button>
                </div>
                <div id="reset-password-strength" class="pwd-strength">
                    <div class="pwd-strength-top">
                        <div class="pwd-strength-bars" aria-hidden="true">
                            <span
                                v-for="segment in 4"
                                :key="segment"
                                class="pwd-strength-segment"
                                :style="{ backgroundColor: passwordStrength.score >= segment ? passwordStrength.color : '#e2e8f0' }"
                            ></span>
                        </div>
                        <span
                            class="pwd-strength-label"
                            aria-live="polite"
                            :style="{ color: passwordStrength.score > 0 ? passwordStrength.color : '#64748b' }"
                        >
                            {{ passwordStrength.label }}
                        </span>
                    </div>
                    <ul class="pwd-strength-checks">
                        <li :class="{ 'is-met': passwordStrength.checks.length }">
                            <i :class="passwordStrength.checks.length ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                            8+ chars
                        </li>
                        <li :class="{ 'is-met': passwordStrength.checks.lower }">
                            <i :class="passwordStrength.checks.lower ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                            Lowercase
                        </li>
                        <li :class="{ 'is-met': passwordStrength.checks.upper }">
                            <i :class="passwordStrength.checks.upper ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                            Uppercase
                        </li>
                        <li :class="{ 'is-met': passwordStrength.checks.number }">
                            <i :class="passwordStrength.checks.number ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                            Number
                        </li>
                        <li :class="{ 'is-met': passwordStrength.checks.symbol }">
                            <i :class="passwordStrength.checks.symbol ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                            Symbol
                        </li>
                    </ul>
                </div>
            </el-form-item>

            <el-form-item prop="confirmPassword" class="auth-form-item">
                <div class="auth-label-row">
                    <label for="reset-confirm-password" class="auth-field-label">
                        Confirm new password<span class="req-mark" aria-hidden="true">*</span>
                    </label>
                </div>
                <div class="password-input-wrap">
                    <el-input
                        ref="confirmPasswordInput"
                        id="reset-confirm-password"
                        name="confirmPassword"
                        :type="confirmPasswordType"
                        v-model="resetForm.confirmPassword"
                        autocomplete="new-password"
                        autocapitalize="none"
                        autocorrect="off"
                        spellcheck="false"
                        :aria-invalid="fieldErrors.confirmPassword ? 'true' : 'false'"
                        placeholder="Re-enter your new password"
                        @input="onFieldInput('confirmPassword')"
                        @keydown.native="handlePasswordKeydown($event, 'confirm')"
                        @keyup.native="updateCapsLock"
                        @blur="capsLockOn = false"
                    />
                    <button
                        type="button"
                        class="password-toggle-btn"
                        tabindex="-1"
                        :aria-label="confirmPasswordType === 'password' ? 'Show confirm password' : 'Hide confirm password'"
                        :aria-pressed="confirmPasswordType !== 'password' ? 'true' : 'false'"
                        :title="confirmPasswordType === 'password' ? 'Show password (Alt+Shift+P)' : 'Hide password (Alt+Shift+P)'"
                        @click="togglePasswordVisibility('confirm')"
                    >
                        <i class="fa fa-icon" :class="confirmPasswordType === 'password' ? 'fa-eye' : 'fa-eye-slash'" aria-hidden="true"></i>
                    </button>
                </div>
            </el-form-item>

            <el-form-item prop="registration_key" class="auth-form-item">
                <div class="auth-label-row">
                    <label for="reset-recovery-key" class="auth-field-label">
                        Personal recovery key<span class="req-mark" aria-hidden="true">*</span>
                    </label>
                </div>
                <el-input
                    ref="recoveryKeyInput"
                    id="reset-recovery-key"
                    name="registration_key"
                    type="text"
                    v-model="resetForm.registration_key"
                    autocomplete="off"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    :aria-invalid="fieldErrors.registration_key ? 'true' : 'false'"
                    aria-describedby="reset-recovery-key-hint"
                    placeholder="32-character personal recovery key"
                    class="recovery-key-input"
                    @input="onFieldInput('registration_key')"
                />
                <p id="reset-recovery-key-hint" class="reg-code-help">
                    Use your personal recovery key (at least 16 characters; the 32-character hex key issued at signup or visible in account Settings). Resetting your password immediately signs out all active sessions.
                </p>
            </el-form-item>

            <div v-if="requiresCaptcha && captchaChallenge" class="auth-captcha-slot">
                <auth-captcha
                    ref="authCaptcha"
                    v-model="captchaAnswer"
                    :captcha.sync="captchaChallenge"
                    purpose="reset"
                    :error="captchaError"
                    :disabled="loadingWizard || lockoutSeconds > 0"
                    input-id="reset-captcha-input"
                    @input="captchaError = ''"
                    @refreshed="onCaptchaRefreshed"
                    @rate-limited="handleCaptchaRateLimit"
                />
            </div>

            <el-button
                type="primary"
                native-type="submit"
                class="auth-submit-btn button-reset"
                :loading="loadingWizard"
                :disabled="loadingWizard || lockoutSeconds > 0"
            >
                <span v-if="lockoutSeconds > 0">Try again in {{ formattedLockout }}</span>
                <span v-else-if="loadingWizard">Updating password...</span>
                <span v-else>{{ tOr("views.authenticate.components.Reset.reset_button", "Reset password") }}</span>
            </el-button>

            <div class="recovery-portal-note">
                <span>Using a registered API key and misplaced it? </span>
                <el-link
                    href="https://pandora.atomic-lab.org/request-api-key/"
                    target="_blank"
                    rel="noopener noreferrer"
                    type="primary"
                >
                    Retrieve it here
                </el-link>
            </div>
        </el-form>
    </div>
</template>

<script>
import AuthCaptcha from "@/components/AuthCaptcha";
import { fetchAuthCaptcha } from "@/api/backend";
import { isValidEmail, isValidPassword } from "@/utils/validate/forms";
import { evaluatePasswordStrength, formatCountdown } from "@/utils/validate/passwordStrength";
import { getSafeRedirect } from "@/utils/viewState";

function getInnerInput(refComp) {
    if (!refComp || !refComp.$el) {
        return null;
    }
    return refComp.$el.querySelector("input");
}

function isValidRecoveryKey(rule, value, cb) {
    var trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed.length === 0) {
        cb(new Error("Please enter your personal recovery key."));
    } else if (trimmed.length < 16) {
        cb(new Error("Personal recovery key must be at least 16 characters."));
    } else {
        cb();
    }
}

export default {
    name: "Reset",
    components: {
        "auth-captcha": AuthCaptcha,
    },
    props: {
        action: {
            default: "reset",
            type: String,
        },
    },
    data() {
        var self = this;
        var validateConfirmPassword = function (rule, value, cb) {
            if (typeof value !== "string" || value.length === 0) {
                cb(new Error("Please confirm your new password."));
            } else if (value !== self.resetForm.password) {
                cb(new Error("Passwords do not match."));
            } else {
                cb();
            }
        };
        return {
            resetForm: {
                email: "",
                password: "",
                confirmPassword: "",
                registration_key: "",
            },
            resetRules: {
                email: [{ required: true, trigger: "blur", validator: isValidEmail }],
                password: [{ required: true, trigger: "blur", validator: isValidPassword }],
                confirmPassword: [{ required: true, trigger: "blur", validator: validateConfirmPassword }],
                registration_key: [{ required: true, trigger: "blur", validator: isValidRecoveryKey }],
            },
            fieldErrors: {
                email: false,
                password: false,
                confirmPassword: false,
                registration_key: false,
            },
            passwordType: "password",
            confirmPasswordType: "password",
            capsLockOn: false,
            loadingWizard: false,
            resetSuccess: false,
            redirectCountdown: 4,
            redirectTimer: null,
            alertType: "error",
            alertMessage: "",
            attemptsUntilLockout: null,
            lockoutSeconds: 0,
            requiresCaptcha: false,
            captchaChallenge: null,
            captchaAnswer: "",
            captchaError: "",
        };
    },
    computed: {
        passwordStrength() {
            return evaluatePasswordStrength(this.resetForm.password);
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
        attemptsRemainingText() {
            if (typeof this.attemptsUntilLockout !== "number" || !isFinite(this.attemptsUntilLockout)) {
                return "";
            }
            if (this.attemptsUntilLockout <= 0 || this.attemptsUntilLockout > 3) {
                return "";
            }
            if (this.attemptsUntilLockout === 1) {
                return "1 attempt remaining before a temporary cooldown.";
            }
            return this.attemptsUntilLockout + " attempts remaining before a temporary cooldown.";
        },
    },
    mounted() {
        if (typeof window !== "undefined" && window.innerWidth >= 768 && !this.resetForm.email) {
            var self = this;
            this.$nextTick(function () {
                var active = typeof document !== "undefined" ? document.activeElement : null;
                if (active && active.getAttribute && active.getAttribute("role") === "tab") {
                    return;
                }
                self.focusRef("emailInput");
            });
        }
    },
    beforeDestroy() {
        this.clearRedirectTimer();
        this.clearLockoutTimer();
        this.resetForm.password = "";
        this.resetForm.confirmPassword = "";
        this.resetForm.registration_key = "";
        this.captchaAnswer = "";
    },
    methods: {
        tOr(key, fallback) {
            return this.$te && this.$te(key) ? this.$t(key) : fallback;
        },
        focusRef(refName) {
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
            var pairs = [
                ["emailInput", "email"],
                ["passwordInput", "password"],
                ["confirmPasswordInput", "confirmPassword"],
                ["recoveryKeyInput", "registration_key"],
            ];
            for (var i = 0; i < pairs.length; i++) {
                var el = getInnerInput(this.$refs[pairs[i][0]]);
                var key = pairs[i][1];
                if (el && typeof el.value === "string" && el.value !== this.resetForm[key]) {
                    this.resetForm[key] = el.value;
                }
            }
        },
        onFormValidate(prop, isValid) {
            if (Object.prototype.hasOwnProperty.call(this.fieldErrors, prop)) {
                this.fieldErrors[prop] = !isValid;
            }
        },
        onFieldInput(prop) {
            if (this.fieldErrors[prop] && this.$refs.resetForm) {
                this.$refs.resetForm.clearValidate(prop);
                this.fieldErrors[prop] = false;
            }
        },
        onPasswordInput() {
            this.onFieldInput("password");
            if (this.resetForm.confirmPassword.length > 0 && this.$refs.resetForm) {
                this.$refs.resetForm.validateField("confirmPassword");
            }
        },
        updateCapsLock(event) {
            if (event && typeof event.getModifierState === "function") {
                this.capsLockOn = Boolean(event.getModifierState("CapsLock"));
            }
        },
        handlePasswordKeydown(event, which) {
            this.updateCapsLock(event);
            if (event && event.altKey && event.shiftKey && event.key && event.key.toLowerCase() === "p") {
                event.preventDefault();
                this.togglePasswordVisibility(which);
            }
        },
        togglePasswordVisibility(which) {
            if (which === "confirm") {
                this.confirmPasswordType = this.confirmPasswordType === "password" ? "text" : "password";
            } else {
                this.passwordType = this.passwordType === "password" ? "text" : "password";
            }
        },
        clearRedirectTimer() {
            if (this.redirectTimer) {
                clearInterval(this.redirectTimer);
                this.redirectTimer = null;
            }
        },
        startSuccessRedirect() {
            this.clearRedirectTimer();
            this.redirectCountdown = 4;
            var self = this;
            this.redirectTimer = setInterval(function () {
                if (self.redirectCountdown <= 1) {
                    self.clearRedirectTimer();
                    self.goToLoginNow();
                } else {
                    self.redirectCountdown -= 1;
                }
            }, 1000);
        },
        goToLoginNow() {
            this.clearRedirectTimer();
            var query = { action: "login" };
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
                    self.alertMessage = "Cooldown ended. You can try resetting your password again.";
                    if (self.requiresCaptcha && !self.captchaChallenge) {
                        self.loadFreshCaptcha(false);
                    }
                } else {
                    self.lockoutSeconds -= 1;
                }
            }, 1000);
        },
        handleCaptchaRateLimit(retryAfter) {
            this.alertType = "warning";
            this.alertMessage = "Too many verification code requests. Please wait before trying again.";
            this.attemptsUntilLockout = null;
            this.startLockout(retryAfter || 60);
        },
        onCaptchaRefreshed() {
            this.captchaError = "";
        },
        loadFreshCaptcha(shouldFocus) {
            var self = this;
            return fetchAuthCaptcha("reset")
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
        resetPassword() {
            if (this.loadingWizard || this.lockoutSeconds > 0 || this.resetSuccess || !this.$refs.resetForm) {
                return;
            }
            this.syncAutofilledValues();
            var self = this;
            this.$refs.resetForm.validate(function (valid, invalidFields) {
                if (!valid) {
                    var bad = invalidFields || {};
                    if (bad.email) {
                        self.focusRef("emailInput");
                    } else if (bad.password) {
                        self.focusRef("passwordInput");
                    } else if (bad.confirmPassword) {
                        self.focusRef("confirmPasswordInput");
                    } else if (bad.registration_key) {
                        self.focusRef("recoveryKeyInput");
                    }
                    return;
                }

                if (self.requiresCaptcha) {
                    if (!self.captchaChallenge || !self.captchaChallenge.id) {
                        self.alertType = "warning";
                        self.alertMessage = "Loading security verification code...";
                        self.loadFreshCaptcha(true);
                        return;
                    }
                    if (!self.captchaAnswer || !self.captchaAnswer.trim()) {
                        self.captchaError = "Please enter the security verification code.";
                        self.focusCaptcha();
                        return;
                    }
                }

                self.alertMessage = "";
                self.captchaError = "";
                self.attemptsUntilLockout = null;
                self.loadingWizard = true;

                var payload = {
                    email: self.resetForm.email.trim(),
                    password: self.resetForm.password,
                    registration_key: self.resetForm.registration_key.trim(),
                };
                if (self.requiresCaptcha && self.captchaChallenge && self.captchaChallenge.id) {
                    payload.captcha = {
                        id: self.captchaChallenge.id,
                        answer: self.captchaAnswer.trim().toUpperCase(),
                    };
                }

                self.$store
                    .dispatch("userPasswordReset", payload)
                    .then(function (response) {
                        self.loadingWizard = false;
                        if (response && response.success === true) {
                            self.clearLockoutTimer();
                            self.resetForm.password = "";
                            self.resetForm.confirmPassword = "";
                            self.resetForm.registration_key = "";
                            self.captchaAnswer = "";
                            self.resetSuccess = true;
                            self.startSuccessRedirect();
                        } else {
                            self.alertType = "error";
                            self.alertMessage =
                                (response && typeof response.message === "string" && response.message) ||
                                self.tOr("views.authenticate.components.Reset.error_message", "Password reset failed.");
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
                                serverMsg || "Too many password reset attempts. Please wait before trying again.";
                            self.attemptsUntilLockout = 0;
                            self.startLockout((err && err.retry_after) || 60);
                        } else if (code === "captcha_invalid") {
                            self.alertType = "error";
                            self.alertMessage =
                                serverMsg || "Security verification code did not match. Please try the new code.";
                            self.captchaError = "Code did not match or expired. Enter the new code above.";
                            if (rotatedCaptcha) {
                                self.$nextTick(function () {
                                    self.focusCaptcha();
                                });
                            }
                        } else if (code === "captcha_required") {
                            self.alertType = "warning";
                            self.alertMessage =
                                serverMsg || "Please complete the security verification below to continue.";
                            self.captchaError = "Enter the security code shown above.";
                            if (rotatedCaptcha) {
                                self.$nextTick(function () {
                                    self.focusCaptcha();
                                });
                            }
                        } else {
                            self.alertType = "error";
                            self.alertMessage =
                                serverMsg ||
                                self.tOr(
                                    "views.authenticate.components.Reset.error_message",
                                    "Could not reset password. Please check your email and personal recovery key."
                                );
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

.reset-tab-container {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    padding: 24px 24px 20px;
    box-sizing: border-box;

    .auth-panel-head {
        margin-bottom: 18px;
    }

    .title {
        margin: 0 0 4px;
        font-size: 21px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.015em;
        color: $text-primary;
    }

    .lead {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.42;
        color: $text-muted;
    }

    .reset-tab-form {
        padding: 0;
    }

    .auth-form-item {
        margin-bottom: 15px;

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

    .recovery-key-input /deep/ .el-input__inner {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13px;

        &::placeholder {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            font-size: 13px;
        }
    }

    .reg-code-help {
        margin: 6px 0 0;
        font-size: 12px;
        line-height: 1.42;
        color: $text-muted;
    }

    .button-reset {
        width: 100%;
        height: 44px;
        margin: 4px 0 0;
        font-size: 15px;
    }

    .recovery-portal-note {
        margin-top: 14px;
        padding-top: 12px;
        border-top: 1px solid $border-subtle;
        text-align: center;
        font-size: 12.5px;
        line-height: 1.4;
        color: $text-secondary;
    }

    .reset-success-panel {
        padding-top: 2px;
    }
}

@media (max-width: 767px) {
    .reset-tab-container {
        padding: 18px 16px 16px;
    }
}
</style>
