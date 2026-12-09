# torpor/driver-cloudflare

Cloudflare drivers for [torpor/build](../../build)'s services
(`@torpor/build/services`), through the bindings in `wrangler.toml`:

- `r2({ binding })`: file storage in an R2 bucket (default `BUCKET`)
- `cloudflareKv({ binding })`: Workers KV (default `KV`)
- `d1({ binding })`: a D1 database (default `DB`); `db.client()` is the
  `D1Database`, and D1 has no interactive transactions (use its `batch`)
- `cloudflareEmail({ binding, from })`: Email Service (default `EMAIL`)
- `cloudflareQueue({ bindings })`: Queues, through a producer binding per
  queue (default `QUEUE_<NAME>`, e.g. `QUEUE_EMAILS` for `emails`)

[torpor/adapter-cloudflare](../../adapters/adapter-cloudflare) uses these as
its defaults, so a Cloudflare site only needs this package to change their
options:

```ts
// site.config.ts
import { cloudflareEmail, d1 } from "@torpor/driver-cloudflare";

site.db = d1({ binding: "MAIN_DB" });
site.mail = cloudflareEmail({ from: "My Site <hello@example.com>" });
```
