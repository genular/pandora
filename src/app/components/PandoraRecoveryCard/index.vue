<template>
    <div
        class="pandora-recovery-card"
        :class="['is-' + resolvedSeverity, { 'is-compact': compact }]"
        :role="resolvedRole"
        :aria-live="resolvedAriaLive"
    >
        <div class="prc-header">
            <span class="prc-icon-badge" aria-hidden="true">
                <i :class="severityIcon"></i>
            </span>
            <div class="prc-heading-wrap">
                <div class="prc-title-row">
                    <span class="prc-title">{{ resolvedTitle }}</span>
                    <span v-if="showCodeChip" class="prc-code-chip">{{ resolvedCode }}</span>
                </div>
                <p v-if="resolvedMessage" class="prc-message">{{ resolvedMessage }}</p>
                <p v-if="resolvedHint" class="prc-hint">{{ resolvedHint }}</p>
            </div>
            <button
                v-if="dismissible"
                type="button"
                class="prc-dismiss-btn"
                :aria-label="$t('components.PandoraRecoveryCard.dismiss')"
                @click="$emit('dismiss')"
            >
                <i class="el-icon-close" aria-hidden="true"></i>
            </button>
        </div>

        <details v-if="showTechnicalDetail" class="prc-details">
            <summary class="prc-details-summary">
                {{ $t("components.PandoraRecoveryCard.technical_details") }}
            </summary>
            <pre class="prc-raw-code">{{ resolvedRawDetail }}</pre>
        </details>

        <div v-if="hasActions" class="prc-actions">
            <el-button
                v-for="act in resolvedActions"
                :key="act.id"
                :type="resolveButtonType(act)"
                :plain="!act.primary && resolveButtonType(act) !== 'default'"
                :size="compact ? 'mini' : 'small'"
                :icon="act.icon || ''"
                :loading="busyActionId !== '' && busyActionId === act.id"
                :disabled="busyActionId !== '' && busyActionId !== act.id"
                class="prc-action-btn"
                :class="{ 'is-primary-fix': act.primary }"
                @click="onActionClick(act)"
            >
                {{ act.label }}
            </el-button>
            <slot name="actions"></slot>
        </div>
    </div>
</template>

<script>
import {
    buildRecoveryDescriptor,
    dispatchRecoveryAskAssistant,
} from "@/utils/errorRecovery";

export default {
    name: "PandoraRecoveryCard",
    props: {
        descriptor: {
            type: Object,
            default: null,
        },
        error: {
            default: null,
        },
        context: {
            type: Object,
            default: null,
        },
        severity: {
            type: String,
            default: "",
        },
        title: {
            type: String,
            default: "",
        },
        message: {
            type: String,
            default: "",
        },
        hint: {
            type: String,
            default: "",
        },
        rawDetail: {
            type: String,
            default: "",
        },
        actions: {
            type: Array,
            default: null,
        },
        compact: {
            type: Boolean,
            default: false,
        },
        dismissible: {
            type: Boolean,
            default: false,
        },
        busyActionId: {
            type: String,
            default: "",
        },
        autoHandleAssistant: {
            type: Boolean,
            default: true,
        },
        autoHandleNavigation: {
            type: Boolean,
            default: true,
        },
    },
    computed: {
        computedDescriptor: function () {
            if (this.descriptor && typeof this.descriptor === "object") {
                return this.descriptor;
            }
            if (this.error !== null && typeof this.error !== "undefined") {
                return buildRecoveryDescriptor(this.error, this.context);
            }
            return {
                code: "",
                severity: "error",
                title: "",
                message: "",
                hint: "",
                rawDetail: "",
                status: 0,
                actions: [],
            };
        },
        resolvedCode: function () {
            return this.computedDescriptor && typeof this.computedDescriptor.code === "string"
                ? this.computedDescriptor.code
                : "";
        },
        resolvedSeverity: function () {
            var raw = this.severity || (this.computedDescriptor && this.computedDescriptor.severity) || "error";
            if (raw === "warning" || raw === "info" || raw === "error") {
                return raw;
            }
            return "error";
        },
        resolvedRole: function () {
            return this.resolvedSeverity === "info" ? "status" : "alert";
        },
        resolvedAriaLive: function () {
            return this.resolvedSeverity === "error" ? "assertive" : "polite";
        },
        severityIcon: function () {
            if (this.resolvedSeverity === "warning") {
                return "el-icon-warning-outline";
            }
            if (this.resolvedSeverity === "info") {
                return "el-icon-info";
            }
            return "el-icon-circle-close";
        },
        resolvedTitle: function () {
            return this.title || (this.computedDescriptor && this.computedDescriptor.title) || "";
        },
        resolvedMessage: function () {
            return this.message || (this.computedDescriptor && this.computedDescriptor.message) || "";
        },
        resolvedHint: function () {
            return this.hint || (this.computedDescriptor && this.computedDescriptor.hint) || "";
        },
        resolvedRawDetail: function () {
            var raw = this.rawDetail || (this.computedDescriptor && this.computedDescriptor.rawDetail) || "";
            return typeof raw === "string" ? raw.trim() : "";
        },
        showTechnicalDetail: function () {
            if (!this.resolvedRawDetail) {
                return false;
            }
            var normalizedRaw = this.resolvedRawDetail.replace(/\s+/g, " ").trim();
            var normalizedMsg = String(this.resolvedMessage || "").replace(/\s+/g, " ").trim();
            return normalizedRaw !== "" && normalizedRaw !== normalizedMsg;
        },
        showCodeChip: function () {
            return Boolean(
                this.resolvedCode &&
                    this.resolvedCode !== "UNKNOWN" &&
                    this.resolvedCode !== "CLIENT_ABORTED"
            );
        },
        resolvedActions: function () {
            var list = Array.isArray(this.actions)
                ? this.actions
                : this.computedDescriptor && Array.isArray(this.computedDescriptor.actions)
                ? this.computedDescriptor.actions
                : [];
            var primaries = [];
            var secondaries = [];
            for (var i = 0; i < list.length; i++) {
                var item = list[i];
                if (!item || typeof item !== "object" || !item.id) {
                    continue;
                }
                if (item.primary) {
                    primaries.push(item);
                } else {
                    secondaries.push(item);
                }
            }
            return primaries.concat(secondaries);
        },
        hasActions: function () {
            var hasSlot = Boolean(this.$slots && this.$slots.actions && this.$slots.actions.length > 0);
            return this.resolvedActions.length > 0 || hasSlot;
        },
    },
    methods: {
        resolveButtonType: function (act) {
            if (act && act.primary) {
                return act.type && act.type !== "default" ? act.type : "primary";
            }
            return act && act.type ? act.type : "default";
        },
        navigateSafe: function (path) {
            if (!this.$router || typeof this.$router.push !== "function") {
                return;
            }
            try {
                var res = this.$router.push({ path: path });
                if (res && typeof res.catch === "function") {
                    res.catch(function () {});
                }
            } catch (e) {
                // Ignore duplicate navigation errors
            }
        },
        onActionClick: function (act) {
            if (!act || !act.id) {
                return;
            }
            var actionEvent = Object.assign({}, act, {
                code: this.resolvedCode,
                descriptor: this.computedDescriptor,
                handled: false,
            });
            this.$emit("action", actionEvent);

            if (actionEvent.handled === true) {
                return;
            }
            if (act.id === "ask_assistant" && this.autoHandleAssistant) {
                dispatchRecoveryAskAssistant(this.computedDescriptor, this.context);
                return;
            }
            if (this.autoHandleNavigation) {
                if (act.id === "open_dashboard") {
                    this.navigateSafe("/dashboard");
                } else if (act.id === "open_workspace") {
                    this.navigateSafe("/workspace/index");
                }
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-recovery-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-left: 3px solid #dc2626;
    border-radius: 10px;
    padding: 14px 16px;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03);
    text-align: left;
    color: #0f172a;
    max-width: 100%;

    &.is-error {
        background: #fefcfc;
        border-color: #fecaca;
        border-left-color: #dc2626;

        .prc-icon-badge {
            background: #fee2e2;
            color: #dc2626;
        }
    }

    &.is-warning {
        background: #fffdf7;
        border-color: #fde68a;
        border-left-color: #d97706;

        .prc-icon-badge {
            background: #fef3c7;
            color: #b45309;
        }
    }

    &.is-info {
        background: #f8fbff;
        border-color: #bfdbfe;
        border-left-color: #2563eb;

        .prc-icon-badge {
            background: #dbeafe;
            color: #1d4ed8;
        }
    }

    &.is-compact {
        padding: 10px 12px;
        border-radius: 8px;

        .prc-icon-badge {
            width: 26px;
            height: 26px;
            font-size: 14px;
        }

        .prc-title {
            font-size: 13px;
        }

        .prc-message {
            font-size: 12px;
            margin-top: 2px;
        }

        .prc-hint {
            font-size: 11.5px;
            margin-top: 3px;
        }

        .prc-actions {
            margin-top: 8px;
            gap: 6px;
        }

        .prc-details {
            margin-top: 8px;
        }
    }
}

.prc-header {
    display: flex;
    align-items: flex-start;
    gap: 12px;
}

.prc-icon-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    font-size: 16px;
    flex-shrink: 0;
    margin-top: 1px;
}

.prc-heading-wrap {
    flex: 1;
    min-width: 0;
}

.prc-title-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.prc-title {
    font-size: 14px;
    font-weight: 600;
    color: #0f172a;
    line-height: 1.35;
}

.prc-code-chip {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    color: #475569;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 10.5px;
    font-weight: 500;
    letter-spacing: 0.02em;
    line-height: 1.5;
}

.prc-message {
    margin: 4px 0 0;
    font-size: 13px;
    color: #334155;
    line-height: 1.48;
    word-break: break-word;
}

.prc-hint {
    margin: 5px 0 0;
    font-size: 12px;
    color: #64748b;
    line-height: 1.45;
    word-break: break-word;
}

.prc-dismiss-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: #94a3b8;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 0.14s ease, color 0.14s ease;

    &:hover,
    &:focus-visible {
        background: rgba(15, 23, 42, 0.06);
        color: #334155;
    }

    &:focus-visible {
        outline: 2px solid #2563eb;
        outline-offset: 1px;
    }
}

.prc-details {
    margin-top: 10px;
    border-top: 1px solid #e2e8f0;
    padding-top: 8px;
}

.prc-details-summary {
    font-size: 12px;
    font-weight: 500;
    color: #475569;
    cursor: pointer;
    user-select: none;
    outline: none;

    &:hover {
        color: #1e293b;
    }
}

.prc-raw-code {
    margin: 6px 0 0;
    padding: 8px 10px;
    border-radius: 6px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    color: #334155;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.5px;
    line-height: 1.45;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 180px;
    overflow-y: auto;
}

.prc-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 12px;

    .el-button + .el-button {
        margin-left: 0;
    }
}
</style>
