<template>
    <div class="register-tab-container">
        <div class="title">New user registration</div>
        <el-row class="register-options-container" :gutter="20" v-if="registrationType == null">
            <el-col :xs="24" :sm="12">
                <div class="register-options-user" @click.prevent.stop="navigateTo('private')">
                    <i class="fa fa-user" aria-hidden="true"></i>
                    <div>Join as private user</div>
                </div>
            </el-col>
            <el-col :xs="24" :sm="12">
                <div class="register-options-oganization" @click.prevent.stop="navigateTo('organization')">
                    <i class="fa fa-building" aria-hidden="true"></i>
                    <div>Join as Organization</div>
                </div>
            </el-col>
        </el-row>
        <div class="steps-container">
            <private :step="step" v-if="registrationType == 'private'"></private>
            <organization :step="step" v-if="registrationType == 'organization'"></organization>
        </div>
    </div>
</template>
<script>
import { Private, Organization } from "./components";
export default {
    name: "Register",
    props: {
        action: {
            default: "register",
            type: String,
        },
        usertype: {
            default: "",
            type: String,
        },
        step: {
            default: 0,
            type: Number,
        },
    },
    components: {
        Private,
        Organization,
    },
    data() {
        return {
            registrationType: null,
        };
    },
    created() {
        if (this.usertype !== "") {
            this.registrationType = this.usertype;
        }
    },
    methods: {
        navigateTo(usertype) {
            this.$router.push({
                path: "/authenticate/?action=" + this.action + "&usertype=" + usertype + "&step=0",
            });
            this.registrationType = usertype;
        },
    },
};
</script>
<style rel="stylesheet/scss" lang="scss">
@import "~scss_vars";
.register-tab-container {
    padding: 25px;
    width: 820px;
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
        margin-top: 4px;
        margin-bottom: 0;
        font-size: 15px;
    }
    .register-options-container {
        text-align: center;
        margin-top: 24px;
        .register-options-user,
        .register-options-oganization {
            cursor: pointer;
            padding: 20px 12px;
            border: 1px solid #e4e7ed;
            border-radius: 6px;
            margin-bottom: 16px;
            transition: background-color 0.2s ease, border-color 0.2s ease;

            &:hover {
                background-color: #f5f6fb;
                border-color: $ui-background;
            }

            div {
                margin-top: 12px;
                font-size: 20px;
            }
        }
        i {
            font-size: 60px;
            margin-top: 8px;
        }
    }
    .steps-container {
        margin-top: 20px;
        margin-bottom: 8px;
    }
}

@media (max-width: 900px) {
    .register-tab-container {
        width: 100%;
    }
}

@media (max-width: 767px) {
    .register-tab-container {
        padding: 16px 14px;

        .title {
            font-size: 22px;
        }

        .register-options-container {
            margin-top: 16px;

            .register-options-user div,
            .register-options-oganization div {
                font-size: 16px;
            }

            i {
                font-size: 44px;
            }
        }
    }
}
</style>
