---
"@torpor/view": patch
"@torpor/embed": patch
---

Fix: ship ESM only, dropping the CommonJS build (require() loads the ESM on Node 20.19+)
