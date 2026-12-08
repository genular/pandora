<template>
    <div class="login-tab-container">
        <el-row>
            <el-col>
                <el-form class="login-tab-form" autoComplete="on" :model="loginForm" :rules="loginRules" ref="loginForm" label-position="left">
                    <el-form-item prop="username">
                        <el-input
                            name="username"
                            type="text"
                            @keyup.enter.native="handleLogin"
                            v-model="loginForm.username"
                            autoComplete="on"
                            :placeholder="$t('views.authenticate.components.Login.username')"
                        />
                    </el-form-item>
                    <el-form-item prop="password">
                        <div class="password-input-wrap">
                            <el-input
                                name="password"
                                :type="passwordType"
                                @keyup.enter.native="handleLogin"
                                v-model="loginForm.password"
                                autoComplete="on"
                                :placeholder="$t('views.authenticate.components.Login.password')"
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
                    
                    <el-row>
                        <el-col :span="24">
                            <el-button style="float: right" round @click.prevent.stop="navigateTo('reset')">
                                {{ $t("views.authenticate.components.Login.reset_password") }}
                            </el-button>
                        </el-col>
                    </el-row>
                    
                    <el-row>
                        <el-col :span="24">
                            <el-button type="primary" class="button-login" :loading="loadingWizard" @click.native.prevent="handleLogin">
                                {{ $t("views.authenticate.components.Login.sign_in") }}
                            </el-button>
                        </el-col>
                    </el-row>
                </el-form>
                <el-row class="bottom-info">
                    <el-col :span="24" class="info-button">
                        <el-button plain round @click.prevent.stop="navigateTo('register&usertype=private&step=0')">
                            {{ $t("views.authenticate.components.Login.sign_up") }}
                        </el-button>
                    </el-col>
                </el-row>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import { isValidUsername, isValidPassword } from "@/utils/validate/forms";
import { getSafeRedirect } from "@/utils/viewState";

export default {
    name: "Login",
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
                        validator: isValidUsername,
                    },
                ],
                password: [
                    {
                        required: true,
                        trigger: "blur",
                        validator: isValidPassword,
                    },
                ],
            },
            passwordType: "password",
            loadingWizard: false,
        };
    },
    mounted() {
        if (this.$config.name === "development") {
            console.log(this.$config);
        }
        if (this.$config.name === "development" || this.$config.isDemoServer) {
            this.loginForm.username = "demouser";
            this.loginForm.password = "demouser";
        }
    },
    methods: {
        navigateTo(action) {
            if (!this.$config.isDemoServer) {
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
                this.$router.push({
                    path: "/authenticate/",
                    query: query,
                });
            } else {
                this.$message({
                    type: "warning",
                    message: this.$t("globals.demo_server.function_disabled"),
                });
            }
        },
        showPassword() {
            this.passwordType = this.passwordType === "password" ? "text" : "password";
        },

        handleLogin() {
            this.$refs.loginForm.validate((valid) => {
                if (valid) {
                    this.loadingWizard = true;
                    this.$store
                        .dispatch("userLogin", this.loginForm)
                        .then((status) => {
                            this.loadingWizard = false;
                            if (status === true) {
                                var safeTarget = getSafeRedirect(this.$route && this.$route.query ? this.$route.query.redirect : "");
                                this.$router.push(safeTarget || "/");
                            } else {
                                console.log("Cannot login user!");
                            }
                        })
                        .catch((error) => {
                            console.log(error);
                            this.loadingWizard = false;
                            this.$message({
                                message: this.$t("views.authenticate.components.Login.login_error"),
                                type: "error",
                                duration: 2500,
                                showClose: true,
                            });
                        });
                } else {
                    return false;
                }
            });
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss">
.login-tab-container {
    width: 400px;
    max-width: 100%;
    min-width: 0;

    @media only screen and (max-width: 767px) {
        width: 100%;
        min-width: 0;
    }

    .login-tab-form {
        padding: 20px 18px 14px;

        .button-login {
            width: 100%;
            margin-top: 15px;
            margin-bottom: 0;
            margin-left: 0;
            margin-right: 0;
            height: 60px;
            font-size: 18px;
        }
    }
    .bottom-info {
        vertical-align: middle;
        padding: 0 18px 18px;
        .info-text {
            text-align: left;
            height: 40px;
            line-height: 40px;
            color: #ffffff;
        }
        .info-button {
            text-align: right;
            min-height: 40px;
            line-height: 40px;
        }
    }
    .el-form-item {
        margin-bottom: 24px;
    }

    .el-form-item__error {
        padding-left: 5px;
    }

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

    @media only screen and (max-width: 767px) {
        .login-tab-form {
            padding: 16px 14px 12px;

            .button-login {
                height: 48px;
                font-size: 16px;
            }
        }

        .bottom-info {
            padding: 0 14px 14px;
        }
    }
}
</style>
