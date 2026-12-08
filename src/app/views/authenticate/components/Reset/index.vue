<template>
    <div class="reset-tab-container">
        <div class="title">{{ tOr("views.authenticate.components.Reset.title", "Reset password") }}</div>
        <div class="lead">{{ tOr("views.authenticate.components.Reset.description", "Please enter your Email and Registration Key.") }}</div>
        <el-row>
            <el-col>
                <el-form class="reset-tab-form" autoComplete="on" :model="resetForm" :rules="resetRules" ref="resetForm" label-position="left">
                    <el-form-item prop="email">
                        <el-input
                            name="email"
                            type="email"
                            @keyup.enter.native="resetPassword"
                            v-model="resetForm.email"
                            autoComplete="on"
                            :placeholder="tOr('views.authenticate.components.Reset.email', 'email@example.com')"
                        />
                    </el-form-item>
                    <el-form-item prop="password">
                        <div class="password-input-wrap">
                            <el-input
                                name="password"
                                :type="passwordType"
                                @keyup.enter.native="resetPassword"
                                v-model="resetForm.password"
                                autoComplete="new-password"
                                :placeholder="tOr('views.authenticate.components.Reset.password', 'Your new password')"
                            />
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
                    </el-form-item>
                    <el-form-item prop="registration_key">
                        <el-input
                            name="registration_key"
                            type="text"
                            @keyup.enter.native="resetPassword"
                            v-model="resetForm.registration_key"
                            autoComplete="on"
                            :placeholder="tOr('views.authenticate.components.Reset.registration_key', 'Your existing registration key')"
                        />
                        <!-- Info Text and Link for Registration Code Request -->
                        <div class="reg-code-help">
                            <span>Forgot registration code? </span>
                            <el-link href="https://pandora.atomic-lab.org/request-api-key/" target="_blank" rel="noopener noreferrer" type="primary">Retrieve it here</el-link>
                        </div>
                    </el-form-item>
                    <el-row>
                        <el-col :span="24">
                            <el-button type="primary" class="button-reset" :loading="loadingWizard" @click.prevent="resetPassword">
                                {{ tOr("views.authenticate.components.Reset.reset_button", "Reset password") }}
                            </el-button>
                        </el-col>
                    </el-row>
                </el-form>
            </el-col>
        </el-row>
    </div>
</template>

<script>
import { isValidEmail, isValidPassword } from "@/utils/validate/forms";

function isValidRegistrationKey(rule, value, cb) {
    if (typeof value !== "string" || value.trim().length === 0) {
        cb(new Error("Please enter your registration key."));
    } else {
        cb();
    }
}

export default {
    name: "Reset",
    props: {
        action: {
            default: "reset",
            type: String,
        },
    },
    data() {
        return {
            resetForm: {
                email: "",
                password: "",
                registration_key: "",
            },
            resetRules: {
                email: [
                    { required: true, trigger: "blur", validator: isValidEmail },
                ],
                password: [
                    { required: true, trigger: "blur", validator: isValidPassword },
                ],
                registration_key: [
                    { required: true, trigger: "blur", validator: isValidRegistrationKey },
                ],
            },
            passwordType: "password",
            loadingWizard: false,
            redirectTimer: null,
        };
    },
    mounted() {
        console.log("reset-tab-container");
    },
    beforeDestroy() {
        if (this.redirectTimer) {
            clearTimeout(this.redirectTimer);
            this.redirectTimer = null;
        }
    },
    methods: {
        tOr(key, fallback) {
            return this.$te && this.$te(key) ? this.$t(key) : fallback;
        },
        showPassword() {
            this.passwordType = this.passwordType === "password" ? "text" : "password";
        },
        resetPassword() {
            if (!this.$refs.resetForm) {
                return;
            }
            this.$refs.resetForm.validate((valid) => {
                if (valid) {
                    this.loadingWizard = true;
                    const payload = {
                        email: this.resetForm.email.trim(),
                        password: this.resetForm.password,
                        registration_key: this.resetForm.registration_key.trim(),
                    };
                    this.$store
                        .dispatch("userPasswordReset", payload)
                        .then((response) => {
                            this.loadingWizard = false;

                            // Check if backend responded with success
                            if (response && response.success === true) {
                                // Display success message
                                this.$message({
                                    type: "success",
                                    message: this.tOr(
                                        "views.authenticate.components.Reset.success_message",
                                        "Password reset successful! Redirecting to login..."
                                    ),
                                    duration: 3000 // 3 seconds
                                });

                                // Redirect to login after 3 seconds
                                this.redirectTimer = setTimeout(() => {
                                    this.$router.push({ path: "/authenticate/?action=login" });
                                }, 3000);

                            } else {
                                // Show an error message if not successful
                                this.$message({
                                    type: "error",
                                    message:
                                        (response && response.message) ||
                                        this.tOr("views.authenticate.components.Reset.error_message", "Password reset failed."),
                                });
                            }
                        })
                        .catch((error) => {
                            this.loadingWizard = false;
                            console.log(error);
                            // Show a generic error message
                            this.$message({
                                type: "error",
                                message: this.tOr(
                                    "views.authenticate.components.Reset.error_message",
                                    "An unexpected error occurred."
                                ),
                            });
                        });
                } else {
                    // Form validation failed
                    return false;
                }
            });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss">
.reset-tab-container {
    padding: 25px;
    width: 480px;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;

    .title {
        margin-top: 0;
        margin-bottom: 0;
        padding-right: 32px;
        font-size: 30px;
        font-weight: normal;
        line-height: 1.2;
        letter-spacing: -0.5px;
    }
    .lead {
        margin-top: 6px;
        margin-bottom: 0;
        font-size: 15px;
        color: #606266;
    }
    .reset-tab-form {
        padding: 15px 0 0;

        .password-input-wrap {
            position: relative;

            .el-input__inner {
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
            color: #606266;
        }

        .button-reset {
            width: 100%;
            margin-top: 12px;
            margin-bottom: 0;
            margin-left: 0;
            margin-right: 0;
            height: 52px;
            font-size: 16px;
        }
    }
}

@media (max-width: 767px) {
    .reset-tab-container {
        width: 100%;
        padding: 16px 14px;

        .title {
            font-size: 22px;
        }

        .lead {
            font-size: 14px;
        }

        .reset-tab-form .button-reset {
            height: 46px;
            font-size: 15px;
        }
    }
}
</style>
