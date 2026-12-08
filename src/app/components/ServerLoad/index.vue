<template>
    <div class="server-load sidebar-server-load">
        <el-row>
            <el-col :span="24">
                <gauge-chart className="gauge-chart-cpu" :dataValue="currentServerLoad" :width="'100%'" :height="'150px'"></gauge-chart>
            </el-col>
        </el-row>
    </div>
</template>

<script>

import gaugeChart from "@/components/Charts/gaugeChart";

export default {
    name: "ServerLoad",
    components: { gaugeChart },
    props: {
        currentServerLoad: {
            type: Number,
            default: 0,
        },
    },
    data() {
        return {
            dataValue: 0,
        };
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
    }
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.sidebar-server-load {
    flex: 0 0 auto;
    width: 100%;
    overflow: hidden;
    padding: 0 8px 4px;
}

@media (max-height: 600px) {
    .sidebar-server-load {
        display: none;
    }
}
</style>
