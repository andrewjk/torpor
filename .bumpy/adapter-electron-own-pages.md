---
"@torpor/adapter-electron": patch
---

!Fix: keep the window on the app's own pages, and only answer requests for the local host

BREAKING: Links and redirects to other sites now open in the user's browser instead of the app's window; list the origins the window must show (e.g. a sign-in provider) in the new `allowNavigation` option.
