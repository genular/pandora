<template>
    <div>
        <el-badge :value="errorLogs.length" :max="10" style="line-height: 30px;" @click.native="errorDialog = true">
            <i class="fa fa-bug" aria-hidden="true"></i>
        </el-badge>

        <el-dialog :title="$t('components.ErrorLog.dialog.help-us')" :visible.sync="errorDialog" width="80%" append-to-body :lock-scroll="false">
            <el-row type="flex" align="middle" class="is-responsive-wrap error-log-header" :gutter="12">
                <el-col class="help-us" :xs="24" :sm="16">
                    {{ $t('components.ErrorLog.dialog.help-us') }}
                    <a href="https://github.com/genular/pandora#submitting-bugs-and-enhancements" target="_blank">{{ $t('components.ErrorLog.dialog.more-info') }}</a>
                </el-col>
                <el-col class="actions" :xs="24" :sm="8">
                    <el-button size="mini" round type="primary" icon="el-icon-delete" @click="clearErrorLog()"></el-button>
                    <el-button size="mini" round type="primary" icon="el-icon-download" @click="copyToClipboard($event)"></el-button>
                </el-col>
            </el-row>

            <el-table :data="errorLogs" class="errorLogTable" border>
                <el-table-column :label="$t('components.ErrorLog.table.title')" min-width="240">
                    <template slot-scope="scope">
                        <div class="message-item">
                            <span class="message-title">{{ $t('components.ErrorLog.table.message') }}:</span>
                            <el-tag v-if="scope.row.err" type="danger">{{ scope.row.err.message }}</el-tag>
                        </div>
                        <div class="message-item">
                            <span class="message-title" style="padding-right: 10px;">Info: </span>
                            <el-tag v-if="scope.row.vm && scope.row.vm.$vnode" type="warning">{{ scope.row.vm.$vnode.tag }} error in {{ scope.row.info }}</el-tag>
                        </div>
                        <div class="message-item">
                            <span class="message-title" style="padding-right: 16px;">Url: </span>
                            <el-tag type="success">{{ scope.row.url }}</el-tag>
                        </div>
                    </template>
                </el-table-column>
                <el-table-column label="Traceback" min-width="260">
                    <template slot-scope="scope">
                        <div class="error-description">
                            <pre v-if="scope.row.err" class="code-output"><div class="highlight_code">{{ scope.row.err.stack }}</div></pre>
                        </div>
                    </template>
                </el-table-column>
            </el-table>
        </el-dialog>
    </div>
</template>
<script>
import clipboard from "@/utils/clipboard";

export default {
    name: "errorLog",
    data() {
        return {
            errorDialog: false
        };
    },
    computed: {
        errorLogs: {
            get() {
                return this.$store.getters.errorLogs;
            },
            set(value) {
                this.$store.dispatch("addLog", value);
            }
        }
    },
    methods: {
        clearErrorLog() {
            this.$store.dispatch("clearLog");
        },
        copyToClipboard(event) {
            const logs = [];
            this.errorLogs.forEach(function(log) {
                const vmTag = log.vm && log.vm.$vnode ? log.vm.$vnode.tag : "unknown";
                logs.push({
                    message: log.err ? (log.err.message || String(log.err)) : "",
                    info: vmTag + " error in " + (log.info || ""),
                    url: log.url || "",
                    error: log.err && log.err.stack ? log.err.stack : ""
                });
            });
            clipboard(JSON.stringify(logs), event);
        }
    }
};
</script>
<style rel="stylesheet/scss" lang="scss" scoped>
/deep/ .el-badge__content {
    font-size: 10px;
    border-radius: 25px;
    height: 15px;
    line-height: 15px;
    padding: 0 5px;
}

.error-log-header {
    margin-bottom: 12px;
    row-gap: 8px;

    .help-us {
        font-size: 14px;
        font-style: italic;
        word-break: break-word;
        > a {
            color: #333;
            font-weight: 500;
            text-decoration: underline;
        }
    }

    .actions {
        text-align: right;
    }
}

.errorLogTable {
    width: 100%;

    .error-description {
        .code-output {
            overflow: auto;
            font-size: 11px;
            max-height: 220px;
            margin: 0;
        }
    }

    .message-item {
        padding-top: 8px;
        width: 100%;
        word-break: break-word;

        /deep/ .el-tag {
            height: auto;
            white-space: normal;
            line-height: 1.4;
            padding: 3px 8px;
        }

        .message-title {
            font-size: 12px;
            color: #333;
            font-weight: bold;
            padding-right: 10px;
        }
    }
}

@media (max-width: 767px) {
    .error-log-header .actions {
        text-align: left;
    }
}
</style>
