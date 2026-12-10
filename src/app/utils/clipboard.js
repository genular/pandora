import Vue from "vue";
import Clipboard from "clipboard";
import { tKey } from "@/utils/i18n";

function clipboardSuccess() {
    Vue.prototype.$message({
        message: tKey("utils.core.clipboard.success"),
        type: "success",
        duration: 1500
    });
}

function clipboardError() {
    Vue.prototype.$message({
        message: tKey("utils.core.clipboard.failed"),
        type: "error"
    });
}

export default function handleClipboard(text, event) {
    var clipboard = new Clipboard(event.target, {
        text: function () {
            return text;
        }
    });
    clipboard.on("success", function () {
        clipboardSuccess();
        clipboard.off("error");
        clipboard.off("success");
        clipboard.destroy();
    });
    clipboard.on("error", function () {
        clipboardError();
        clipboard.off("error");
        clipboard.off("success");
        clipboard.destroy();
    });
    clipboard.onClick(event);
}
