<template>
    <div class="register-tab-container">
        <div class="title">{{ $t("views.authenticate.components.Register.title") }}</div>
        <div class="steps-container">
            <private :step="step" v-if="registrationType === 'private'"></private>
        </div>
    </div>
</template>
<script>
import { Private } from "./components";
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
    },
    data() {
        return {
            registrationType: "private",
        };
    },
    watch: {
        usertype: {
            immediate: true,
            handler(newVal) {
                // Organization registration is hidden until implemented; default cleanly to private
                this.registrationType = newVal === "private" || !newVal ? "private" : "private";
            },
        },
    },
    methods: {
        navigateTo: function (usertype) {
            var targetType = usertype === "private" ? "private" : "private";
            this.$router.push({
                path: "/authenticate/?action=" + this.action + "&usertype=" + targetType + "&step=0",
            });
            this.registrationType = targetType;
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
