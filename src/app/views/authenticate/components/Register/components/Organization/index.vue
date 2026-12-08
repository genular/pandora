<template>
    <div class="register-organization-placeholder">
        <el-alert
            title="Organization registration is coming soon"
            description="Please create a personal account using your institutional email address instead."
            type="info"
            :closable="false"
            show-icon
        ></el-alert>
        <div class="placeholder-actions">
            <el-button type="primary" @click="goToPrivate">Continue with personal account</el-button>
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
