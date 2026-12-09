# torpor/driver-postgres

A database driver for [torpor/build](../../build)'s services
(`@torpor/build/services`), for Postgres: RDS, Supabase, Neon, or your own.
It uses the [postgres](https://github.com/porsager/postgres) client, whose
connection pool is made once, when the database is first used.

```ts
// site.config.ts
import { postgres } from "@torpor/driver-postgres";

site.db = postgres(); // reads DATABASE_URL
```

`db.client()` is the client's `sql` function, for an ORM (e.g. `drizzle-orm/postgres-js`).
On Cloudflare, connect through Hyperdrive by passing its binding's
`connectionString` as `url`.
