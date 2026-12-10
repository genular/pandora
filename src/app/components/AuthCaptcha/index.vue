<template>
    <div class="auth-captcha-card" :class="{ 'has-error': Boolean(displayError), 'is-disabled': disabled }">
        <div class="auth-captcha-header">
            <label :for="inputId" class="auth-captcha-label">{{ $t("components.AuthCaptcha.label") }}</label>
            <span class="auth-captcha-expiry" :class="{ 'is-expired': remainingSeconds === 0 }">
                {{ expiryText }}
            </span>
        </div>

        <div class="auth-captcha-media-row">
            <div class="auth-captcha-img-wrap">
                <img
                    v-if="captcha && captcha.image"
                    :src="captcha.image"
                    :alt="$t('components.AuthCaptcha.image_alt')"
                    width="200"
                    height="64"
                    class="auth-captcha-img"
                />
                <div v-else class="auth-captcha-placeholder">{{ $t("components.AuthCaptcha.loading_code") }}</div>
            </div>
            <button
                type="button"
                class="auth-captcha-refresh"
                :disabled="refreshing || disabled"
                :aria-label="$t('components.AuthCaptcha.refresh_aria')"
                :title="$t('components.AuthCaptcha.refresh_title')"
                @click="handleRefresh"
            >
                <i class="el-icon-refresh" :class="{ 'is-spinning': refreshing }" aria-hidden="true"></i>
            </button>
        </div>

        <el-input
            ref="codeInput"
            :id="inputId"
            name="captcha_answer"
            :value="value"
            :disabled="disabled"
            :maxlength="codeLength"
            autocomplete="off"
            autocapitalize="characters"
            autocorrect="off"
            spellcheck="false"
            :placeholder="$t('components.AuthCaptcha.placeholder', { length: codeLength })"
            :aria-invalid="displayError ? 'true' : 'false'"
            :aria-describedby="displayError ? inputId + '-error' : inputId + '-hint'"
            class="auth-captcha-input"
            @input="onInput"
        />

        <div v-if="displayError" :id="inputId + '-error'" role="alert" class="auth-captcha-error">
            {{ displayError }}
        </div>
        <div v-else :id="inputId + '-hint'" class="auth-captcha-hint">
            {{ $t("components.AuthCaptcha.hint") }}
        </div>
    </div>
</template>

<script>
import { fetchAuthCaptcha } from "@/api/backend";
import { formatCountdown } from "@/utils/validate/passwordStrength";

export default {
    name: "AuthCaptcha",
    props: {
        value: {
            type: String,
            default: "",
        },
        captcha: {
            type: Object,
            default: null,
        },
        purpose: {
            type: String,
            default: "login",
        },
        error: {
            type: String,
            default: "",
        },
        disabled: {
            type: Boolean,
            default: false,
        },
        inputId: {
            type: String,
            default: "auth-captcha-input",
        },
    },
    data() {
        return {
            refreshing: false,
            localError: "",
            remainingSeconds: null,
        };
    },
    computed: {
        codeLength() {
            var len = this.captcha && Number(this.captcha.length);
            return isFinite(len) && len > 0 ? Math.floor(len) : 6;
        },
        displayError() {
            return this.error || this.localError;
        },
        expiryText: function () {
            if (this.remainingSeconds === null) {
                return this.$t("components.AuthCaptcha.expires_default");
            }
            if (this.remainingSeconds <= 0) {
                return this.$t("components.AuthCaptcha.expired");
            }
            return this.$t("components.AuthCaptcha.expires_in", { time: formatCountdown(this.remainingSeconds) });
        },
    },
    watch: {
        captcha: {
            immediate: true,
            handler(nextCaptcha) {
                this.localError = "";
                this.resetExpiryTimer(nextCaptcha);
            },
        },
    },
    beforeDestroy() {
        this.clearExpiryTimer();
    },
    methods: {
        clearExpiryTimer() {
            if (this._expiryTimer) {
                clearInterval(this._expiryTimer);
                this._expiryTimer = null;
            }
        },
        resetExpiryTimer(challenge) {
            this.clearExpiryTimer();
            var ttl = challenge && typeof challenge.expires_in !== "undefined" ? Number(challenge.expires_in) : NaN;
            if (!isFinite(ttl) || ttl <= 0) {
                this.remainingSeconds = null;
                return;
            }
            this.remainingSeconds = Math.ceil(ttl);
            var self = this;
            this._expiryTimer = setInterval(function () {
                if (self.remainingSeconds === null) {
                    self.clearExpiryTimer();
                    return;
                }
                if (self.remainingSeconds <= 1) {
                    self.remainingSeconds = 0;
                    self.clearExpiryTimer();
                } else {
                    self.remainingSeconds -= 1;
                }
            }, 1000);
        },
        onInput(rawValue) {
            this.localError = "";
            var cleaned = typeof rawValue === "string" ? rawValue.replace(/\s+/g, "").toUpperCase() : "";
            this.$emit("input", cleaned);
        },
        handleRefresh() {
            if (this.refreshing || this.disabled) {
                return;
            }
            this.refreshing = true;
            this.localError = "";
            var self = this;
            fetchAuthCaptcha(this.purpose)
                .then(function (response) {
                    self.refreshing = false;
                    var data = response && response.data ? response.data : null;
                    if (data && data.success === true && data.captcha && data.captcha.image) {
                        self.$emit("update:captcha", data.captcha);
                        self.$emit("refreshed", data.captcha);
                        self.$emit("input", "");
                        self.$nextTick(function () {
                            self.focus();
                        });
                    } else {
                        self.localError = self.$t("components.AuthCaptcha.refresh_failed");
                    }
                })
                .catch(function (error) {
                    self.refreshing = false;
                    var resp = error && error.response ? error.response : null;
                    var status = resp && typeof resp.status === "number" ? resp.status : 0;
                    var data = resp && resp.data && typeof resp.data === "object" ? resp.data : null;
                    if (status === 429) {
                        var retryAfter = data && Number(data.retry_after) ? Math.ceil(Number(data.retry_after)) : 0;
                        if (!retryAfter && resp && resp.headers) {
                            var hdr = resp.headers["retry-after"] || resp.headers["Retry-After"];
                            var parsed = Number(hdr);
                            if (isFinite(parsed) && parsed > 0) {
                                retryAfter = Math.ceil(parsed);
                            }
                        }
                        self.$emit("rate-limited", retryAfter || 60);
                        self.localError =
                            (data && typeof data.message === "string" && data.message) ||
                            self.$t("components.AuthCaptcha.rate_limited");
                    } else {
                        self.localError = self.$t("components.AuthCaptcha.refresh_failed");
                    }
                });
        },
        focus() {
            var comp = this.$refs.codeInput;
            if (!comp) {
                return;
            }
            if (typeof comp.focus === "function") {
                comp.focus();
                return;
            }
            if (comp.$el) {
                var inputEl = comp.$el.querySelector("input");
                if (inputEl && typeof inputEl.focus === "function") {
                    inputEl.focus();
                }
            }
        },
    },
};
</script>

<style rel="stylesheet/scss" lang="scss" scoped>
.auth-captcha-card {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 12px;
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    transition: border-color 0.15s ease;

    &.has-error {
        border-color: #dc2626;
    }

    &.is-disabled {
        opacity: 0.72;
    }

    .auth-captcha-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 8px;
    }

    .auth-captcha-label {
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        line-height: 1.3;
        margin: 0;
        cursor: pointer;
    }

    .auth-captcha-expiry {
        font-size: 11.5px;
        color: #64748b;
        font-variant-numeric: tabular-nums;
        line-height: 1.3;

        &.is-expired {
            color: #b45309;
            font-weight: 600;
        }
    }

    .auth-captcha-media-row {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 10px;
        min-width: 0;
    }

    .auth-captcha-img-wrap {
        flex: 0 1 200px;
        min-width: 0;
        min-height: 64px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .auth-captcha-img {
        display: block;
        width: 200px;
        max-width: 100%;
        height: auto;
        user-select: none;
    }

    .auth-captcha-placeholder {
        font-size: 12px;
        color: #64748b;
        padding: 8px;
    }

    .auth-captcha-refresh {
        flex: 0 0 38px;
        width: 38px;
        height: 38px;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        background: #ffffff;
        color: #334155;
        font-size: 17px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

        &:hover:not(:disabled) {
            background: #f1f5f9;
            border-color: #94a3b8;
            color: #0f172a;
        }

        &:focus-visible {
            outline: 2px solid #2563eb;
            outline-offset: 2px;
        }

        &:disabled {
            opacity: 0.55;
            cursor: not-allowed;
        }
    }

    .is-spinning {
        animation: authCaptchaSpin 0.8s linear infinite;
    }

    .auth-captcha-input {
        width: 100%;

        /deep/ .el-input__inner {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 15px;
            font-weight: 600;
            letter-spacing: 0.22em;
            text-transform: uppercase;
            color: #0f172a;
            height: 38px;
            line-height: 38px;

            &::placeholder {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                font-size: 13px;
                font-weight: 400;
                letter-spacing: normal;
                text-transform: none;
                color: #94a3b8;
            }
        }
    }

    &.has-error .auth-captcha-input /deep/ .el-input__inner {
        border-color: #dc2626;
    }

    .auth-captcha-hint {
        margin-top: 6px;
        font-size: 12px;
        color: #64748b;
        line-height: 1.35;
    }

    .auth-captcha-error {
        margin-top: 6px;
        font-size: 12px;
        color: #dc2626;
        line-height: 1.35;
        font-weight: 500;
    }
}

@keyframes authCaptchaSpin {
    from {
        transform: rotate(0deg);
    }
    to {
        transform: rotate(360deg);
    }
}
</style>
