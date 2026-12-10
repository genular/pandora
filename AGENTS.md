# PANDORA Frontend Guardrails

## Localization & Crowdin Source Parity

Whenever adding or editing any user-facing text in `pandora-frontend` (template labels, headings, button captions, placeholders, tooltips, popovers, alerts, `aria-label`s, table headers, chart titles/axis/tooltip labels, dialogs, toasts, notifications, validation messages, tour steps, or status text) — do not hardcode English copy inside `.vue` or `.js` files:

1. **Edit modular English source files only:** Add or update keys inside the matching nested JSON file under `src/app/translations/files/source/**/*.json` mirroring `src/app/` (e.g., `src/app/components/Foo/index.vue` → `src/app/translations/files/source/components/Foo/index.json`), reusing shared entries in `src/app/translations/files/source/views/globals.json` where appropriate.
2. **Never edit Crowdin-managed files:** Do not manually edit `src/app/translations/files/translated/*.json` (including `en.json`, because Crowdin syncs pull requests for English as well). `src/app/translations/index.js` already layers compiled `translations.json` on top of `translated/en.json`, so new and edited source keys render immediately in English and serve as `fallbackLocale` for all other locales without waiting for a Crowdin PR.
3. **Preserve Crowdin links and Translation Memory:** Keep `crowdin.yml` (`source: /src/app/translations/files/translations.json`) and existing flat dot-key paths intact when rewording text so existing translations across target locales are never orphaned.
4. **Translator-safe formatting:**
   - Use `$t("...")` in Vue templates (or `$tc("...", count, { count })` for plurals) and avoid redundant inline English fallbacks like `$te(k) ? $t(k) : "English"` once keys exist in `source/`.
   - Use flat named interpolation placeholders (`"Found {count} models for {name}"`) instead of string concatenation or double-curly `{{var}}`.
   - In plain `.js` modules, import `tKey()` / `tcKey()` from `@/utils/i18n` (no circular dependencies with Axios/Vuex/router).
   - Map structured backend machine codes (`errorCode`, readiness/worker `stage`, batch `method`/`policy`, `estimator`, admin `action`) client-side via the helpers in `src/app/utils/i18n.js`, retaining the backend message only as fallback for unknown future codes.
   - Leave internal-only strings untranslated (e.g., LLM telemetry prompts in `src/app/utils/assistantScreenContext.js`, console/debug logs, raw worker tracebacks, protocol tokens, algorithm IDs, and brand names).
5. **Rebuild and audit before committing:** Run:
   - `yarn run i18n:build` to deterministically regenerate `src/app/translations/files/translations.json` (and `langs.json` if Crowdin added a new locale).
   - `yarn run i18n:audit` to confirm zero duplicate keys, zero empty values/stubs, zero missing references, valid placeholder parameters, and zero un-allowlisted hardcoded UI strings.
   - Confirm `git status --porcelain -- src/app/translations/files/translated/` is empty before committing, and include both edited `source/**/*.json` files and `src/app/translations/files/translations.json` in commits pushed to `master`.

## Contextual Help Tooltips & Help Boxes

- Pair new non-trivial form controls, statistical parameters, toggles, status metrics, or disabled actions with the globally registered accessible `<help-tooltip>` component (`src/app/components/HelpTooltip/index.vue`) instead of bare native `title="..."` attributes or un-iconed label hovers. Use `:wrap-focusable="true"` when wrapping disabled buttons so tooltips remain hover- and keyboard-accessible.
- Use shared classes in `src/app/styles/main.scss` (`.pandora-field-label-row`, `.pandora-switch-row`, `.pandora-field-label-text`, and `.pandora-help-collapse` for collapsible "How to read" boxes). All tooltip and help-box copy must live in `src/app/translations/files/source/**/*.json`.
- Always use lowercase Element UI 2 icon classes (e.g., `el-icon-connection`, `el-icon-brush`, never PascalCase).

## Vue 2.6 / Babel 6 Syntax Compatibility

- Keep JavaScript in `pandora-frontend` compatible with Babel 6 / Webpack 4 (prefer ES5-safe `var`, `function () {}`, and `Object.assign()`; avoid optional chaining `?.`, nullish coalescing `??`, and `Promise.prototype.finally`).
