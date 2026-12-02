---
"@torpor/view": minor
---

!Feat: put props, context and slots first in client components and slot renders, as on the server

BREAKING: A compiled client component is now called `(props, context, slots, parent, anchor)` and a slot render `($slot, context, parent, anchor)`; code that calls components or slot renders directly, or writes them by hand, must use the new order (`mount`, `hydrate` and `.torp` files are unchanged).
