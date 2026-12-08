<template>
    <div class="dashboard-inner-container">
        <panel-group></panel-group>
        <el-row>
            <el-col :span="24" class="queue-table-col">
                <queue-table>
                    <template slot="toolbar-extra">
                        <el-button
                            class="filter-item tutorial-toolbar-btn"
                            icon="el-icon-question"
                            size="small"
                            type="info"
                            plain
                            @click.prevent.stop="startGuide"
                        >{{ $t("globals.buttons.guide.title") }}</el-button>
                    </template>
                </queue-table>
            </el-col>
        </el-row>
    </div>
</template>
<script>
import Driver from "driver.js";
import "driver.js/dist/driver.min.css";

import { tutorial } from "./tutorial";
import { PanelGroup, QueueTable } from "./components";

export default {
    name: "dashboard-admin",
    components: {
        PanelGroup,
        QueueTable
    },
    mounted() {
        console.log("mounted: dashboard");
        this.driver = null;
    },
    beforeDestroy() {
        if (this.driver) {
            try {
                if (this.driver.isActivated) {
                    this.driver.reset(true);
                }
            } catch (e) {
                // Ignore driver cleanup errors
            }
            this.driver = null;
        }
    },
    methods: {
        tutorial,
        startGuide() {
            if (this.driver && this.driver.isActivated) {
                this.driver.reset(true);
            }
            const visibleSteps = this.tutorial();
            if (!Array.isArray(visibleSteps) || visibleSteps.length === 0) {
                this.$message({
                    type: "info",
                    message: this.$te("views.dashboard.admin.tutorial.no_steps")
                        ? this.$t("views.dashboard.admin.tutorial.no_steps")
                        : "Guided tour steps are not visible on this viewport."
                });
                return;
            }
            // Recreate Driver lazily so active i18n language labels are always applied
            this.driver = new Driver({
                doneBtnText: this.$t("globals.buttons.guide.doneBtnText"),
                closeBtnText: this.$t("globals.buttons.guide.closeBtnText"),
                nextBtnText: this.$t("globals.buttons.guide.nextBtnText"),
                prevBtnText: this.$t("globals.buttons.guide.prevBtnText")
            });
            this.driver.defineSteps(visibleSteps);
            this.driver.start();
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
.queue-table-col {
    margin-bottom: 24px;
}

@media (max-width: 767px) {
    .queue-table-col {
        margin-bottom: 20px;
    }
}
</style>
