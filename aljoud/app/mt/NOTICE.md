# On-device translation

- `bergamot-translator-worker.js`, `bergamot-translator-worker.wasm`: Project Bergamot's engine, unmodified, from the npm
  package `@browsermt/bergamot-translator` 0.4.9 (source: https://github.com/browsermt/bergamot-translator).
  Mozilla Public License 2.0: `LICENSE` beside this file.
- The translation files (not in this folder; each device downloads its own once) are Mozilla's Firefox Translations models,
  Mozilla Public License 2.0 (source: https://github.com/mozilla/translations).
- `mt-worker.js` is this app's own.
