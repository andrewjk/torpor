# torpor/adapter-netlify

A @torpor/build adapter for deploying to [Netlify](https://www.netlify.com).

## Installation

Install the adapter using `npm` (or your preferred package manager):

```bash
npm install @torpor/adapter-netlify
```

Then use the adapter in your `site.config.ts`:

```ts
import { netlify } from "@torpor/adapter-netlify";
import { Site } from "@torpor/build";

const site = new Site();
site.adapter = netlify;
```

A site with no `site.adapter` uses this adapter when it's installed and built
on Netlify.

Set the build command, and the publish directory to `dist/netlify/static`
(or the `netlify/static` folder in `site.output`), in `netlify.toml`:

```toml
[build]
command = "npm run build"
publish = "dist/netlify/static"
```

`tb --build` writes:

- the client files and prerendered pages to `dist/netlify/static`, which
  Netlify serves first (hashed assets are cached for a year, with a
  `_headers` file, which keeps the rules of a `_headers` file in `src/public`)
- the server, bundled into one file, to `dist/netlify/server`
- a function that serves every other request through it,
  `.netlify/v1/functions/torpor-server.mjs` (with Netlify's
  [Frameworks API](https://docs.netlify.com/build/frameworks/frameworks-api/))

Add `.netlify` to `.gitignore`. `tb --preview` runs the build on Node.

## Schedules

Each of the site's schedules (`site.addSchedule`) gets a
[scheduled function](https://docs.netlify.com/build/functions/scheduled-functions/),
`torpor-schedule-<n>.mjs`. Schedules are in UTC, as torpor's are, and scheduled
functions only run on published deploys.

## The request's context

Netlify's context for the request (with e.g. the client's address,
`context.ip`, and `context.geo`) is `globalThis.adapter.context`.

## Limitations

- Packages with native code (e.g. an SQLite driver) can't be bundled into the
  server, so they won't work on Netlify.
- There are no default service drivers: set the ones the site uses (e.g.
  `@torpor/driver-postgres` for `site.db`, `@torpor/driver-s3` for
  `site.storage`).
- Queue consumers (`site.addQueue`) aren't run.
