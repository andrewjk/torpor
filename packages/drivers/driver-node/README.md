# torpor/driver-node

Node drivers for [torpor/build](../../build)'s services
(`@torpor/build/services`):

- `fsStorage({ dir })`: file storage in a folder on disk (default `storage`)
- `sqlite({ file })`: a SQLite database through Node's built-in `node:sqlite`
  (default `data.db`, or `:memory:`), with transactions

[torpor/adapter-node](../../adapters/adapter-node) uses these as its
defaults, so a Node site only needs this package to change their options:

```ts
// site.config.ts
import { sqlite } from "@torpor/driver-node";

site.db = sqlite({ file: "./db/site.db" });
```
