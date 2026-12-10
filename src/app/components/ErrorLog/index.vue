<template>
    <div>
        <el-badge :value="errorLogs.length" :max="10" style="line-height: 30px;" @click.native="errorDialog = true">
            <i class="fa fa-bug" aria-hidden="true"></i>
        </el-badge>

        <el-dialog :title="dialogTitle" :visible.sync="errorDialog" width="80%" append-to-body :lock-scroll="false">
            <el-row type="flex" align="middle" class="is-responsive-wrap error-log-header" :gutter="12">
                <el-col class="help-us" :xs="24" :sm="16">
                    {{ $t('components.ErrorLog.dialog.help-us') }}
                    <a href="https://github.com/genular/pandora#submitting-bugs-and-enhancements" target="_blank" rel="noopener noreferrer">{{ $t('components.ErrorLog.dialog.more-info') }}</a>
                </el-col>
                <el-col class="actions" :xs="24" :sm="8">
                    <el-button
                        size="mini"
                        round
                        type="primary"
                        icon="el-icon-delete"
                        :title="$t('components.ErrorLog.actions.clear')"
                        :aria-label="$t('components.ErrorLog.actions.clear')"
                        @click="clearErrorLog()"
                    ></el-button>
                    <el-button
                        size="mini"
                        round
                        type="primary"
                        icon="el-icon-document-copy"
                        :title="$t('components.ErrorLog.actions.copy')"
                        :aria-label="$t('components.ErrorLog.actions.copy')"
                        @click="copyToClipboard($event)"
                    ></el-button>
                </el-col>
            </el-row>

            <el-table :data="errorLogs" class="errorLogTable" border>
                <el-table-column :label="$t('components.ErrorLog.table.title')" min-width="240">
                    <template slot-scope="scope">
                        <div class="message-item">
                            <span class="message-title">{{ $t('components.ErrorLog.table.message') }}:</span>
                            <el-tag v-if="resolveMessage(scope.row)" type="danger">{{ resolveMessage(scope.row) }}</el-tag>
                        </div>
                        <div class="message-item">
                            <span class="message-title" style="padding-right: 10px;">{{ $t('components.ErrorLog.table.info') }}: </span>
                            <el-tag v-if="resolveVmTag(scope.row) || scope.row.info" type="warning">{{ $t('components.ErrorLog.table.error_in', { tag: resolveVmTag(scope.row), info: scope.row.info || '' }) }}</el-tag>
                        </div>
                        <div class="message-item">
                            <span class="message-title" style="padding-right: 16px;">{{ $t('components.ErrorLog.table.url') }}: </span>
                            <el-tag type="success">{{ scope.row.url }}</el-tag>
                        </div>
                    </template>
                </el-table-column>
                <el-table-column :label="$t('components.ErrorLog.table.traceback')" min-width="260">
                    <template slot-scope="scope">
                        <div class="error-description">
                            <pre v-if="resolveStack(scope.row)" class="code-output"><div class="highlight_code">{{ resolveStack(scope.row) }}</div></pre>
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
        dialogTitle: function () {
            return this.$t("components.ErrorLog.dialog.title");
        },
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
        resolveMessage(log) {
            if (!log) return "";
            if (typeof log.message === "string" && log.message) return log.message;
            return log.err ? (log.err.message || String(log.err)) : "";
        },
        resolveVmTag: function (log) {
            if (!log) return this.$t("globals.common.unknown");
            if (log.vmTag) return log.vmTag;
            return log.vm && log.vm.$vnode ? log.vm.$vnode.tag : this.$t("globals.common.unknown");
        },
        resolveStack(log) {
            if (!log) return "";
            if (typeof log.stack === "string" && log.stack) return log.stack;
            return log.err && log.err.stack ? log.err.stack : "";
        },
        clearErrorLog() {
            this.$store.dispatch("clearLog");
        },
        copyToClipboard(event) {
            var self = this;
            var logs = [];
            this.errorLogs.forEach(function(log) {
                var vmTag = self.resolveVmTag(log);
                logs.push({
                    message: self.resolveMessage(log),
                    info: self.$t("components.ErrorLog.table.error_in", { tag: vmTag, info: log.info || "" }),
                    url: log.url || "",
                    timestamp: log.timestamp || "",
                    error: self.resolveStack(log)
                });
            });
            clipboard(JSON.stringify(logs, null, 2), event);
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
