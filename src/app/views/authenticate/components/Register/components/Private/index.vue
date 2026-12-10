<template>
    <div class="register-private-container">
        <el-steps class="steps" :active="currentStep" align-center>
            <el-step
                @click.native="navigateToStep(0)"
                :title="$t('views.authenticate.components.Register.components.Private.steps.step1_title')"
                icon="el-icon-edit"
                :description="$t('views.authenticate.components.Register.components.Private.steps.step1_desc')"
            ></el-step>
            <el-step
                :title="$t('views.authenticate.components.Register.components.Private.steps.step2_title')"
                icon="el-icon-view"
                :description="$t('views.authenticate.components.Register.components.Private.steps.step2_desc')"
            ></el-step>
        </el-steps>

        <div class="form-container">
            <div v-if="currentStep == 0" class="form-step step-0">
                <el-form
                    ref="userForm"
                    class="form"
                    novalidate
                    @submit.native.prevent="registerAccount"
                >
                    <div
                        v-if="alertMessage || alertMessages.length > 0"
                        role="alert"
                        aria-live="assertive"
                        class="auth-alert"
                        :class="'is-' + alertType"
                    >
                        <i :class="alertIconClass" class="auth-alert-icon" aria-hidden="true"></i>
                        <div class="auth-alert-body">
                            <div v-if="alertMessages.length <= 1" class="auth-alert-text">
                                {{ alertMessages.length === 1 ? alertMessages[0] : alertMessage }}
                            </div>
                            <div v-else>
                                <div class="auth-alert-text">{{ $t("views.authenticate.components.Register.components.Private.fix_following") }}</div>
                                <ul class="auth-alert-list">
                                    <li v-for="(msg, idx) in alertMessages" :key="idx">{{ msg }}</li>
                                </ul>
                            </div>
                            <div v-if="lockoutSeconds > 0" class="auth-alert-countdown">
                                {{ $t("views.authenticate.components.Register.components.Private.try_again_in", { time: formattedLockout }) }}
                            </div>
                        </div>
                    </div>

                    <div class="register-grid">
                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-username" class="auth-field-label">
                                    {{ $t("views.authenticate.components.Register.components.Private.fields.username.label") }}<span class="req-mark" aria-hidden="true">*</span>
                                </label>
                            </div>
                            <el-input
                                ref="field_username"
                                id="register-username"
                                name="username"
                                type="text"
                                v-model="userForm.username"
                                autocomplete="username"
                                autocapitalize="none"
                                autocorrect="off"
                                spellcheck="false"
                                :aria-invalid="isFieldInvalid('username') ? 'true' : 'false'"
                                :aria-describedby="fieldDescribedBy('username', 'register-username')"
                                :placeholder="$t('views.authenticate.components.Register.components.Private.fields.username.placeholder')"
                                @input="handleRemoteInput('users', 'username', $event)"
                                @change="handleRemoteImmediate('users', 'username', $event)"
                                @blur="handleFieldBlur('users', 'username')"
                            >
                                <i v-if="fieldIcon('userForm', 'username')" slot="suffix" :class="fieldIcon('userForm', 'username')"></i>
                            </el-input>
                            <p v-if="isFieldInvalid('username')" id="register-username-error" role="alert" class="field-error">
                                {{ validationErrors.username }}
                            </p>
                            <p v-else-if="fieldWarnings.username" id="register-username-warn" role="status" class="field-warning">
                                {{ fieldWarnings.username }}
                            </p>
                            <p v-else id="register-username-hint" class="note">{{ $t("views.authenticate.components.Register.components.Private.fields.username.hint") }}</p>
                        </div>

                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-email" class="auth-field-label">
                                    {{ $t("views.authenticate.components.Register.components.Private.fields.email.label") }}<span class="req-mark" aria-hidden="true">*</span>
                                </label>
                            </div>
                            <el-input
                                ref="field_email"
                                id="register-email"
                                name="email"
                                type="email"
                                v-model="userForm.email"
                                autocomplete="email"
                                autocapitalize="none"
                                autocorrect="off"
                                spellcheck="false"
                                :aria-invalid="isFieldInvalid('email') ? 'true' : 'false'"
                                :aria-describedby="fieldDescribedBy('email', 'register-email')"
                                :placeholder="$t('views.authenticate.components.Register.components.Private.fields.email.placeholder')"
                                @input="handleRemoteInput('users_details', 'email', $event)"
                                @change="handleRemoteImmediate('users_details', 'email', $event)"
                                @blur="handleFieldBlur('users_details', 'email')"
                            >
                                <i v-if="fieldIcon('userForm', 'email')" slot="suffix" :class="fieldIcon('userForm', 'email')"></i>
                            </el-input>
                            <p v-if="isFieldInvalid('email')" id="register-email-error" role="alert" class="field-error">
                                {{ validationErrors.email }}
                            </p>
                            <p v-else-if="fieldWarnings.email" id="register-email-warn" role="status" class="field-warning">
                                {{ fieldWarnings.email }}
                            </p>
                            <p v-else id="register-email-hint" class="note">{{ $t("views.authenticate.components.Register.components.Private.fields.email.hint") }}</p>
                        </div>

                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-password" class="auth-field-label">
                                    {{ $t("views.authenticate.components.Register.components.Private.fields.password.label") }}<span class="req-mark" aria-hidden="true">*</span>
                                </label>
                                <span v-if="capsLockOn" class="caps-lock-pill" role="status">
                                    <i class="el-icon-warning-outline" aria-hidden="true"></i>
                                    {{ $t("views.authenticate.components.Register.components.Private.caps_lock_on") }}
                                </span>
                            </div>
                            <div class="password-input-wrap">
                                <el-input
                                    ref="field_password"
                                    id="register-password"
                                    name="password"
                                    :type="passwordType"
                                    v-model="userForm.password"
                                    autocomplete="new-password"
                                    autocapitalize="none"
                                    autocorrect="off"
                                    spellcheck="false"
                                    :aria-invalid="isFieldInvalid('password') ? 'true' : 'false'"
                                    :aria-describedby="isFieldInvalid('password') ? 'register-password-error' : 'register-password-hint'"
                                    :placeholder="$t('views.authenticate.components.Register.components.Private.fields.password.placeholder')"
                                    @input="handleLocalField('password')"
                                    @change="handleLocalField('password')"
                                    @blur="handleLocalBlur('password')"
                                    @keydown.native="handlePasswordKeydown($event, 'password')"
                                    @keyup.native="updateCapsLock"
                                />
                                <button
                                    type="button"
                                    class="password-toggle-btn"
                                    tabindex="-1"
                                    :aria-label="passwordType === 'password' ? $t('views.authenticate.components.Register.components.Private.show_password') : $t('views.authenticate.components.Register.components.Private.hide_password')"
                                    :aria-pressed="passwordType !== 'password' ? 'true' : 'false'"
                                    :title="passwordType === 'password' ? $t('views.authenticate.components.Register.components.Private.show_password_shortcut') : $t('views.authenticate.components.Register.components.Private.hide_password_shortcut')"
                                    @click="togglePasswordVisibility('password')"
                                >
                                    <i class="fa fa-icon" :class="passwordType === 'password' ? 'fa-eye' : 'fa-eye-slash'" aria-hidden="true"></i>
                                </button>
                            </div>
                            <p v-if="isFieldInvalid('password')" id="register-password-error" role="alert" class="field-error">
                                {{ validationErrors.password }}
                            </p>
                        </div>

                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-confirm-password" class="auth-field-label">
                                    {{ $t("views.authenticate.components.Register.components.Private.fields.confirm_password.label") }}<span class="req-mark" aria-hidden="true">*</span>
                                </label>
                            </div>
                            <div class="password-input-wrap">
                                <el-input
                                    ref="field_confirmPassword"
                                    id="register-confirm-password"
                                    name="confirmPassword"
                                    :type="confirmPasswordType"
                                    v-model="confirmPassword"
                                    autocomplete="new-password"
                                    autocapitalize="none"
                                    autocorrect="off"
                                    spellcheck="false"
                                    :aria-invalid="isFieldInvalid('confirmPassword') ? 'true' : 'false'"
                                    :aria-describedby="isFieldInvalid('confirmPassword') ? 'register-confirm-password-error' : undefined"
                                    :placeholder="$t('views.authenticate.components.Register.components.Private.fields.confirm_password.placeholder')"
                                    @input="handleLocalField('confirmPassword')"
                                    @change="handleLocalField('confirmPassword')"
                                    @blur="handleLocalBlur('confirmPassword')"
                                    @keydown.native="handlePasswordKeydown($event, 'confirm')"
                                    @keyup.native="updateCapsLock"
                                />
                                <button
                                    type="button"
                                    class="password-toggle-btn"
                                    tabindex="-1"
                                    :aria-label="confirmPasswordType === 'password' ? $t('views.authenticate.components.Register.components.Private.fields.confirm_password.show') : $t('views.authenticate.components.Register.components.Private.fields.confirm_password.hide')"
                                    :aria-pressed="confirmPasswordType !== 'password' ? 'true' : 'false'"
                                    :title="confirmPasswordType === 'password' ? $t('views.authenticate.components.Register.components.Private.show_password_shortcut') : $t('views.authenticate.components.Register.components.Private.hide_password_shortcut')"
                                    @click="togglePasswordVisibility('confirm')"
                                >
                                    <i class="fa fa-icon" :class="confirmPasswordType === 'password' ? 'fa-eye' : 'fa-eye-slash'" aria-hidden="true"></i>
                                </button>
                            </div>
                            <p
                                v-if="isFieldInvalid('confirmPassword')"
                                id="register-confirm-password-error"
                                role="alert"
                                class="field-error"
                            >
                                {{ validationErrors.confirmPassword }}
                            </p>
                        </div>

                        <div id="register-password-hint" class="register-field is-full pwd-strength-row">
                            <div class="pwd-strength">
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
                                        {{ $t("views.authenticate.components.Register.components.Private.password_checks.length") }}
                                    </li>
                                    <li :class="{ 'is-met': passwordStrength.checks.lower }">
                                        <i :class="passwordStrength.checks.lower ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                                        {{ $t("views.authenticate.components.Register.components.Private.password_checks.lower") }}
                                    </li>
                                    <li :class="{ 'is-met': passwordStrength.checks.upper }">
                                        <i :class="passwordStrength.checks.upper ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                                        {{ $t("views.authenticate.components.Register.components.Private.password_checks.upper") }}
                                    </li>
                                    <li :class="{ 'is-met': passwordStrength.checks.number }">
                                        <i :class="passwordStrength.checks.number ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                                        {{ $t("views.authenticate.components.Register.components.Private.password_checks.number") }}
                                    </li>
                                    <li :class="{ 'is-met': passwordStrength.checks.symbol }">
                                        <i :class="passwordStrength.checks.symbol ? 'el-icon-check' : 'el-icon-minus'" aria-hidden="true"></i>
                                        {{ $t("views.authenticate.components.Register.components.Private.password_checks.symbol") }}
                                    </li>
                                </ul>
                            </div>
                        </div>

                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-first-name" class="auth-field-label">
                                    {{ $t("views.authenticate.components.Register.components.Private.fields.first_name.label") }}<span class="req-mark" aria-hidden="true">*</span>
                                </label>
                            </div>
                            <el-input
                                ref="field_firstName"
                                id="register-first-name"
                                name="firstName"
                                type="text"
                                v-model="userForm.firstName"
                                autocomplete="given-name"
                                :aria-invalid="isFieldInvalid('firstName') ? 'true' : 'false'"
                                :aria-describedby="isFieldInvalid('firstName') ? 'register-first-name-error' : undefined"
                                :placeholder="$t('views.authenticate.components.Register.components.Private.fields.first_name.placeholder')"
                                @input="handleLocalField('firstName')"
                                @change="handleLocalField('firstName')"
                                @blur="handleLocalBlur('firstName')"
                            >
                                <i v-if="fieldIcon('userForm', 'firstName')" slot="suffix" :class="fieldIcon('userForm', 'firstName')"></i>
                            </el-input>
                            <p v-if="isFieldInvalid('firstName')" id="register-first-name-error" role="alert" class="field-error">
                                {{ validationErrors.firstName }}
                            </p>
                        </div>

                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-last-name" class="auth-field-label">
                                    {{ $t("views.authenticate.components.Register.components.Private.fields.last_name.label") }}<span class="req-mark" aria-hidden="true">*</span>
                                </label>
                            </div>
                            <el-input
                                ref="field_lastName"
                                id="register-last-name"
                                name="lastName"
                                type="text"
                                v-model="userForm.lastName"
                                autocomplete="family-name"
                                :aria-invalid="isFieldInvalid('lastName') ? 'true' : 'false'"
                                :aria-describedby="isFieldInvalid('lastName') ? 'register-last-name-error' : undefined"
                                :placeholder="$t('views.authenticate.components.Register.components.Private.fields.last_name.placeholder')"
                                @input="handleLocalField('lastName')"
                                @change="handleLocalField('lastName')"
                                @blur="handleLocalBlur('lastName')"
                            >
                                <i v-if="fieldIcon('userForm', 'lastName')" slot="suffix" :class="fieldIcon('userForm', 'lastName')"></i>
                            </el-input>
                            <p v-if="isFieldInvalid('lastName')" id="register-last-name-error" role="alert" class="field-error">
                                {{ validationErrors.lastName }}
                            </p>
                        </div>

                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-phone" class="auth-field-label">{{ $t("views.authenticate.components.Register.components.Private.fields.phone.label") }}</label>
                                <span class="optional-tag">{{ $t("globals.common.optional") }}</span>
                            </div>
                            <el-input
                                ref="field_phoneNumber"
                                id="register-phone"
                                name="phoneNumber"
                                type="tel"
                                v-model="userForm.phoneNumber"
                                autocomplete="tel"
                                :placeholder="$t('views.authenticate.components.Register.components.Private.fields.phone.placeholder')"
                                @input="handleLocalField('phoneNumber')"
                                @change="handleLocalField('phoneNumber')"
                            />
                        </div>

                        <div class="register-field">
                            <div class="auth-label-row">
                                <label for="register-registration-key" class="auth-field-label">
                                    {{ $t("views.authenticate.components.Register.components.Private.fields.registration_key.label") }}<span class="req-mark" aria-hidden="true">*</span>
                                </label>
                            </div>
                            <el-input
                                ref="field_registration_key"
                                id="register-registration-key"
                                name="registration_key"
                                type="text"
                                v-model="userForm.registration_key"
                                autocomplete="off"
                                autocapitalize="none"
                                autocorrect="off"
                                spellcheck="false"
                                :aria-invalid="isFieldInvalid('registration_key') ? 'true' : 'false'"
                                :aria-describedby="fieldDescribedBy('registration_key', 'register-registration-key')"
                                :placeholder="$t('views.authenticate.components.Register.components.Private.fields.registration_key.placeholder')"
                                @input="handleRemoteInput('users_details', 'registration_key', $event)"
                                @change="handleRemoteImmediate('users_details', 'registration_key', $event)"
                                @blur="handleFieldBlur('users_details', 'registration_key')"
                            >
                                <i
                                    v-if="fieldIcon('userForm', 'registration_key')"
                                    slot="suffix"
                                    :class="fieldIcon('userForm', 'registration_key')"
                                ></i>
                            </el-input>
                            <p
                                v-if="isFieldInvalid('registration_key')"
                                id="register-registration-key-error"
                                role="alert"
                                class="field-error"
                            >
                                {{ validationErrors.registration_key }}
                            </p>
                            <p
                                v-else-if="fieldWarnings.registration_key"
                                id="register-registration-key-warn"
                                role="status"
                                class="field-warning"
                            >
                                {{ fieldWarnings.registration_key }}
                            </p>
                            <p v-else id="register-registration-key-hint" class="note">
                                {{ $t("views.authenticate.components.Register.components.Private.fields.registration_key.hint") }}
                            </p>
                        </div>

                        <div v-if="requiresCaptcha && captchaChallenge" class="register-field is-full auth-captcha-inline">
                            <auth-captcha
                                ref="authCaptcha"
                                v-model="captchaAnswer"
                                :captcha.sync="captchaChallenge"
                                purpose="register"
                                :error="captchaError"
                                :disabled="loading.account || validatingForSubmit || lockoutSeconds > 0"
                                input-id="register-captcha-input"
                                @input="captchaError = ''"
                                @refreshed="onCaptchaRefreshed"
                                @rate-limited="handleCaptchaRateLimit"
                            />
                        </div>
                    </div>

                    <div class="form-actions">
                        <el-button
                            type="primary"
                            native-type="submit"
                            class="auth-submit-btn submit-register-btn"
                            :loading="loading.account || validatingForSubmit"
                            :disabled="loading.account || validatingForSubmit || lockoutSeconds > 0"
                        >
                            <span v-if="lockoutSeconds > 0">{{ $t("views.authenticate.components.Register.components.Private.try_again_in", { time: formattedLockout }) }}</span>
                            <span v-else-if="loading.account">{{ $t("views.authenticate.components.Register.components.Private.actions.creating") }}</span>
                            <span v-else-if="validatingForSubmit">{{ $t("views.authenticate.components.Register.components.Private.actions.checking") }}</span>
                            <span v-else>
                                {{ $t("views.authenticate.components.Register.components.Private.actions.submit") }}
                                <i class="el-icon-arrow-right el-icon-right" aria-hidden="true"></i>
                            </span>
                        </el-button>
                    </div>

                    <div class="reg-code-help">
                        <span>{{ $t("views.authenticate.components.Register.components.Private.reg_code_help.prompt") }} </span>
                        <el-link
                            href="https://pandora.atomic-lab.org/request-api-key/"
                            target="_blank"
                            rel="noopener noreferrer"
                            type="primary"
                        >
                            {{ $t("views.authenticate.components.Register.components.Private.reg_code_help.request_link") }}
                        </el-link>
                    </div>
                </el-form>
            </div>

            <div v-if="currentStep == 1" class="form-step step-1">
                <div class="welcome-badge" aria-hidden="true">
                    <i class="el-icon-check"></i>
                </div>
                <h2 class="steps-container-title">{{ $t("views.authenticate.components.Register.components.Private.welcome.title", { name: userForm.firstName }) }}</h2>
                <p class="welcome_text">
                    <span>{{ $t("views.authenticate.components.Register.components.Private.welcome.subtitle") }}</span>
                    <span v-if="assignedAccountType === 1" class="bootstrap-admin-pill">
                        <i class="fa fa-shield" aria-hidden="true"></i> {{ $t("views.authenticate.components.Register.components.Private.welcome.bootstrap_admin") }}
                    </span>
                </p>

                <div v-if="issuedRecoveryKey" class="issued-recovery-box">
                    <div class="issued-recovery-header">
                        <span class="issued-recovery-title">{{ $t("views.authenticate.components.Register.components.Private.welcome.recovery_title") }}</span>
                        <span class="issued-recovery-length">{{ $t("views.authenticate.components.Register.components.Private.welcome.recovery_length") }}</span>
                    </div>
                    <p class="issued-recovery-desc">
                        {{ $t("views.authenticate.components.Register.components.Private.welcome.recovery_desc") }}
                    </p>
                    <div class="issued-recovery-code-row">
                        <code class="issued-recovery-code" data-recovery-key="true">{{ issuedRecoveryKey }}</code>
                        <el-button
                            size="small"
                            :type="copySuccess ? 'success' : 'primary'"
                            plain
                            :icon="copySuccess ? 'el-icon-check' : 'el-icon-document-copy'"
                            class="copy-key-btn"
                            @click="copyIssuedRecoveryKey"
                        >
                            {{ copySuccess ? $t("views.authenticate.components.Register.components.Private.welcome.copied") : $t("views.authenticate.components.Register.components.Private.welcome.copy_key") }}
                        </el-button>
                    </div>
                    <div class="recovery-reminder-badge" role="note">
                        <i class="el-icon-warning-outline" aria-hidden="true"></i>
                        <span>{{ $t("views.authenticate.components.Register.components.Private.welcome.recovery_reminder") }}</span>
                    </div>
                </div>

                <div v-if="autoLoginError" role="alert" class="auth-alert is-error welcome-alert">
                    <i class="el-icon-error auth-alert-icon" aria-hidden="true"></i>
                    <div class="auth-alert-body">{{ autoLoginError }}</div>
                </div>

                <div class="form-actions is-centered">
                    <el-button type="primary" class="auth-submit-btn continue-btn" :loading="loading.account" @click="userLogin">
                        {{ $t("views.authenticate.components.Register.components.Private.welcome.continue") }}
                        <i class="el-icon-arrow-right el-icon-right" aria-hidden="true"></i>
                    </el-button>
                </div>
            </div>
        </div>
    </div>
</template>
<script>
import axios from "axios";
import { mapGetters } from "vuex";
import freeEmailDomains from "free-email-domains";

import AuthCaptcha from "@/components/AuthCaptcha";
import { validateUsername, validateEmail } from "@/utils/validate";
import { evaluatePasswordStrength, formatCountdown } from "@/utils/validate/passwordStrength";
import { userRegister, checkDatabaseAvailability, fetchAuthCaptcha } from "@/api/backend";
import { getSafeRedirect } from "@/utils/viewState";

// Module-level Set: O(1) lookup and zero Vue reactive observation overhead
var FREE_EMAIL_DOMAINS = new Set(
    (Array.isArray(freeEmailDomains) ? freeEmailDomains : []).map(function (domain) {
        return String(domain).toLowerCase();
    })
);

var REQUIRED_FIELDS = [
    "username",
    "email",
    "password",
    "confirmPassword",
    "firstName",
    "lastName",
    "registration_key",
];

var REMOTE_FIELD_TABLES = {
    username: "users",
    email: "users_details",
    registration_key: "users_details",
};

function getInnerInput(refComp) {
    if (!refComp || !refComp.$el) {
        return null;
    }
    return refComp.$el.querySelector("input");
}

function extractRetryAfter(resp) {
    if (!resp) {
        return 0;
    }
    if (resp.data && typeof resp.data.retry_after !== "undefined" && resp.data.retry_after !== null) {
        var secs = Number(resp.data.retry_after);
        if (isFinite(secs) && secs > 0) {
            return Math.ceil(secs);
        }
    }
    if (resp.headers) {
        var hdr = resp.headers["retry-after"] || resp.headers["Retry-After"];
        var parsed = Number(hdr);
        if (isFinite(parsed) && parsed > 0) {
            return Math.ceil(parsed);
        }
    }
    return 0;
}

function extractErrorMessages(data, fallback) {
    var list = [];
    if (data && Array.isArray(data.message)) {
        for (var i = 0; i < data.message.length; i++) {
            var item = data.message[i];
            if (item !== null && typeof item !== "undefined" && String(item).trim() !== "") {
                list.push(String(item).trim());
            }
        }
    } else if (data && typeof data.message === "string" && data.message.trim() !== "") {
        list.push(data.message.trim());
    }
    if (list.length === 0 && fallback) {
        list.push(fallback);
    }
    return list;
}

export default {
    name: "Private",
    components: {
        "auth-captcha": AuthCaptcha,
    },
    props: {
        step: {
            default: 0,
            type: Number,
        },
    },
    computed: Object.assign(mapGetters(["packageVersion", "packageEnviroment"]), {
        isFormValid() {
            var formValidation = this.validation.userForm;
            return REQUIRED_FIELDS.every(function (field) {
                return formValidation[field] === "valid";
            });
        },
        passwordStrength() {
            return evaluatePasswordStrength(this.userForm.password);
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
    }),
    data() {
        return {
            currentStep: 0,
            registrationCompleted: false,
            issuedRecoveryKey: "",
            assignedAccountType: 2,
            copySuccess: false,
            confirmPassword: "",
            passwordType: "password",
            confirmPasswordType: "password",
            capsLockOn: false,
            validatingForSubmit: false,
            alertType: "error",
            alertMessage: "",
            alertMessages: [],
            autoLoginError: "",
            lockoutSeconds: 0,
            requiresCaptcha: false,
            captchaChallenge: null,
            captchaAnswer: "",
            captchaError: "",
            validation: {
                userForm: {
                    username: "",
                    email: "",
                    password: "",
                    confirmPassword: "",
                    firstName: "",
                    lastName: "",
                    phoneNumber: "",
                    registration_key: "",
                },
            },
            touched: {
                username: false,
                email: false,
                password: false,
                confirmPassword: false,
                firstName: false,
                lastName: false,
                phoneNumber: false,
                registration_key: false,
            },
            validationErrors: {
                username: "",
                email: "",
                password: "",
                confirmPassword: "",
                firstName: "",
                lastName: "",
                phoneNumber: "",
                registration_key: "",
            },
            fieldWarnings: {
                username: "",
                email: "",
                password: "",
                confirmPassword: "",
                firstName: "",
                lastName: "",
                phoneNumber: "",
                registration_key: "",
            },
            // Loading progress
            loading: {
                country: false,
                address: false,
                account: false,
            },
            userForm: {
                username: "",
                email: "",
                password: "",
                firstName: "",
                lastName: "",
                phoneNumber: "",
                registration_key: "",
                validated: 0,
                packageVersion: "",
                packageEnviroment: "",
                client_info: {
                    timeOpened: new Date(),
                    timezone: new Date().getTimezoneOffset() / 60,
                },
            },
        };
    },
    created() {
        this._fieldTimers = {};
        this._fieldSeq = {};
        this._fieldCancelSources = {};
        this._fieldPromises = {};
        this._lastCheckedValues = {};
        this._destroyed = false;

        this.userForm.packageVersion = this.packageVersion;
        this.userForm.packageEnviroment = this.packageEnviroment;
        if (this.step !== 0) {
            if (this.navigateToStep(this.step) === false) {
                this.navigateToStep(0);
            }
        }
    },
    mounted() {
        if (this.currentStep === 0 && typeof window !== "undefined" && window.innerWidth >= 768 && !this.userForm.username) {
            var self = this;
            this.$nextTick(function () {
                var active = typeof document !== "undefined" ? document.activeElement : null;
                if (active && active.getAttribute && active.getAttribute("role") === "tab") {
                    return;
                }
                self.focusField("username");
            });
        }
    },
    beforeDestroy() {
        this._destroyed = true;
        this.clearLockoutTimer();
        if (this._copyTimer) {
            clearTimeout(this._copyTimer);
            this._copyTimer = null;
        }
        if (this._fieldTimers) {
            var timerKeys = Object.keys(this._fieldTimers);
            for (var i = 0; i < timerKeys.length; i++) {
                clearTimeout(this._fieldTimers[timerKeys[i]]);
            }
            this._fieldTimers = {};
        }
        if (this._fieldCancelSources) {
            var cancelKeys = Object.keys(this._fieldCancelSources);
            for (var j = 0; j < cancelKeys.length; j++) {
                var src = this._fieldCancelSources[cancelKeys[j]];
                if (src && typeof src.cancel === "function") {
                    src.cancel("Component destroyed");
                }
            }
            this._fieldCancelSources = {};
        }
        this._fieldPromises = {};
        this.userForm.password = "";
        this.confirmPassword = "";
        this.captchaAnswer = "";
    },
    methods: {
        isFieldInvalid(field) {
            return Boolean(this.touched[field] && this.validationErrors[field]);
        },
        fieldDescribedBy(field, idPrefix) {
            if (this.isFieldInvalid(field)) {
                return idPrefix + "-error";
            }
            if (this.fieldWarnings[field]) {
                return idPrefix + "-warn";
            }
            return idPrefix + "-hint";
        },
        fieldIcon(formName, field) {
            var state = this.validation[formName] ? this.validation[formName][field] : "";
            if (state === "validating") {
                return "el-input__icon el-icon-loading";
            }
            if (state === "valid") {
                return "el-input__icon el-icon-success";
            }
            if (state === "rate_limited") {
                return "el-input__icon el-icon-warning";
            }
            if (state === "invalid" && this.touched[field]) {
                return "el-input__icon el-icon-error";
            }
            return "";
        },
        setFieldState(formName, field, state, errorMsg, warnMsg) {
            this.validation[formName][field] = state;
            this.validationErrors[field] = errorMsg || "";
            this.fieldWarnings[field] = warnMsg || "";
        },
        cancelFieldRequest(field) {
            if (this._fieldCancelSources && this._fieldCancelSources[field]) {
                this._fieldCancelSources[field].cancel("Superseded by newer input");
                delete this._fieldCancelSources[field];
            }
            if (this._fieldPromises && this._fieldPromises[field]) {
                delete this._fieldPromises[field];
            }
        },
        focusField(field) {
            var refComp = this.$refs["field_" + field];
            if (!refComp) {
                return;
            }
            if (typeof refComp.focus === "function") {
                refComp.focus();
                return;
            }
            var inputEl = getInnerInput(refComp);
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
            var fields = [
                "username",
                "email",
                "password",
                "confirmPassword",
                "firstName",
                "lastName",
                "phoneNumber",
                "registration_key",
            ];
            for (var i = 0; i < fields.length; i++) {
                var field = fields[i];
                var el = getInnerInput(this.$refs["field_" + field]);
                if (!el || typeof el.value !== "string") {
                    continue;
                }
                if (field === "confirmPassword") {
                    if (el.value !== this.confirmPassword) {
                        this.confirmPassword = el.value;
                    }
                } else if (el.value !== this.userForm[field]) {
                    this.userForm[field] = el.value;
                }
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
        handleLocalField(field) {
            this.touched[field] = true;
            var rawVal = field === "confirmPassword" ? this.confirmPassword : this.userForm[field];
            this.checkFieldAvailability("", field, rawVal, "userForm");
            if (field === "password" && (this.confirmPassword.length > 0 || this.touched.confirmPassword)) {
                this.touched.confirmPassword = true;
                this.checkFieldAvailability("", "confirmPassword", this.confirmPassword, "userForm");
            }
        },
        handleLocalBlur(field) {
            if (field === "password" || field === "confirmPassword") {
                this.capsLockOn = false;
            }
            this.handleLocalField(field);
        },
        handleRemoteInput(table, field, value) {
            this.touched[field] = true;
            var nextVal = typeof value === "string" ? value : this.userForm[field];
            var normalized = field === "email" || field === "registration_key" ? nextVal.trim() : nextVal;
            if (this._lastCheckedValues[field] !== normalized) {
                delete this._lastCheckedValues[field];
                this.fieldWarnings[field] = "";
            }
            this.scheduleFieldValidation(table, field, nextVal, "userForm");
        },
        handleRemoteImmediate(table, field, value) {
            this.touched[field] = true;
            var nextVal = typeof value === "string" ? value : this.userForm[field];
            if (this._fieldTimers && this._fieldTimers[field]) {
                clearTimeout(this._fieldTimers[field]);
                delete this._fieldTimers[field];
            }
            this.checkFieldAvailability(table, field, nextVal, "userForm");
        },
        handleFieldBlur(table, field) {
            this.touched[field] = true;
            var el = getInnerInput(this.$refs["field_" + field]);
            if (el && typeof el.value === "string" && el.value !== this.userForm[field]) {
                this.userForm[field] = el.value;
            }
            var currentVal = this.userForm[field];
            var normalized = field === "email" || field === "registration_key" ? String(currentVal || "").trim() : String(currentVal || "");
            if (this._fieldTimers && this._fieldTimers[field]) {
                clearTimeout(this._fieldTimers[field]);
                delete this._fieldTimers[field];
                this.checkFieldAvailability(table, field, currentVal, "userForm");
            } else if (this.validation.userForm[field] === "" || this._lastCheckedValues[field] !== normalized) {
                this.checkFieldAvailability(table, field, currentVal, "userForm");
            }
        },
        scheduleFieldValidation(validationTable, validationField, rawValue, formName) {
            this.touched[validationField] = true;
            if (this._fieldTimers && this._fieldTimers[validationField]) {
                clearTimeout(this._fieldTimers[validationField]);
            }
            var delay = validationField === "registration_key" ? 400 : 250;
            var self = this;
            this._fieldTimers[validationField] = setTimeout(function () {
                delete self._fieldTimers[validationField];
                self.checkFieldAvailability(validationTable, validationField, rawValue, formName);
            }, delay);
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
                    self.alertMessage = self.$t("views.authenticate.components.Register.components.Private.messages.cooldown_ended");
                    self.alertMessages = [];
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
            this.alertMessage = this.$t("views.authenticate.components.Register.components.Private.messages.captcha_rate_limited");
            this.alertMessages = [];
            this.startLockout(retryAfter || 60);
        },
        onCaptchaRefreshed() {
            this.captchaError = "";
        },
        loadFreshCaptcha(shouldFocus) {
            var self = this;
            return fetchAuthCaptcha("register")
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
                        self.handleCaptchaRateLimit(extractRetryAfter(resp) || 60);
                    }
                    return false;
                });
        },
        navigateToStep(step) {
            var targetStep = step > 0 ? 1 : 0;
            if (targetStep > 0 && !this.registrationCompleted && !this.isFormValid) {
                return false;
            }
            this.currentStep = targetStep;
            var query = {
                action: "register",
                usertype: "private",
                step: String(targetStep),
            };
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
            return true;
        },
        markRecoveryKeyCopied() {
            this.copySuccess = true;
            if (this._copyTimer) {
                clearTimeout(this._copyTimer);
            }
            var self = this;
            this._copyTimer = setTimeout(function () {
                self.copySuccess = false;
                self._copyTimer = null;
            }, 2500);
            this.$message.success(this.$t("views.authenticate.components.Register.components.Private.messages.recovery_copied"));
        },
        fallbackCopyText: function (text) {
            try {
                var ta = document.createElement("textarea");
                ta.value = text;
                ta.setAttribute("readonly", "");
                ta.style.position = "fixed";
                ta.style.top = "0";
                ta.style.left = "0";
                ta.style.opacity = "0";
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                var copied = document.execCommand("copy");
                document.body.removeChild(ta);
                if (copied) {
                    this.markRecoveryKeyCopied();
                } else {
                    this.$message.warning(this.$t("views.authenticate.components.Register.components.Private.messages.recovery_copy_manual"));
                }
            } catch (e) {
                this.$message.warning(this.$t("views.authenticate.components.Register.components.Private.messages.recovery_copy_manual"));
            }
        },
        copyIssuedRecoveryKey() {
            if (!this.issuedRecoveryKey) {
                return;
            }
            var key = this.issuedRecoveryKey;
            var self = this;
            if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                navigator.clipboard
                    .writeText(key)
                    .then(function () {
                        self.markRecoveryKeyCopied();
                    })
                    .catch(function () {
                        self.fallbackCopyText(key);
                    });
            } else {
                this.fallbackCopyText(key);
            }
        },
        handleRegisterFailure: function (status, data, retryAfter) {
            var code = data && typeof data.code === "string" ? data.code : "";
            var fallback = this.$t("views.authenticate.components.Register.components.Private.messages.create_failed");
            var messages = extractErrorMessages(data, fallback);

            if (data && (data.requires_captcha === true || code === "captcha_required" || code === "captcha_invalid")) {
                this.requiresCaptcha = true;
            }
            var rotatedCaptcha = false;
            if (data && data.captcha && data.captcha.image) {
                this.captchaChallenge = data.captcha;
                this.captchaAnswer = "";
                rotatedCaptcha = true;
            } else if (this.requiresCaptcha && status !== 429 && !this.captchaChallenge) {
                this.loadFreshCaptcha(true);
            }

            this.alertMessages = messages;
            this.alertMessage = messages[0] || fallback;

            if (status === 429 || code === "rate_limited") {
                this.alertType = "warning";
                this.startLockout(retryAfter || 60);
            } else if (code === "captcha_invalid") {
                this.alertType = "error";
                this.captchaError = this.$t("views.authenticate.components.Register.components.Private.messages.captcha_invalid_inline");
                if (rotatedCaptcha) {
                    var self = this;
                    this.$nextTick(function () {
                        self.focusCaptcha();
                    });
                }
            } else if (code === "captcha_required") {
                this.alertType = "warning";
                this.captchaError = this.$t("views.authenticate.components.Register.components.Private.messages.captcha_required_inline");
                if (rotatedCaptcha) {
                    var selfReq = this;
                    this.$nextTick(function () {
                        selfReq.focusCaptcha();
                    });
                }
            } else {
                this.alertType = "error";
                if (rotatedCaptcha && this.requiresCaptcha) {
                    var selfOther = this;
                    this.$nextTick(function () {
                        selfOther.focusCaptcha();
                    });
                }
            }
        },
        registerAccount() {
            if (this.loading.account || this.validatingForSubmit || this.lockoutSeconds > 0) {
                return;
            }
            this.syncAutofilledValues();
            this.alertMessage = "";
            this.alertMessages = [];
            this.captchaError = "";

            var self = this;
            var pendingChecks = [];
            for (var i = 0; i < REQUIRED_FIELDS.length; i++) {
                var field = REQUIRED_FIELDS[i];
                this.touched[field] = true;
                if (this._fieldTimers && this._fieldTimers[field]) {
                    clearTimeout(this._fieldTimers[field]);
                    delete this._fieldTimers[field];
                }
                var table = REMOTE_FIELD_TABLES[field] || "";
                var rawVal = field === "confirmPassword" ? this.confirmPassword : this.userForm[field];
                pendingChecks.push(this.checkFieldAvailability(table, field, rawVal, "userForm", true));
            }

            this.validatingForSubmit = true;
            Promise.all(pendingChecks).then(function () {
                self.validatingForSubmit = false;
                if (self._destroyed) {
                    return;
                }

                var firstInvalid = "";
                for (var j = 0; j < REQUIRED_FIELDS.length; j++) {
                    var f = REQUIRED_FIELDS[j];
                    var st = self.validation.userForm[f];
                    // Allow "rate_limited" or disabled remote lookup checks to defer to authoritative POST /backend/user/register
                    if (st !== "valid" && st !== "rate_limited" && st !== "probe_disabled") {
                        firstInvalid = f;
                        break;
                    }
                }
                if (firstInvalid) {
                    self.focusField(firstInvalid);
                    return;
                }

                if (self.requiresCaptcha) {
                    if (!self.captchaChallenge || !self.captchaChallenge.id) {
                        self.alertType = "warning";
                        self.alertMessage = self.$t("views.authenticate.components.Register.components.Private.messages.captcha_loading");
                        self.loadFreshCaptcha(true);
                        return;
                    }
                    if (!self.captchaAnswer || !self.captchaAnswer.trim()) {
                        self.captchaError = self.$t("views.authenticate.components.Register.components.Private.messages.captcha_enter");
                        self.focusCaptcha();
                        return;
                    }
                }

                var payload = Object.assign({}, self.userForm, {
                    username: self.userForm.username.trim(),
                    email: self.userForm.email.trim(),
                    firstName: self.userForm.firstName.trim(),
                    lastName: self.userForm.lastName.trim(),
                    phoneNumber: typeof self.userForm.phoneNumber === "string" ? self.userForm.phoneNumber.trim() : "",
                    registration_key: self.userForm.registration_key.trim(),
                });
                var captchaPayload =
                    self.requiresCaptcha && self.captchaChallenge && self.captchaChallenge.id
                        ? {
                              id: self.captchaChallenge.id,
                              answer: self.captchaAnswer.trim().toUpperCase(),
                          }
                        : undefined;

                self.loading.account = true;
                userRegister(payload, undefined, captchaPayload)
                    .then(function (response) {
                        self.loading.account = false;
                        var data = response && response.data ? response.data : null;
                        if (data && data.success === true) {
                            self.issuedRecoveryKey = data.recovery_key || "";
                            self.assignedAccountType = parseInt(data.account_type, 10) || 2;
                            self.registrationCompleted = true;
                            self.alertMessage = "";
                            self.alertMessages = [];
                            self.captchaError = "";
                            self.captchaAnswer = "";
                            self.navigateToStep(1);
                        } else {
                            self.handleRegisterFailure(
                                response && response.status ? response.status : 0,
                                data,
                                extractRetryAfter(response)
                            );
                        }
                    })
                    .catch(function (error) {
                        self.loading.account = false;
                        var resp = error && error.response ? error.response : null;
                        if (!resp && error && error.code === "ECONNABORTED") {
                            self.alertType = "error";
                            self.alertMessage = self.$t("views.authenticate.components.Register.components.Private.messages.timeout");
                            self.alertMessages = [self.alertMessage];
                            return;
                        }
                        if (!resp && error && error.request) {
                            self.alertType = "error";
                            self.alertMessage = self.$t("views.authenticate.components.Register.components.Private.messages.network_error");
                            self.alertMessages = [self.alertMessage];
                            return;
                        }
                        self.handleRegisterFailure(
                            resp && typeof resp.status === "number" ? resp.status : 0,
                            resp && resp.data && typeof resp.data === "object" ? resp.data : null,
                            extractRetryAfter(resp)
                        );
                    });
            });
        },
        userLogin() {
            if (this.loading.account) {
                return;
            }
            this.autoLoginError = "";
            this.loading.account = true;
            var self = this;
            this.$store
                .dispatch("userLogin", {
                    username: this.userForm.username.trim(),
                    password: this.userForm.password,
                })
                .then(function (status) {
                    self.loading.account = false;
                    if (status === true) {
                        self.userForm.password = "";
                        self.confirmPassword = "";
                        var safeTarget = getSafeRedirect(self.$route && self.$route.query ? self.$route.query.redirect : "");
                        var nav = self.$router.push(safeTarget || "/");
                        if (nav && typeof nav.catch === "function") {
                            nav.catch(function () {});
                        }
                    } else {
                        self.autoLoginError = self.$t("views.authenticate.components.Register.components.Private.messages.auto_login_failed");
                    }
                })
                .catch(function (err) {
                    self.loading.account = false;
                    self.autoLoginError =
                        (err && typeof err.message === "string" && err.message) ||
                        self.$t("views.authenticate.components.Register.components.Private.messages.auto_login_failed");
                });
        },
        /** Per-field validation and backend availability check (returns Promise of field state) */
        checkFieldAvailability: function (validationTable, validationField, rawValue, formName, isSubmitFlush) {
            var validationValue = typeof rawValue === "string" ? rawValue : "";
            var trimmedValue = validationValue.trim();

            if (validationField === "phoneNumber") {
                var phoneState = trimmedValue.length >= 2 ? "valid" : "";
                this.setFieldState(formName, validationField, phoneState, "", "");
                return Promise.resolve(phoneState);
            }

            if (validationField === "password") {
                if (validationValue.length < 8) {
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.password_min"), "");
                    return Promise.resolve("invalid");
                }
                if (validationValue.length > 128) {
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.password_max"), "");
                    return Promise.resolve("invalid");
                }
                this.setFieldState(formName, validationField, "valid", "", "");
                return Promise.resolve("valid");
            }

            if (validationField === "confirmPassword") {
                if (validationValue.length === 0) {
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.confirm_required"), "");
                    return Promise.resolve("invalid");
                }
                if (validationValue !== this.userForm.password) {
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.passwords_mismatch"), "");
                    return Promise.resolve("invalid");
                }
                this.setFieldState(formName, validationField, "valid", "", "");
                return Promise.resolve("valid");
            }

            if (validationField === "firstName" || validationField === "lastName") {
                if (!trimmedValue) {
                    var reqKey =
                        validationField === "firstName"
                            ? "views.authenticate.components.Register.components.Private.validation.first_name_required"
                            : "views.authenticate.components.Register.components.Private.validation.last_name_required";
                    this.setFieldState(formName, validationField, "invalid", this.$t(reqKey), "");
                    return Promise.resolve("invalid");
                }
                this.setFieldState(formName, validationField, "valid", "", "");
                return Promise.resolve("valid");
            }

            if (validationField === "username") {
                if (!trimmedValue || trimmedValue.length < 3) {
                    this.cancelFieldRequest(validationField);
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.username_min"), "");
                    return Promise.resolve("invalid");
                }
                if (trimmedValue.length > 32) {
                    this.cancelFieldRequest(validationField);
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.username_max"), "");
                    return Promise.resolve("invalid");
                }
                if (validateUsername(validationValue) === false) {
                    this.cancelFieldRequest(validationField);
                    this.setFieldState(
                        formName,
                        validationField,
                        "invalid",
                        this.$t("views.authenticate.components.Register.components.Private.validation.username_chars"),
                        ""
                    );
                    return Promise.resolve("invalid");
                }
            } else if (validationField === "email") {
                if (!trimmedValue) {
                    this.cancelFieldRequest(validationField);
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.email_required"), "");
                    return Promise.resolve("invalid");
                }
                var atIndex = trimmedValue.indexOf("@");
                var emailDomain = atIndex !== -1 ? trimmedValue.substring(atIndex + 1).toLowerCase() : "";
                if (validateEmail(trimmedValue) === false) {
                    this.cancelFieldRequest(validationField);
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.email_invalid"), "");
                    return Promise.resolve("invalid");
                }
                if (FREE_EMAIL_DOMAINS.has(emailDomain)) {
                    this.cancelFieldRequest(validationField);
                    this.setFieldState(
                        formName,
                        validationField,
                        "invalid",
                        this.$t("views.authenticate.components.Register.components.Private.validation.email_institutional"),
                        ""
                    );
                    return Promise.resolve("invalid");
                }
            } else if (validationField === "registration_key") {
                // Backend System::checkRegistrationKey validates both invite codes and 32-char keys
                if (trimmedValue.length < 6 || /\s/.test(trimmedValue)) {
                    this.cancelFieldRequest(validationField);
                    this.setFieldState(formName, validationField, "invalid", this.$t("views.authenticate.components.Register.components.Private.validation.registration_key_invalid_format"), "");
                    return Promise.resolve("invalid");
                }
            }

            var valueToCheck = validationField === "email" || validationField === "registration_key" ? trimmedValue : validationValue;
            var currentState = this.validation[formName][validationField];

            // Reuse verified result or in-flight lookup for the identical value
            if (this._lastCheckedValues[validationField] === valueToCheck) {
                if (currentState === "valid") {
                    return Promise.resolve("valid");
                }
                if (isSubmitFlush && (currentState === "rate_limited" || currentState === "probe_disabled")) {
                    return Promise.resolve(currentState);
                }
                if (currentState === "validating" && this._fieldPromises[validationField]) {
                    return this._fieldPromises[validationField];
                }
            }

            this.cancelFieldRequest(validationField);
            this._lastCheckedValues[validationField] = valueToCheck;
            var nextSeq = (this._fieldSeq[validationField] || 0) + 1;
            this._fieldSeq[validationField] = nextSeq;
            var cancelSource = axios.CancelToken.source();
            this._fieldCancelSources[validationField] = cancelSource;

            this.setFieldState(formName, validationField, "validating", "", "");

            var self = this;
            var reqPromise = checkDatabaseAvailability(validationTable, validationField, valueToCheck, {
                cancelToken: cancelSource.token,
                silentError: true,
            })
                .then(function (response) {
                    if (self._fieldSeq[validationField] !== nextSeq) {
                        return "stale";
                    }
                    delete self._fieldPromises[validationField];
                    var data = response && response.data ? response.data : null;
                    // Fail-closed: only mark valid when API explicitly returns success === true && message === true
                    if (data && data.success === true && data.message === true) {
                        self.setFieldState(formName, validationField, "valid", "", "");
                        return "valid";
                    }
                    if (data && data.success === true && data.message === false) {
                        var takenMsg = self.$t("views.authenticate.components.Register.components.Private.validation.value_unavailable");
                        if (validationField === "username") {
                            takenMsg = self.$t("views.authenticate.components.Register.components.Private.validation.username_taken");
                        } else if (validationField === "email") {
                            takenMsg = self.$t("views.authenticate.components.Register.components.Private.validation.email_registered");
                        } else if (validationField === "registration_key") {
                            takenMsg = self.$t("views.authenticate.components.Register.components.Private.validation.registration_key_invalid");
                        }
                        self.setFieldState(formName, validationField, "invalid", takenMsg, "");
                        return "invalid";
                    }
                    self.setFieldState(
                        formName,
                        validationField,
                        "invalid",
                        self.$t("views.authenticate.components.Register.components.Private.validation.verify_failed"),
                        ""
                    );
                    return "invalid";
                })
                .catch(function (error) {
                    if (axios.isCancel(error) || self._fieldSeq[validationField] !== nextSeq) {
                        return "stale";
                    }
                    delete self._fieldPromises[validationField];
                    var status = error && error.response ? error.response.status : 0;
                    if (status === 403) {
                        self.setFieldState(formName, validationField, "probe_disabled", "", "");
                        return "probe_disabled";
                    }
                    if (status === 429) {
                        self.setFieldState(
                            formName,
                            validationField,
                            "rate_limited",
                            "",
                            self.$t("views.authenticate.components.Register.components.Private.validation.rate_limited_hint")
                        );
                        return "rate_limited";
                    }
                    self.setFieldState(
                        formName,
                        validationField,
                        "invalid",
                        self.$t("views.authenticate.components.Register.components.Private.validation.verify_failed"),
                        ""
                    );
                    return "invalid";
                });

            this._fieldPromises[validationField] = reqPromise;
            return reqPromise;
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";

.register-private-container {
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;

    /deep/ .el-icon-error {
        color: #dc2626;
    }

    /deep/ .el-icon-success {
        color: #16a34a;
    }

    /deep/ .el-icon-warning {
        color: #d97706;
    }

    .steps {
        width: 100%;
        margin-bottom: 18px;

        /deep/ .el-step__icon-inner {
            font-size: 22px !important;
        }
    }

    .form-container {
        width: 100%;
        overflow: visible;
    }

    .register-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px 16px;
        width: 100%;
        box-sizing: border-box;
    }

    .register-field {
        min-width: 0;

        &.is-full {
            grid-column: 1 / -1;
        }

        &.pwd-strength-row {
            margin-top: -6px;
        }

        &.auth-captcha-inline {
            margin-top: 2px;
        }
    }

    .optional-tag {
        font-size: 11px;
        font-weight: 500;
        color: $text-muted;
    }

    .note {
        margin: 4px 0 0;
        font-size: 12px;
        line-height: 1.38;
        color: $text-muted;
    }

    .field-error {
        margin: 4px 0 0;
        font-size: 12px;
        line-height: 1.38;
        color: #dc2626;
        font-weight: 500;
    }

    .field-warning {
        margin: 4px 0 0;
        font-size: 12px;
        line-height: 1.38;
        color: #b45309;
        font-weight: 500;
    }

    .form-actions {
        display: flex;
        justify-content: flex-end;
        margin-top: 18px;

        &.is-centered {
            justify-content: center;
            margin-top: 22px;
        }
    }

    .submit-register-btn {
        min-width: 196px;
        height: 44px;
        font-size: 14.5px;
    }

    .reg-code-help {
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px solid $border-subtle;
        text-align: center;
        font-size: 12.5px;
        line-height: 1.4;
        color: $text-secondary;
    }

    .step-1 {
        text-align: center;
        padding: 8px 0 6px;
    }

    .welcome-badge {
        width: 48px;
        height: 48px;
        margin: 0 auto 12px;
        border-radius: 50%;
        background: #dcfce7;
        border: 1px solid #86efac;
        color: #16a34a;
        font-size: 24px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
    }

    .steps-container-title {
        margin: 0 0 8px;
        font-size: 22px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.015em;
        color: $text-primary;
    }

    .welcome_text {
        margin: 0;
        font-size: 14.5px;
        line-height: 1.5;
        color: $text-secondary;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
    }

    .bootstrap-admin-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1d4ed8;
        font-size: 12.5px;
        font-weight: 600;
    }

    .issued-recovery-box {
        margin: 18px auto 0;
        max-width: 560px;
        padding: 14px 16px;
        border-radius: $radius-card;
        background: $surface-subtle;
        border: 1px solid $border-strong;
        text-align: left;
        box-sizing: border-box;

        .issued-recovery-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            flex-wrap: wrap;
            margin-bottom: 4px;
        }

        .issued-recovery-title {
            font-size: 13.5px;
            font-weight: 700;
            color: $text-primary;
        }

        .issued-recovery-length {
            font-size: 11px;
            font-weight: 600;
            color: $text-muted;
            background: $surface-track;
            border: 1px solid $border-subtle;
            border-radius: 999px;
            padding: 1px 8px;
        }

        .issued-recovery-desc {
            margin: 0 0 10px;
            font-size: 12.5px;
            line-height: 1.45;
            color: $text-secondary;
        }

        .issued-recovery-code-row {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
        }

        .issued-recovery-code {
            flex: 1 1 220px;
            min-width: 0;
            padding: 9px 12px;
            border-radius: $radius-sm;
            background: #0f172a;
            color: #38bdf8;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 13px;
            letter-spacing: 0.04em;
            word-break: break-all;
            user-select: all;
        }

        .copy-key-btn {
            flex: 0 0 auto;
        }

        .recovery-reminder-badge {
            display: flex;
            align-items: flex-start;
            gap: 7px;
            margin-top: 10px;
            padding: 8px 10px;
            border-radius: $radius-sm;
            background: #fffbeb;
            border: 1px solid #fde68a;
            color: #92400e;
            font-size: 12px;
            line-height: 1.4;
            font-weight: 500;

            i {
                margin-top: 2px;
                flex: 0 0 auto;
            }
        }
    }

    .welcome-alert {
        max-width: 560px;
        margin: 14px auto 0;
        text-align: left;
    }

    .continue-btn {
        min-width: 220px;
        height: 44px;
        font-size: 15px;
    }
}

@media (max-width: 640px) {
    .register-private-container {
        .register-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
        }

        .register-field.pwd-strength-row {
            margin-top: -4px;
        }

        .form-actions .submit-register-btn,
        .form-actions .continue-btn {
            width: 100%;
            min-width: 0;
        }

        .issued-recovery-box {
            padding: 12px;

            .copy-key-btn {
                width: 100%;
            }
        }
    }
}
</style>
