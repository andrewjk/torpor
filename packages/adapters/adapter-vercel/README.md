# torpor/adapter-vercel

A @torpor/build adapter for deploying to [Vercel](https://vercel.com).

## Installation

Install the adapter using `npm` (or your preferred package manager):

```bash
npm install @torpor/adapter-vercel
```

Then use the adapter in your `site.config.ts`:

```ts
import { vercel } from "@torpor/adapter-vercel";
import { Site } from "@torpor/build";

const site = new Site();
site.adapter = vercel;
```

A site with no `site.adapter` uses this adapter when it's installed and built
on Vercel.

`tb --build` writes the site to `.vercel/output`, in Vercel's
[Build Output API](https://vercel.com/docs/build-output-api) layout, which
Vercel deploys as it is:

- the client files and prerendered pages in `static/`, served first (hashed
  assets are cached for a year)
- one Node.js function, `functions/index.func`, for every other request,
  with the server and its packages bundled into one file

Set the project's build command to `tb --build` (or your `build` script), and
add `.vercel` to `.gitignore`. `tb --preview` runs the build on Node.

## Options

`vercelAdapter(options)` makes an adapter with options for the function:

```ts
import { vercelAdapter } from "@torpor/adapter-vercel";

site.adapter = vercelAdapter({ maxDuration: 30, memory: 1024, regions: ["iad1"] });
```

`runtime` sets the Node.js version (`nodejs22.x` by default).

## Schedules

The site's schedules (`site.addSchedule`) become Vercel cron jobs, which call
the function at `/__torpor/schedule/<n>`. Set a `CRON_SECRET` environment variable:
Vercel sends it with each call, and the function won't run a job without it.
Schedules are in UTC, as torpor's are.

## Limitations

- Packages with native code (e.g. an SQLite driver) can't be bundled into the
  function, so they won't work on Vercel.
- There are no default service drivers: set the ones the site uses (e.g.
  `@torpor/driver-postgres` for `site.db`, `@torpor/driver-s3` for
  `site.storage`). The
  function's files are read-only, and its memory doesn't last between
  requests.
- Queue consumers (`site.addQueue`) aren't run.
