/*
 * @Author: LogIN-
 * @Date:   2019-01-22 12:12:02
 * @Last Modified by:   LogIN-
 * @Last Modified time: 2026-12-10 07:38:00
 */
"use strict";

const path = require("path");
const { buildTranslations, SOURCE_DIR } = require(path.resolve(__dirname, "../../../../scripts/i18n-build.js"));

const PLUGIN_NAME = "PrepareMessagesPlugin";

function PrepareMessagesPlugin(options) {
    this.options = options || {};
    this.lastErrors = [];
}

PrepareMessagesPlugin.prototype.runBuild = function () {
    try {
        const res = buildTranslations({ write: true, strict: Boolean(this.options.strict) });
        this.lastErrors = res.errors.map(function (msg) {
            return new Error("Compiling translation messages: " + msg);
        });
    } catch (err) {
        this.lastErrors = [err];
    }
};

PrepareMessagesPlugin.prototype.apply = function (compiler) {
    const self = this;

    if (compiler.hooks) {
        compiler.hooks.beforeRun.tap(PLUGIN_NAME, function () {
            self.runBuild();
        });
        compiler.hooks.watchRun.tap(PLUGIN_NAME, function () {
            self.runBuild();
        });
        compiler.hooks.thisCompilation.tap(PLUGIN_NAME, function (compilation) {
            if (self.lastErrors.length > 0) {
                for (let i = 0; i < self.lastErrors.length; i++) {
                    compilation.errors.push(self.lastErrors[i]);
                }
            }
        });
        compiler.hooks.afterCompile.tap(PLUGIN_NAME, function (compilation) {
            if (compilation.contextDependencies && typeof compilation.contextDependencies.add === "function") {
                compilation.contextDependencies.add(SOURCE_DIR);
            }
        });
    } else {
        compiler.plugin("done", function (stats) {
            self.runBuild();
            for (let i = 0; i < self.lastErrors.length; i++) {
                stats.compilation.errors.push(self.lastErrors[i]);
            }
        });
    }
};

module.exports = PrepareMessagesPlugin;
