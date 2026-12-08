<template>
    <div class="dashboard-inner-container">
        <div class=" clearfix">
            <div class="info-container">
                <span class="display_name">{{user_username}}</span>
                <span style="font-size:20px;padding-top:20px;display:inline-block;">inner : dashboard</span>
            </div>
        </div>
        <div>
            <img class="emptyGif" :src="emptyGif">
        </div>
    </div>
</template>

<script>
import { mapGetters } from "vuex";

export default {
    name: "dashboard-editor",
    data() {
        return {
            emptyGif:
                "https://wpimg.wallstcn.com/0e03b7da-db9e-4819-ba10-9016ddfdaed3"
        };
    },
    computed: {
        ...mapGetters(["user_username", "user_roles"])
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
@import "~scss_vars";
.emptyGif {
    display: block;
    width: 45%;
    max-width: 360px;
    margin: 0 auto;
}

.dashboard-inner-container {
    background-color: $ui-icon-inactive;
    padding: 36px 24px;
    .pan-info-roles {
        font-size: 12px;
        font-weight: 700;
        color: #333;
        display: block;
    }
    .info-container {
        position: relative;
        margin-left: 120px;
        min-height: 120px;
        padding-top: 16px;
        .display_name {
            display: block;
            font-size: 40px;
            line-height: 1.2;
            color: #212121;
            word-break: break-word;
        }
    }
}

@media (max-width: 767px) {
    .emptyGif {
        width: 85%;
    }

    .dashboard-inner-container {
        padding: 20px 14px;

        .info-container {
            margin-left: 0;
            text-align: center;
            min-height: auto;

            .display_name {
                font-size: 28px;
            }
        }
    }
}
</style>
