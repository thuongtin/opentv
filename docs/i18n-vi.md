# Vietnamese localization (vi-VN)

The fork ships a complete `vi-VN` locale and uses it as the default
(`shared/fork-defaults.ts`, `FORK_DEFAULT_LOCALE`). The language pickers
(sidebar `VI | EN` segment and Settings dropdown) list only `vi-VN` and `en-US`
(`FORK_SELECTABLE_LOCALES`). The upstream zh/ja/ko dictionaries stay in the code
so upstream syncs stay mergeable; they are only hidden from the pickers.

## Default and migration

`normalizeForkLocale()` is the single choke point: `en*` becomes `en-US`, every
other value (missing, `system`, unknown, zh, ja, ko) becomes `vi-VN`. The OS and
browser language are never consulted. A stored zh-CN preference therefore opens
as vi-VN; the conversion is in memory only and `~/.opentv/config.json` is not
rewritten until the user picks a language. The `?lang=<locale>` URL override
(not persisted) still reaches every bundled locale and is the supported way to
test or debug zh/ja/ko.

## How it works

| Layer | Mechanism |
| --- | --- |
| Dictionaries (`web/src/i18n/*.ts`) | A `vi-VN` block. Large dictionaries are built with `viTree(enDict, overrides)`, which maps every English leaf through the catalog. |
| Inline `isZh ? '中文' : 'English'` | `web/vite-plugin-vi-inline.ts` (build time, TypeScript AST) rewrites the English side to `__tv("key")` / `__tvf(...)`, looked up in the catalog at runtime. Tables read as `isZh ? a.zh : a.en` are wrapped with `__tx(...)`. |
| Han-only literals (no English twin) | The same plugin wraps them in `__tv("<Han text>")`; the catalog key is the Han text (`catalog-han.ts`). |
| Interactive film templates | `web/src/i18n/vi/interactive-templates.ts` is an overlay keyed by template id (bundled in `shared/interactive-templates.json` or delivered by the remote Prism catalog), with Han-keyed maps for category tabs and tags. The hub and studio apply it only in vi-VN; an id without an entry keeps its original text. Add an entry here when the catalog publishes a new template. |
| Interactive film template scripts | `shared/interactive-template-overlays.json` holds `{ locale: { templateId: { path: text } } }` for every Han string of the 7 bundled templates (cast, variables, node title/dialogue/visual prompt, choice labels, endings, subtitles, events, branch interaction hints). Paths look like `nodes[start].choices[city].label`; `[key]` is an item id or a numeric index. `createStoryFromTemplate(id, { locale })` applies it once, at story creation, so later user edits are never overwritten; ids, links, variables and conditions are never touched. The web `createStory` call sends `currentLocale()` and the server forwards it. `tests/interactive-template-overlay.test.ts` fails when a template gains a Han string without an overlay entry. |
| Per-locale copy objects | `pickCopy(locale, zh, en)` in `web/src/i18n/vi/runtime.ts`. |
| Function leaves | Wrapped so the template (`{0}`, `{1}`) is looked up, then filled with the real arguments. |
| Desktop and server | `desktop/src/i18n.ts` and the `*.json` message files carry a `vi-VN` entry. Default project, canvas and node names come from `forkDefaultNames`. |

Catalog files live in `web/src/i18n/vi/catalog-*.ts` and are spread into `catalog.ts`.

## Adding a string

1. Write the usual zh/en pair (or en key). Do not add a new CJK literal to a component.
2. Add the English text (or the Han text for Han-only literals) with its Vietnamese translation to a `catalog-*.ts` file.
3. Run `node scripts/i18n-vi-missing.mjs` (must print `missing: 0`) and `node --experimental-strip-types --test tests/localization-vi.test.ts`.

Placeholders (`{0}`, `{name}`) must be kept. Vietnamese has no plurals, so a
plural suffix placeholder may be dropped. No em dash.

## Glossary

| English | Vietnamese |
| --- | --- |
| project | dự án |
| template | mẫu |
| asset | tài nguyên |
| Settings | Cài đặt |
| storyboard, keyframe, canvas, node, workflow, Agent, prompt, model, skill, credit | kept as is |
| scene / shot | cảnh / cảnh quay |
| ending | kết thúc |
| interactive film | phim tương tác |

## Han text intentionally left

- `zh` locale dictionaries (including the `zh-CN` block of `web/src/i18n/muse-pool.ts`) and `isZh ? '中文'` branches (the Chinese side of every pair). The Muse Pool card reads `useI18n().musePool`; the `vi` dictionary overrides it with `musePoolText('vi-VN')`.
- The language picker label for Chinese.
- Prompts and system prompts sent to models (`server/voice-companion.ts`, `server/remake/*`, `server/agents/*`, `shared/agent-utils.ts`, `shared/canvas-quick-spawn.ts`, `shared/material-presets.ts`, `shared/interactive-templates.json`): changing them would change model behaviour.
- Test fixtures (`tests/`), docs, READMEs, skills and examples.
- Community case and template data loaded from remote sources (home, featured). Interactive gallery cards are translated through the overlay above; the story script of bundled templates is translated by the script overlay below.
- Regexes that detect Chinese input.

At runtime the UI scan (headless, `vi-VN`) finds no Han text on the app routes
other than the remote community data above.

## Coverage pass (follow-up)

- `shared/` and `web/src/i18n/` files that hold user-facing copy (`LIMITED_INLINE_FILES` in `web/vite-plugin-vi-inline.ts`) go through the same inline rewrite. Shared code that cannot import the web runtime calls `uiEnglish()` (`shared/node-validation-locale.ts`), which the web runtime backs with the catalog.
- Components that call `getTranslations(isZh ? 'zh-CN' : 'en-US')` must use `localeForZhFlag(isZh)` so vi-VN does not fall back to English.
- The plugin also rewrites object and array literals on the English side of a locale pair.
- `tests/localization-vi-browser.test.ts` opens the main routes, every settings section and the canvas context menu in vi-VN and fails on any visible text that has a Vietnamese catalog entry but is still English. It skips without `CHROME_PATH` or `web/dist`.
- Switching language still reloads the page (`reloadForViSwitch`): much copy is built at module load (constants, tables, store defaults), so a live switch would need every such site made reactive. Risk outweighs the gain.
- Kept in English on purpose: protocol and field names (`API Key`, `Base URL`, `Agent ID`, `Binary / Command`), brand and model names, React Flow built-in aria hints, model-facing prompt text.

## Upstream sync notes

Files upstream also edits and that carry fork changes: `web/src/store/useAppStore.ts`,
`web/src/store/uiPreferencesSync.ts`, `web/index.html`, `web/src/i18n/*.ts`,
`web/vite.config.ts`, `packages/opentv/vite.config.ts`, `server/projects/*`,
`server/index.ts`, `desktop/src/i18n.ts`. Re-run the two commands above after a merge.

After a merge, new dictionary leaves from upstream go into a dated catalog file
(for example `catalog-upstream-0-1-9.ts`). `tests/localization-vi-dictionary.test.ts`
compares every English leaf with its vi-VN value and fails on untranslated ones
(allowlist for brand and protocol names). New `shared/*.json` copy files need a
`vi-VN` entry; `catalog-shared-copy.ts` reads nested groups. New `shared/` or
`web/src/i18n/` files with inline copy go into `LIMITED_INLINE_FILES`.
