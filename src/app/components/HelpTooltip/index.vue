<template>
    <el-popover
        v-if="mode === 'popover'"
        ref="popover"
        :placement="placement"
        :width="maxWidth"
        :title="title || undefined"
        trigger="click"
        :popper-class="computedPopperClass"
        :disabled="isDisabled"
    >
        <div class="pandora-help-body">
            <slot name="content">{{ content }}</slot>
        </div>
        <span v-if="hasDefaultSlot" slot="reference" class="pandora-help-wrap" :class="{ 'is-inline': inline }">
            <slot></slot>
        </span>
        <button
            v-else
            slot="reference"
            type="button"
            class="pandora-help-trigger"
            :class="toneClass"
            :aria-label="resolvedAriaLabel"
            @click.stop
        >
            <i :class="icon" aria-hidden="true"></i>
        </button>
    </el-popover>
    <el-tooltip
        v-else
        ref="tooltip"
        :placement="placement"
        :open-delay="openDelay"
        :popper-class="computedPopperClass"
        :disabled="isDisabled"
        effect="dark"
    >
        <div slot="content" class="pandora-help-body" :style="bodyStyle">
            <div v-if="title" class="pandora-help-title">{{ title }}</div>
            <slot name="content">{{ content }}</slot>
        </div>
        <span
            v-if="hasDefaultSlot"
            class="pandora-help-wrap"
            :class="{ 'is-inline': inline }"
            :tabindex="wrapFocusable ? 0 : undefined"
        >
            <slot></slot>
        </span>
        <button
            v-else
            type="button"
            class="pandora-help-trigger"
            :class="toneClass"
            :aria-label="resolvedAriaLabel"
            @click.stop
        >
            <i :class="icon" aria-hidden="true"></i>
        </button>
    </el-tooltip>
</template>

<script>
export default {
    name: "HelpTooltip",
    props: {
        content: {
            type: String,
            default: "",
        },
        title: {
            type: String,
            default: "",
        },
        ariaLabel: {
            type: String,
            default: "",
        },
        placement: {
            type: String,
            default: "top",
        },
        icon: {
            type: String,
            default: "el-icon-question",
        },
        maxWidth: {
            type: Number,
            default: 300,
        },
        openDelay: {
            type: Number,
            default: 120,
        },
        mode: {
            type: String,
            default: "tooltip",
        },
        inline: {
            type: Boolean,
            default: true,
        },
        wrapFocusable: {
            type: Boolean,
            default: false,
        },
        tone: {
            type: String,
            default: "muted",
        },
        disabled: {
            type: Boolean,
            default: false,
        },
        popperClass: {
            type: String,
            default: "",
        },
    },
    computed: {
        hasDefaultSlot: function () {
            return Boolean(this.$slots && this.$slots.default && this.$slots.default.length > 0);
        },
        hasContentSlot: function () {
            return Boolean(this.$slots && this.$slots.content && this.$slots.content.length > 0);
        },
        isDisabled: function () {
            return this.disabled || (!this.hasContentSlot && !this.content);
        },
        resolvedAriaLabel: function () {
            if (this.ariaLabel) {
                return this.ariaLabel;
            }
            if (this.title) {
                return this.title;
            }
            return this.$t("globals.help.more_info");
        },
        toneClass: function () {
            return "is-" + (this.tone || "muted");
        },
        computedPopperClass: function () {
            var base = this.mode === "popover" ? "pandora-popover-popper" : "pandora-tooltip-popper";
            return this.popperClass ? base + " " + this.popperClass : base;
        },
        bodyStyle: function () {
            return {
                maxWidth: this.maxWidth + "px",
            };
        },
    },
    watch: {
        $route: function () {
            this.hide();
        },
    },
    deactivated: function () {
        this.hide();
    },
    beforeDestroy: function () {
        this.hide();
    },
    methods: {
        hide: function () {
            var pop = this.$refs && this.$refs.popover;
            if (pop) {
                if (typeof pop.doClose === "function") {
                    pop.doClose();
                }
                pop.showPopper = false;
            }
            var tip = this.$refs && this.$refs.tooltip;
            if (tip) {
                if (typeof tip.setExpectedState === "function") {
                    tip.setExpectedState(false);
                }
                if (typeof tip.handleClosePopper === "function") {
                    tip.handleClosePopper();
                }
                tip.showPopper = false;
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.pandora-help-wrap {
    display: block;

    &.is-inline {
        display: inline-flex;
        align-items: center;
    }

    &:focus-visible {
        outline: 2px solid #2563eb;
        outline-offset: 2px;
        border-radius: 4px;
    }
}

.pandora-help-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    padding: 0;
    margin-left: 4px;
    border: none;
    border-radius: 50%;
    background: transparent;
    font-size: 13px;
    line-height: 1;
    cursor: help;
    vertical-align: middle;
    flex-shrink: 0;
    transition: color 0.14s ease, background-color 0.14s ease;

    &.is-muted {
        color: #8492a6;

        &:hover,
        &:focus-visible {
            color: #2563eb;
            background-color: rgba(37, 99, 235, 0.08);
        }
    }

    &.is-info {
        color: #2563eb;

        &:hover,
        &:focus-visible {
            color: #1d4ed8;
            background-color: rgba(37, 99, 235, 0.12);
        }
    }

    &.is-warning {
        color: #d97706;

        &:hover,
        &:focus-visible {
            color: #b45309;
            background-color: rgba(217, 119, 6, 0.12);
        }
    }

    &.is-inverse {
        color: rgba(226, 232, 240, 0.85);

        &:hover,
        &:focus-visible {
            color: #ffffff;
            background-color: rgba(255, 255, 255, 0.14);
        }
    }

    &:focus-visible {
        outline: 2px solid #2563eb;
        outline-offset: 1px;
    }
}

.pandora-help-title {
    font-weight: 600;
    margin-bottom: 4px;
    font-size: 12px;
}

.pandora-help-body {
    line-height: 1.48;
    font-size: 12px;
    white-space: normal;
    word-break: break-word;
}
</style>
