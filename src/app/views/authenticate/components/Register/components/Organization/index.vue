<template>
    <div class="register-organization-placeholder">
        <el-alert
            :title="$t('views.authenticate.components.Register.components.Organization.coming_soon_title')"
            :description="$t('views.authenticate.components.Register.components.Organization.coming_soon_description')"
            type="info"
            :closable="false"
            show-icon
        ></el-alert>
        <div class="placeholder-actions">
            <el-button type="primary" @click="goToPrivate">{{ $t("views.authenticate.components.Register.components.Organization.continue_personal") }}</el-button>
        </div>
    </div>
</template>
<script>
export default {
    name: "Organization",
    props: {
        step: {
            default: 0,
            type: Number
        }
    },
    methods: {
        goToPrivate() {
            this.$router.push({
                path: "/authenticate/?action=register&usertype=private&step=0"
            });
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.register-organization-placeholder {
    padding: 16px 0;

    .placeholder-actions {
        margin-top: 16px;
        text-align: right;
    }
}
</style>
