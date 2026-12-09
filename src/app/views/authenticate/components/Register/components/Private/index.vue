<template>
    <div class="register-private-container">
        <el-steps class="steps" :active="currentStep" align-center>
            <el-step @click.native="navigateToStep(0)" title="Step 1" icon="el-icon-edit" description="Create personal account"></el-step>
            <el-step title="Step 2" icon="el-icon-view" description="Welcome"></el-step>
        </el-steps>
        <div class="form-container">
            <div v-if="currentStep == 0" class="form-step step-0">
                <el-row>
                    <el-col :span="24">
                        <el-form class="form" autoComplete="on" ref="userForm" label-position="top">
                            <el-row :gutter="16">
                                <el-col :xs="24" :sm="12">
                                    <el-form-item label="Username*">
                                        <el-input
                                            name="username"
                                            type="text"
                                            v-model="userForm.username"
                                            @input.native="scheduleFieldValidation('users', 'username', $event.target.value, 'userForm')"
                                            @blur="handleFieldBlur('users', 'username', 'userForm')"
                                            autoComplete="on"
                                            placeholder="username"
                                        >
                                            <i v-if="fieldIcon('userForm', 'username')" slot="suffix" :class="fieldIcon('userForm', 'username')"></i>
                                        </el-input>
                                        <p v-if="touched.username && validationErrors.username" class="field-error">{{ validationErrors.username }}</p>
                                        <p v-else class="note">This will be your username.</p>
                                    </el-form-item>
                                </el-col>
                                <el-col :xs="24" :sm="12">
                                    <el-form-item label="Institutional email*">
                                        <el-input
                                            name="email"
                                            type="email"
                                            v-model="userForm.email"
                                            @input.native="scheduleFieldValidation('users_details', 'email', $event.target.value, 'userForm')"
                                            @blur="handleFieldBlur('users_details', 'email', 'userForm')"
                                            autoComplete="on"
                                            placeholder="Email address"
                                        >
                                            <i v-if="fieldIcon('userForm', 'email')" slot="suffix" :class="fieldIcon('userForm', 'email')"></i>
                                        </el-input>
                                        <p v-if="touched.email && validationErrors.email" class="field-error">{{ validationErrors.email }}</p>
                                        <p v-else class="note">Please use university / company email address.</p>
                                        <!-- <p class="note">We'll occasionally send updates about your account to this inbox. We'll never share your email address with anyone.</p> -->
                                    </el-form-item>
                                </el-col>
                            </el-row>
                            <el-form-item label="Password*">
                                <div class="password-input-wrap">
                                    <el-input
                                        name="password"
                                        :type="passwordType"
                                        v-model="userForm.password"
                                        autoComplete="new-password"
                                        placeholder="password"
                                        @input.native="scheduleFieldValidation('users', 'password', $event.target.value, 'userForm')"
                                        @blur="handleFieldBlur('users', 'password', 'userForm')"
                                    >
                                        <i v-if="fieldIcon('userForm', 'password')" slot="prefix" :class="fieldIcon('userForm', 'password')"></i>
                                    </el-input>
                                    <button
                                        type="button"
                                        class="show-pwd"
                                        :aria-label="passwordType === 'password' ? 'Show password' : 'Hide password'"
                                        :aria-pressed="passwordType === 'text'"
                                        @click="showPassword"
                                    >
                                        <i class="fa fa-icon" :class="passwordType === 'password' ? 'fa-eye' : 'fa-eye-slash'" aria-hidden="true"></i>
                                    </button>
                                </div>
                                <p v-if="touched.password && validationErrors.password" class="field-error">{{ validationErrors.password }}</p>
                                <p v-else class="note">Please use strong password, of at least 8 characters.</p>
                            </el-form-item>
                            <el-row :gutter="16">
                                <el-col :xs="24" :sm="12">
                                    <el-form-item label="First name*">
                                        <el-input
                                            name="firstName"
                                            v-model="userForm.firstName"
                                            type="text"
                                            placeholder="John"
                                            @input.native="scheduleFieldValidation('users_details', 'firstName', $event.target.value, 'userForm')"
                                            @blur="handleFieldBlur('users_details', 'firstName', 'userForm')"
                                        >
                                            <i v-if="fieldIcon('userForm', 'firstName')" slot="suffix" :class="fieldIcon('userForm', 'firstName')"></i>
                                        </el-input>
                                        <p v-if="touched.firstName && validationErrors.firstName" class="field-error">{{ validationErrors.firstName }}</p>
                                    </el-form-item>
                                </el-col>
                                <el-col :xs="24" :sm="12">
                                    <el-form-item label="Last name*">
                                        <el-input
                                            name="lastName"
                                            v-model="userForm.lastName"
                                            type="text"
                                            placeholder="Doe"
                                            @input.native="scheduleFieldValidation('users_details', 'lastName', $event.target.value, 'userForm')"
                                            @blur="handleFieldBlur('users_details', 'lastName', 'userForm')"
                                        >
                                            <i v-if="fieldIcon('userForm', 'lastName')" slot="suffix" :class="fieldIcon('userForm', 'lastName')"></i>
                                        </el-input>
                                        <p v-if="touched.lastName && validationErrors.lastName" class="field-error">{{ validationErrors.lastName }}</p>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                            <el-row :gutter="16">
                                <el-col :xs="24" :sm="12">
                                    <el-form-item label="Phone number">
                                        <el-input
                                            name="phoneNumber"
                                            v-model="userForm.phoneNumber"
                                            type="text"
                                            placeholder="+44750000000"
                                            @input.native="scheduleFieldValidation('users_details', 'phoneNumber', $event.target.value, 'userForm')"
                                        ></el-input>
                                    </el-form-item>
                                </el-col>
                                <el-col :xs="24" :sm="12">
                                    <el-form-item label="Registration code*">
                                        <el-input
                                            name="registration_key"
                                            v-model="userForm.registration_key"
                                            type="text"
                                            placeholder=""
                                            @input.native="scheduleFieldValidation('users_details', 'registration_key', $event.target.value, 'userForm')"
                                            @blur="handleFieldBlur('users_details', 'registration_key', 'userForm')"
                                        >
                                            <i v-if="fieldIcon('userForm', 'registration_key')" slot="suffix" :class="fieldIcon('userForm', 'registration_key')"></i>
                                        </el-input>
                                        <p v-if="touched.registration_key && validationErrors.registration_key" class="field-error">{{ validationErrors.registration_key }}</p>
                                        <!-- Info Text and Link for Registration Code Request -->
                                        <div class="reg-code-help">
                                            <span>Don't have a registration code? </span>
                                            <el-link href="https://pandora.atomic-lab.org/request-api-key/" target="_blank" rel="noopener noreferrer" type="primary">Request one here</el-link>
                                        </div>
                                    </el-form-item>
                                </el-col>
                            </el-row>
                        </el-form>
                    </el-col>
                </el-row>

                <div class="form-actions">
                    <el-button type="primary" :loading="loading.account" @click="registerAccount" :disabled="!isFormValid">
                        Create account
                        <i class="el-icon-arrow-right el-icon-right"></i>
                    </el-button>
                </div>
            </div>

            <div v-if="currentStep == 1" class="form-step step-1">
                <h2 class="steps-container-title">Welcome to PANDORA {{ userForm.firstName }}!</h2>
                <el-row>
                    <el-col :span="24">
                        <p class="welcome_text">
                            <span>Your account is successfully created!</span>
                            <span v-if="assignedAccountType === 1" class="bootstrap-admin-pill">
                                <i class="fa fa-shield" aria-hidden="true"></i> Global Administrator (Initial Instance Account)
                            </span>
                            <br />
                            <br />
                            You can now login to your account and start exploring.
                        </p>
                        <div v-if="issuedRecoveryKey" class="issued-recovery-box">
                            <div class="issued-recovery-title">Save your Personal Password Recovery Key</div>
                            <p class="issued-recovery-desc">
                                Because you registered with an invite or instance code, PANDORA issued a unique 32-character secret key exclusively for your account password recovery:
                            </p>
                            <div class="issued-recovery-code-row">
                                <code class="issued-recovery-code">{{ issuedRecoveryKey }}</code>
                                <el-button size="mini" type="primary" plain icon="el-icon-document-copy" @click="copyIssuedRecoveryKey">Copy</el-button>
                            </div>
                        </div>
                    </el-col>
                </el-row>
                <div class="form-actions" style="margin-top: 25px">
                    <el-button type="primary" :loading="loading.account" @click="userLogin">
                        LOGIN
                        <i class="el-icon-arrow-right el-icon-right"></i>
                    </el-button>
                </div>
            </div>
        </div>
    </div>
</template>
<script>
import axios from "axios";
import { validateUsername, validateEmail, validatePassword } from "@/utils/validate";
import { userRegister, checkDatabaseAvailability } from "@/api/backend";
import { mapGetters } from "vuex";

import freeEmailDomains from "free-email-domains";

// Module-level Set: O(1) lookup and zero Vue reactive observation overhead
const FREE_EMAIL_DOMAINS = new Set(
    (Array.isArray(freeEmailDomains) ? freeEmailDomains : []).map(function (domain) {
        return String(domain).toLowerCase();
    })
);

const REQUIRED_FIELDS = ["username", "email", "password", "firstName", "lastName", "registration_key"];

export default {
    name: "Private",
    props: {
        step: {
            default: 0,
            type: Number,
        },
    },
    computed: {
        ...mapGetters(["packageVersion", "packageEnviroment"]),
        isFormValid() {
            const formValidation = this.validation.userForm;
            return REQUIRED_FIELDS.every(function (field) {
                return formValidation[field] === "valid";
            });
        }
    },
    data() {
        return {
            currentStep: 0,
            issuedRecoveryKey: "",
            assignedAccountType: 2,
            validation: {
                userForm: {
                    username: "",
                    email: "",
                    password: "",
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
                firstName: false,
                lastName: false,
                phoneNumber: false,
                registration_key: false,
            },
            validationErrors: {
                username: "",
                email: "",
                password: "",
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
            passwordType: "password",
        };
    },
    created() {
        this._fieldTimers = {};
        this._fieldSeq = {};
        this._fieldCancelSources = {};

        this.userForm.packageVersion = this.packageVersion;
        this.userForm.packageEnviroment = this.packageEnviroment;
        if (this.step !== 0) {
            if (this.navigateToStep(this.step) === false) {
                this.navigateToStep(0);
            }
        }
    },
    mounted() {
        console.log("mounted: register - Private");
    },
    beforeDestroy() {
        if (this._fieldTimers) {
            const timerKeys = Object.keys(this._fieldTimers);
            for (let i = 0; i < timerKeys.length; i++) {
                clearTimeout(this._fieldTimers[timerKeys[i]]);
            }
            this._fieldTimers = {};
        }
        if (this._fieldCancelSources) {
            const cancelKeys = Object.keys(this._fieldCancelSources);
            for (let i = 0; i < cancelKeys.length; i++) {
                const src = this._fieldCancelSources[cancelKeys[i]];
                if (src && typeof src.cancel === "function") {
                    src.cancel("Component destroyed");
                }
            }
            this._fieldCancelSources = {};
        }
    },
    methods: {
        fieldIcon(formName, field) {
            const state = this.validation[formName] ? this.validation[formName][field] : "";
            if (state === "validating") {
                return "el-input__icon el-icon-loading";
            }
            if (state === "valid") {
                return "el-input__icon el-icon-success";
            }
            if (state === "invalid" && this.touched[field]) {
                return "el-input__icon el-icon-error";
            }
            return "";
        },
        setFieldState(formName, field, state, errorMsg) {
            this.validation[formName][field] = state;
            this.validationErrors[field] = errorMsg || "";
        },
        cancelFieldRequest(field) {
            if (this._fieldCancelSources && this._fieldCancelSources[field]) {
                this._fieldCancelSources[field].cancel("Superseded by newer input");
                delete this._fieldCancelSources[field];
            }
        },
        handleFieldBlur(validationTable, validationField, formName) {
            this.touched[validationField] = true;
            if (this._fieldTimers && this._fieldTimers[validationField]) {
                clearTimeout(this._fieldTimers[validationField]);
                delete this._fieldTimers[validationField];
                this.checkFieldAvailability(validationTable, validationField, this.userForm[validationField], formName);
            } else if (this.validation[formName][validationField] === "") {
                this.checkFieldAvailability(validationTable, validationField, this.userForm[validationField], formName);
            }
        },
        scheduleFieldValidation(validationTable, validationField, rawValue, formName) {
            this.touched[validationField] = true;
            if (this._fieldTimers && this._fieldTimers[validationField]) {
                clearTimeout(this._fieldTimers[validationField]);
            }
            const delay = validationField === "registration_key" ? 400 : 250;
            this._fieldTimers[validationField] = setTimeout(() => {
                delete this._fieldTimers[validationField];
                this.checkFieldAvailability(validationTable, validationField, rawValue, formName);
            }, delay);
        },
        navigateToStep(step) {
            console.log("navigateToStep :" + step);
            if (step > 0) {
                if (this.isFormValid) {
                    this.currentStep = step;
                    this.$router.push({
                        path: "/authenticate/?action=register&usertype=private&step=" + step,
                    });
                } else {
                    return false;
                }
            } else {
                this.currentStep = step;
                this.$router.push({
                    path: "/authenticate/?action=register&usertype=private&step=" + step,
                });
            }
        },
        showPassword() {
            this.passwordType = this.passwordType === "password" ? "text" : "password";
        },
        copyIssuedRecoveryKey() {
            if (!this.issuedRecoveryKey) {
                return;
            }
            if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                navigator.clipboard.writeText(this.issuedRecoveryKey).then(() => {
                    this.$message.success("Personal recovery key copied to clipboard.");
                });
            } else {
                var ta = document.createElement("textarea");
                ta.value = this.issuedRecoveryKey;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                document.body.removeChild(ta);
                this.$message.success("Personal recovery key copied to clipboard.");
            }
        },
        registerAccount() {
            this.loading.account = true;
            userRegister(this.userForm)
                .then((response) => {
                    console.log("registerAccount");
                    console.log(response);
                    if (response && response.data && response.data.success === true) {
                        this.issuedRecoveryKey = response.data.recovery_key || "";
                        this.assignedAccountType = parseInt(response.data.account_type, 10) || 2;
                        this.navigateToStep(1);
                    } else {
                        this.$message({
                            message: "Cannot create account. Please try with different username or try again later.",
                            type: "error",
                            duration: 5000,
                            showClose: true,
                        });
                        console.log(response && response.data);
                    }
                    this.loading.account = false;
                })
                .catch((error) => {
                    console.log(error);
                    this.$message({
                        message: "Cannot create account. This error is reported, please try again later.",
                        type: "error",
                        duration: 5000,
                        showClose: true,
                    });
                    this.loading.account = false;
                });
        },
        userLogin() {
            this.loading.account = true;
            this.$store
                .dispatch("userLogin", this.userForm)
                .then((status) => {
                    this.loading.account = false;
                    if (status === true) {
                        this.$router.push({
                            path: "/",
                        });
                    } else {
                        this.$message({
                            message: this.$te("views.authenticate.components.Login.login_error")
                                ? this.$t("views.authenticate.components.Login.login_error")
                                : "Unable to sign in automatically. Please sign in from the login page.",
                            type: "error",
                            duration: 3500,
                            showClose: true,
                        });
                    }
                })
                .catch((error) => {
                    console.log(error);
                    this.loading.account = false;
                    this.$message({
                        message: this.$te("views.authenticate.components.Login.login_error")
                            ? this.$t("views.authenticate.components.Login.login_error")
                            : "Unable to sign in automatically. Please sign in from the login page.",
                        type: "error",
                        duration: 3500,
                        showClose: true,
                    });
                });
        },
        /** Per-field validation and backend availability check (fail-closed) */
        checkFieldAvailability(validationTable, validationField, rawValue, formName) {
            const validationValue = typeof rawValue === "string" ? rawValue : "";
            const trimmedValue = validationValue.trim();

            this.cancelFieldRequest(validationField);

            // Optional phone field
            if (validationField === "phoneNumber") {
                this.setFieldState(formName, validationField, trimmedValue.length >= 2 ? "valid" : "", "");
                return;
            }

            // Checking if a required string is blank, null, undefined or shorter than 2 characters:
            if (!trimmedValue || trimmedValue.length < 2) {
                this.setFieldState(formName, validationField, "invalid", "Must be at least 2 characters.");
                return;
            }

            // Validate some fields separately
            if (validationField === "username") {
                if (validateUsername(validationValue) === false) {
                    this.setFieldState(
                        formName,
                        validationField,
                        "invalid",
                        "Only letters, numbers, '_', '.', and '-' are allowed."
                    );
                    return;
                }
            } else if (validationField === "email") {
                const atIndex = trimmedValue.indexOf("@");
                const emailDomain = atIndex !== -1 ? trimmedValue.substring(atIndex + 1).toLowerCase() : "";

                if (validateEmail(trimmedValue) === false) {
                    this.setFieldState(formName, validationField, "invalid", "Please enter a valid email address.");
                    return;
                }
                if (FREE_EMAIL_DOMAINS.has(emailDomain)) {
                    this.setFieldState(
                        formName,
                        validationField,
                        "invalid",
                        "Please use an institutional or company email address."
                    );
                    return;
                }
            } else if (validationField === "password") {
                if (validatePassword(validationValue) === false) {
                    this.setFieldState(formName, validationField, "invalid", "Password must be at least 8 characters.");
                } else {
                    this.setFieldState(formName, validationField, "valid", "");
                }
                return;
            } else if (validationField === "firstName" || validationField === "lastName") {
                this.setFieldState(formName, validationField, "valid", "");
                return;
            } else if (validationField === "registration_key") {
                // Backend System::checkRegistrationKey validates both invite codes (incl. "atomiclab")
                // and 32-char MD5 API keys against pandora.atomic-lab.org
                if (trimmedValue.length < 6 || /\s/.test(trimmedValue)) {
                    this.setFieldState(formName, validationField, "invalid", "Please enter a valid registration code.");
                    return;
                }
            }

            const valueToCheck = validationField === "email" || validationField === "registration_key" ? trimmedValue : validationValue;
            const nextSeq = (this._fieldSeq[validationField] || 0) + 1;
            this._fieldSeq[validationField] = nextSeq;
            const cancelSource = axios.CancelToken.source();
            this._fieldCancelSources[validationField] = cancelSource;

            this.setFieldState(formName, validationField, "validating", "");

            checkDatabaseAvailability(validationTable, validationField, valueToCheck, {
                cancelToken: cancelSource.token,
                silentError: true,
            })
                .then((response) => {
                    if (this._fieldSeq[validationField] !== nextSeq) {
                        return;
                    }
                    const data = response && response.data ? response.data : null;
                    // Fail-closed: only mark valid when API explicitly returns success === true && message === true
                    if (data && data.success === true && data.message === true) {
                        this.setFieldState(formName, validationField, "valid", "");
                    } else if (data && data.success === true && data.message === false) {
                        let takenMsg = "This value is not available.";
                        if (validationField === "username") {
                            takenMsg = "This username is already taken.";
                        } else if (validationField === "email") {
                            takenMsg = "This email address is already registered.";
                        } else if (validationField === "registration_key") {
                            takenMsg = "Invalid registration code.";
                        }
                        this.setFieldState(formName, validationField, "invalid", takenMsg);
                    } else {
                        this.setFieldState(
                            formName,
                            validationField,
                            "invalid",
                            "Unable to verify availability. Please try again."
                        );
                    }
                })
                .catch((error) => {
                    if (axios.isCancel(error) || this._fieldSeq[validationField] !== nextSeq) {
                        return;
                    }
                    console.log(error);
                    this.setFieldState(
                        formName,
                        validationField,
                        "invalid",
                        "Unable to verify availability. Please try again."
                    );
                });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.register-private-container {
    width: 100%;

    /deep/ .el-icon-error {
        color: #f56c6c;
    }

    /deep/ .el-icon-success {
        color: #35224a;
    }

    .steps {
        width: 100%;
        margin-bottom: 12px;

        /deep/ .el-step__icon-inner {
            font-size: 36px !important;
        }
    }

    .welcome_text {
        font-size: 16px;
        color: #333;
        text-align: center;
    }

    .bootstrap-admin-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-top: 8px;
        padding: 4px 10px;
        border-radius: 999px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        color: #1d4ed8;
        font-size: 12.5px;
        font-weight: 600;
    }

    .issued-recovery-box {
        margin: 14px auto 0;
        max-width: 520px;
        padding: 12px 14px;
        border-radius: 10px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        text-align: left;

        .issued-recovery-title {
            font-size: 13px;
            font-weight: 700;
            color: #0f172a;
            margin-bottom: 4px;
        }

        .issued-recovery-desc {
            margin: 0 0 8px;
            font-size: 12px;
            line-height: 1.45;
            color: #475569;
        }

        .issued-recovery-code-row {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
        }

        .issued-recovery-code {
            flex: 1 1 auto;
            padding: 6px 10px;
            border-radius: 6px;
            background: #0f172a;
            color: #38bdf8;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 12.5px;
            word-break: break-all;
        }
    }

    .form-container {
        width: 100%;
        overflow: visible;

        .box-card {
            margin: 0 auto;
            .box-card-item {
                &:not(:first-child) {
                    padding-top: 24px;
                }
            }
        }

        .steps-container-title {
            font-size: 24px;
            font-weight: normal;
            line-height: 1.2;
            letter-spacing: -0.5px;
            text-align: center;
        }

        .password-input-wrap {
            position: relative;

            /deep/ .el-input__inner {
                padding-right: 38px;
            }
        }

        .show-pwd {
            position: absolute;
            right: 8px;
            top: 50%;
            transform: translateY(-50%);
            font-size: 16px;
            color: #606266;
            background: transparent;
            border: 0;
            cursor: pointer;
            line-height: 1;
            padding: 6px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 4px;

            &:hover {
                color: #303133;
            }

            &:focus {
                outline: 2px solid #409eff;
                outline-offset: 1px;
            }
        }

        .reg-code-help {
            margin-top: 6px;
            font-size: 12px;
            line-height: 1.4;
        }

        .form-actions {
            display: flex;
            justify-content: flex-end;
            margin-top: 16px;
        }

        .tos-info {
            margin-top: 15px;
            margin-bottom: 15px;
            border-top: 1px solid #eee;
            border-bottom: 1px solid #eee;
            span {
                line-height: 14px;
                font-size: 12px;
                color: #333333;
            }
        }

        /deep/ .el-form-item {
            margin-bottom: 12px;
        }

        /deep/ .el-form-item__label {
            padding: 0;
            line-height: 24px;
            float: none;
            display: block;
            text-align: left;
        }

        .note {
            padding: 0;
            margin-bottom: 0;
            line-height: 18px;
            margin-top: 4px;
            color: #606266;
            font-size: 12px;
        }

        .field-error {
            padding: 0;
            margin-bottom: 0;
            line-height: 18px;
            margin-top: 4px;
            color: #f56c6c;
            font-size: 12px;
        }
    }
}

@media (max-width: 767px) {
    .register-private-container {
        .steps /deep/ .el-step__icon-inner {
            font-size: 24px !important;
        }

        .form-container .form-actions {
            .el-button {
                width: 100%;
            }
        }
    }
}
</style>
