<template>
    <div class="server-load sidebar-server-load">
        <div class="server-load-heading">SERVER LOAD</div>
        <el-row>
            <el-col :span="24">
                <el-tooltip
                    :content="tooltipContent"
                    :placement="isCompact ? 'top' : 'right'"
                    effect="dark"
                    :open-delay="200"
                >
                    <div class="server-load-gauge-wrap">
                        <gauge-chart
                            className="gauge-chart-cpu"
                            :dataValue="effectiveLoad"
                            :width="'100%'"
                            :height="'136px'"
                        ></gauge-chart>
                    </div>
                </el-tooltip>
            </el-col>
        </el-row>
        <div v-if="subtitleText" class="server-load-subtitle">{{ subtitleText }}</div>
    </div>
</template>

<script>
import responsiveMixin from "@/utils/responsiveMixin";

export default {
    name: "ServerLoad",
    mixins: [responsiveMixin],
    components: {
        gaugeChart: () => import(/* webpackChunkName: "gauge-chart" */ "@/components/Charts/gaugeChart"),
    },
    props: {
        currentServerLoad: {
            type: Number,
            default: 0,
        },
        serverLoadInfo: {
            type: Object,
            default: null,
        },
    },
    computed: {
        resolvedLoadInfo() {
            if (this.serverLoadInfo && typeof this.serverLoadInfo === "object") {
                return this.serverLoadInfo;
            }
            const storeLoad = this.$store && this.$store.getters ? this.$store.getters.backendServerLoad : null;
            return storeLoad && typeof storeLoad === "object" ? storeLoad : {};
        },
        effectiveLoad() {
            const info = this.resolvedLoadInfo;
            let raw = this.currentServerLoad;
            if (typeof info.load_pct !== "undefined" && info.load_pct !== null) {
                raw = Number(info.load_pct);
            } else if (typeof info.cpu !== "undefined" && info.cpu !== null) {
                raw = Number(info.cpu);
            } else {
                raw = Number(this.currentServerLoad);
            }
            return isFinite(raw) ? raw : 0;
        },
        subtitleText() {
            const info = this.resolvedLoadInfo;
            const cpuCount =
                typeof info.cpu_count !== "undefined" && info.cpu_count !== null
                    ? Number(info.cpu_count)
                    : NaN;
            const load1m =
                typeof info.load_1m !== "undefined" && info.load_1m !== null
                    ? Number(info.load_1m)
                    : NaN;
            if (isFinite(cpuCount) && cpuCount > 0) {
                const coresLabel = cpuCount + (cpuCount === 1 ? " core" : " cores");
                if (isFinite(load1m)) {
                    return coresLabel + " \u00b7 1m load " + load1m.toFixed(2);
                }
                return coresLabel + " \u00b7 1m load";
            }
            if (isFinite(load1m)) {
                return "1m load " + load1m.toFixed(2);
            }
            return "";
        },
        tooltipContent() {
            const info = this.resolvedLoadInfo;
            const pct = this.effectiveLoad;
            const formattedPct = pct % 1 === 0 ? String(pct) : pct.toFixed(1).replace(/\.0$/, "");
            const parts = ["CPU load: " + formattedPct + "%"];

            const load1m = typeof info.load_1m !== "undefined" && info.load_1m !== null ? Number(info.load_1m) : NaN;
            const cpuCount = typeof info.cpu_count !== "undefined" && info.cpu_count !== null ? Number(info.cpu_count) : NaN;
            if (isFinite(load1m)) {
                let loadStr = "1m avg " + load1m.toFixed(2);
                if (isFinite(cpuCount) && cpuCount > 0) {
                    loadStr += " / " + cpuCount + " cores";
                }
                parts.push(loadStr);
            } else if (isFinite(cpuCount) && cpuCount > 0) {
                parts.push(cpuCount + " cores");
            }

            const memVal =
                typeof info.memory !== "undefined" && info.memory !== null
                    ? Number(info.memory)
                    : (typeof info.ram !== "undefined" && info.ram !== null ? Number(info.ram) : NaN);
            if (isFinite(memVal)) {
                parts.push("Memory: " + memVal.toFixed(1).replace(/\.0$/, "") + "%");
            }

            let summary = parts.join(" \u2022 ");
            if (pct > 100) {
                const highNote = this.$te("components.ServerLoad.high_load_tooltip")
                    ? this.$t("components.ServerLoad.high_load_tooltip")
                    : "Linux 1-minute load average exceeds 100% of CPU core capacity (tasks are queued for CPU time).";
                summary += " \u2014 " + highNote;
            }
            return summary;
        },
    },
    mounted() {
        console.log("mounted: " + this.$options.name);
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.sidebar-server-load {
    flex: 0 0 auto;
    margin-top: auto;
    width: 100%;
    overflow: hidden;
    padding: 10px 10px 8px;
    border-top: 1px solid rgba(148, 163, 184, 0.12);
    background-color: rgba(2, 6, 23, 0.22);
}

.server-load-heading {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #94a3b8;
    text-align: center;
    line-height: 1.2;
    margin-bottom: -4px;
    user-select: none;
}

.server-load-gauge-wrap {
    width: 100%;
}

.server-load-subtitle {
    font-size: 10.5px;
    font-weight: 500;
    color: #64748b;
    text-align: center;
    line-height: 1.25;
    margin-top: -6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-variant-numeric: tabular-nums;
    user-select: none;
}

@media (max-height: 600px) {
    .sidebar-server-load {
        display: none;
    }
}
</style>
