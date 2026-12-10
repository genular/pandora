<template>
    <div class="http404-wrapper">
        <div class="wscn-http404">
            <div class="pic-404">
                <img class="pic-404__parent" :src="img_404" alt="404">
            </div>
            <div class="bullshit">
                <div class="bullshit__oops">{{ $t("views.errorPage.page404.oops") }}</div>
                <div class="bullshit__headline">{{ message }}</div>
                <el-button type="danger" @click.native.prevent="handle404Refresh" class="bullshit__btn">{{ $t("views.errorPage.page404.reinitialize") }}</el-button>
            </div>
        </div>
    </div>
</template>
<script>
import img_404 from '@/assets/404_images/404.png'

export default {
    name: 'page404',
    data() {
        return {
            img_404
        }
    },
    methods: {
        handle404Refresh() {
            window.top.location.href = window.location.origin
            window.close()
        }
    },
    computed: {
        message: function () {
            return this.$t("views.errorPage.page404.headline");
        }
    }
}
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.http404-wrapper {
    width: 100%;
    min-height: 100%;
    height: 100%;
    background-color: #ffffff;
    overflow-y: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
    box-sizing: border-box;
}

.wscn-http404 {
    position: relative;
    width: 100%;
    max-width: 980px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 32px;

    .pic-404 {
        position: relative;
        flex: 1 1 320px;
        max-width: 540px;
        overflow: hidden;
        &__parent {
            display: block;
            width: 100%;
            height: auto;
        }
    }
    .bullshit {
        position: relative;
        flex: 1 1 260px;
        max-width: 340px;
        overflow: hidden;

        &__oops {
            font-size: 36px;
            font-weight: bold;
            line-height: 1.2;
            color: #1482f0;
            opacity: 0;
            margin-bottom: 14px;
            animation-name: slideUp;
            animation-duration: 0.5s;
            animation-fill-mode: forwards;
        }
        &__headline {
            font-size: 20px;
            line-height: 1.4;
            color: #1482f0;
            opacity: 0;
            margin-bottom: 20px;
            animation-name: slideUp;
            animation-duration: 0.5s;
            animation-delay: 0.1s;
            animation-fill-mode: forwards;
        }
        @keyframes slideUp {
            0% {
                transform: translateY(40px);
                opacity: 0;
            }
            100% {
                transform: translateY(0);
                opacity: 1;
            }
        }
    }
}

@media (max-width: 767px) {
    .wscn-http404 {
        gap: 20px;

        .bullshit {
            text-align: center;

            &__oops {
                font-size: 28px;
            }

            &__headline {
                font-size: 16px;
            }

            &__btn {
                width: 100%;
            }
        }
    }
}
</style>
