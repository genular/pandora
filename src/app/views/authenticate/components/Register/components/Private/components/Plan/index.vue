<template>
    <div>
        <el-col :span="split">
            <el-card class="box-card" shadow="hover">
                <div slot="header" class="clearfix">
                    <div class="plan-title">{{ plan.invoice_name }}</div>
                    <div class="plan-price">{{ $t("views.authenticate.components.Register.components.Private.plan.price_per_period", { price: plan.price, currency: plan.currency_code, period: plan.period_unit }) }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $t("views.authenticate.components.Register.components.Private.plan.parallel_processing", { count: plan.meta_data.servers_included }) }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $t("views.authenticate.components.Register.components.Private.plan.cpu_cores", { count: plan.meta_data.servers_included * 8 }) }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $t("views.authenticate.components.Register.components.Private.plan.storage_gb", { size: plan.meta_data.features.storage_quota_gb }) }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $tc("views.authenticate.components.Register.components.Private.plan.private_projects", plan.meta_data.features.private_projects_quota, { count: plan.meta_data.features.private_projects_quota }) }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $tc("views.authenticate.components.Register.components.Private.plan.public_models", plan.meta_data.features.public_models_quota, { count: plan.meta_data.features.public_models_quota }) }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $t("views.authenticate.components.Register.components.Private.plan.bandwidth") }}</div>
                    <div class="plan-item-value">{{ plan.meta_data.features.bandwidth_quota }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $t("views.authenticate.components.Register.components.Private.plan.support") }}</div>
                    <div class="plan-item-value">{{ plan.meta_data.features.support }}</div>
                </div>
                <div class="plan-item">
                    <div class="plan-item-title">{{ $t("views.authenticate.components.Register.components.Private.plan.exploratory_analysis") }}</div>
                </div>
                <div class="select-plan">
                    <el-button type="primary" @click="$emit('chage-plan-id', plan.id)">{{ $t("views.authenticate.components.Register.components.Private.plan.select") }}</el-button>
                </div>
            </el-card>
        </el-col>
    </div>
</template>
<script>
// Example: http://127.0.0.1:8186/backend/system/plans/list/cHJpdmF0ZQ%3D%3D

export default {
    name: "Private",
    props: ["plandetails", "itemsplit"],
    data() {
        return {
            plan: null,
            split: 8
        };
    },
    created() {
        if (this.plan === null) {
            this.plan = this.plandetails;
            this.split = this.itemsplit;
        }
    },
    mounted() {
        console.log("mounted: plan");
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.el-card__body {
    padding: 10px;
}

.el-card__header {
    padding: 10px;
}

.plan-title {
    text-align: center;
    font-size: 24px;
}

.plan-price {
    text-align: center;
    font-size: 16px;
    padding-top: 10px;
}

.plan-item {
    width: 100%;
    float: left;
    font-size: 1.4rem;
    text-align: center;
    white-space: nowrap;

    .plan-item-title {
        background-color: rgba(23, 61, 80, 0.06);
        padding: 5px;
        font-size: 14px;
        width: 100%;
        float: left;
    }

    .plan-item-value {
        padding: 5px;
        font-size: 14px;
        width: 100%;
        float: left;
    }
    &:not(:first-child) {
        margin-top: 10px;
    }
}

.select-plan {
    text-align: center;
    button {
        margin-top: 20px;
    }
}
</style>
