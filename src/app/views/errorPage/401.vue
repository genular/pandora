<template>
    <div class="errPage-wrapper">
        <div class="errPage-container">
            <el-button @click="back" icon="el-icon-arrow-left" class="pan-back-btn">{{ $t("globals.common.back") }}</el-button>
            <el-row :gutter="24" class="errPage-row">
                <el-col :xs="24" :sm="12" class="errPage-text">
                    <h1 class="text-jumbo text-ginormous">{{ $t("views.errorPage.page401.oops") }}</h1>
                    <p class="errPage-subtitle">{{ $t("views.errorPage.page401.subtitle") }}</p>
                </el-col>
                <el-col :xs="24" :sm="12" class="errPage-media">
                    <img :src="errGif" class="errPage-gif" :alt="$t('views.errorPage.page401.image_alt')">
                </el-col>
            </el-row>
            <el-dialog :title="$t('views.errorPage.page401.dialog_title')" :visible.sync="dialogVisible">
                <img class="pan-img" :src="ewizardClap">
            </el-dialog>
        </div>
    </div>
</template>
<script>
import errGif from "@/assets/401_images/401.gif";

export default {
    name: "page401",
    data() {
        return {
            errGif: errGif + "?" + +new Date(),
            ewizardClap:
                "https://wpimg.wallstcn.com/007ef517-bafd-4066-aae4-6883632d9646",
            dialogVisible: false
        };
    },
    methods: {
        back() {
            if (this.$route.query.noGoBack) {
                this.$router.push({
                    path: "/dashboard"
                });
            } else {
                this.$router.go(-1);
            }
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.errPage-wrapper {
    width: 100%;
    min-height: 100%;
    height: 100%;
    background-color: #ffffff;
    overflow-y: auto;
    padding: 40px 20px;
    box-sizing: border-box;
}

.errPage-container {
    width: 100%;
    max-width: 800px;
    margin: 0 auto;
    box-sizing: border-box;

    .errPage-row {
        margin-top: 24px;
    }

    .errPage-media {
        text-align: center;
    }

    .errPage-gif {
        max-width: 100%;
        width: 313px;
        height: auto;
    }

    .errPage-subtitle {
        font-size: 16px;
        color: #606266;
        margin-top: 12px;
    }

    .pan-back-btn {
        background: #008489;
        color: #fff;
        border-color: #008489;
    }
    .pan-gif {
        margin: 0 auto;
        display: block;
    }
    .pan-img {
        display: block;
        margin: 0 auto;
        max-width: 100%;
        height: auto;
    }
    .text-jumbo {
        font-size: 56px;
        font-weight: 700;
        color: #484848;
        margin: 16px 0 8px;
    }
    .list-unstyled {
        font-size: 14px;
        li {
            padding-bottom: 5px;
        }
        a {
            color: #008489;
            text-decoration: none;
            &:hover {
                text-decoration: underline;
            }
        }
    }
}

@media (max-width: 767px) {
    .errPage-wrapper {
        padding: 20px 14px;
    }

    .errPage-container {
        margin: 0 auto;

        .errPage-text {
            text-align: center;
            margin-bottom: 16px;
        }

        .text-jumbo {
            font-size: 40px;
        }
    }
}
</style>
