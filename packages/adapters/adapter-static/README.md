# torpor/adapter-static

A @torpor/build adapter for deploying a site as static files.

## Installation

Install the adapter using `npm` (or your preferred package manager):

```bash
npm install @torpor/adapter-static
```

Then use the adapter in your `site.config.ts`:

```ts
import { staticSite } from "@torpor/adapter-static";
import { Site } from "@torpor/build";

const site = new Site();
site.adapter = staticSite();
```

`tb --build` then prerenders the site into `dist/client`, which any static
host can serve (GitHub Pages, Netlify, Cloudflare Pages, S3, nginx etc).
`tb --preview` serves that folder the way a static host would.

## What gets built

- Every page is prerendered, unless it (or a layout, or `site.prerender`)
  sets `prerender: false`. Dynamic routes list their params with
  `prerender: { params: [...] }` on their endpoint
- Each page gets a `~server.json` file next to its `index.html`, holding the
  data from its server loads and its layouts'. Client-side navigation reads
  these files instead of asking a server
- The `_error` page, if the site has one, is written to `404.html` and
  `500.html`

Server loads run once, at build time, so their data is fixed until the next
build.

## Strict mode

The build fails when part of the site needs a server: a page that wasn't
prerendered (it opted out, or redirected), a `+server` endpoint, or a page
with form actions. To build anyway, with warnings (e.g. when another host
serves those routes), turn strict mode off:

```ts
site.adapter = staticSite({ strict: false });
```

## Hosting under a subpath

Set `site.basePath` (e.g. `"/my-repo"` for a GitHub Pages project site) and
deploy `dist/client` to that path. On GitHub Pages, add an empty `.nojekyll`
file so that folders starting with `_` are served.
