---
"@torpor/view": patch
---

Fix: a $cache getter that throws no longer makes later untracked reads subscribe an effect
