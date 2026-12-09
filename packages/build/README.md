# torpor/build

A framework for building sites and apps with Torpor, built on
[Vite](https://vite.dev).

## Installation

Use `npm` (or your preferred package manager) to create a starter project:

```bash
npm init @torpor/build@latest my-project
cd my-project
npm install
npm run dev
```

## Features

- **Routing:** file-based (`site.addRouteFolder`) or in code
  (`site.addRoute`), with `[id]`, `[...rest]` and optional `[[lang]]`
  segments, route groups, layouts, error pages and type-safe URLs with
  `route()`
- **Data:** load functions on the server (`+page.server.ts`) and the client
  (`+page.ts`), for pages and layouts. Promise values are streamed to the
  page after it's sent. Typed, validated search params, and data kept on the
  client for a page's `staleTime`
- **Forms:** form actions that work without JavaScript, with progressive
  enhancement through `@torpor/ui`'s `Form`, or called from code with
  `action`
- **API endpoints:** `+server.ts` handlers with schema validation
  (`@torpor/build/schema`), typed calls (`query`, `command`) and OpenAPI
  generation
- **Requests:** folder hooks (`_hook.server.ts`), middleware, sessions,
  flash messages, cookies and response helpers (`@torpor/build/response`)
- **Navigation:** client-side navigation with prefetching, scroll
  restoration and optional view transitions, `$page.navigating` for pending
  UI, and `beforeNavigate`/`afterNavigate` hooks (`@torpor/build/nav`)
- **Output:** prerendering, cache headers, a base path, page size budgets,
  sitemaps and SEO helpers (`@torpor/build/discovery`), and validated
  environment variables (`@torpor/build/env`)
- **i18n:** locale urls (`/fr/about`) from `site.i18n`, with `$page.locale`,
  localized links, locale detection and `hreflang` links
- **Security:** a Content Security Policy from `site.csp`, with nonces (or
  hashes, for prerendered pages) for the scripts and styles Torpor writes
- **Page state:** `$page` (`let { $page } = $context`), with the url, status,
  search params, form result, flash message, error and page meta
- **Adapters** for deployment targets:
  [Node](../adapters/adapter-node),
  [Cloudflare](../adapters/adapter-cloudflare),
  [Vercel](../adapters/adapter-vercel),
  [Netlify](../adapters/adapter-netlify),
  [Electron](../adapters/adapter-electron) and
  [static files](../adapters/adapter-static)
- **Testing:** `runTest` (`@torpor/build/test`) runs a route and returns its
  response

See the [documentation](https://torpor.dev/build) for details.

## Command line

The `tb` command runs a site:

- `tb --dev` starts the dev server
- `tb --build` creates a production build
- `tb --preview` previews the production build
- `tb --check` type checks the site, including its `.torp` files
- `tb --openapi [outFile]` generates an OpenAPI document

## Folder structure

A typical site:

```
site.config.ts      the Site, its routes and its adapter
src/
	site.html       the HTML template
	assets/         styles, images and other static files
	routes/         pages, layouts and endpoints (see below)
	views/          components
	lib/            shared code
```

## Routing

Each folder in `src/routes` maps to a URL path, and each file in it handles a
part of the request:

```
routes/
	+page.ts                → /
	about/+page.ts          → /about
	posts/[id]/+page.ts     → /posts/123
	[[lang]]/help/+page.ts  → /help or /en/help
	(app)/admin/+page.ts    → /admin
	api/posts/+server.ts    → /api/posts
```

`[[lang]]` is an optional segment: its param is `undefined` when it's left
out. A folder in parentheses, like `(app)`, is a route group: it doesn't add to
the URL, but its layouts, error page and hooks apply to the routes in it. Code
routes can use both, e.g. `site.addRoute("/(app)/admin", { page })`.

- `+page.ts`: the page's component, plus an optional client load
- `+page.server.ts`: a server-only load and form actions
- `+server.ts`: an HTTP endpoint with no UI
- `_layout.ts` and `_layout.server.ts`: a layout for every route in the
  folder and below it
- `_error.ts`: the page shown when a request in the folder fails
- `_hook.server.ts`: runs before and after every request below it

Server files never go to the browser: if client code imports one (or any
other `*.server.ts` file), the build fails and names both files. Put what both
sides need, like a schema, in a separate file. `import type` is fine.

A page endpoint exports its component:

```ts
// src/routes/posts/[id]/+page.ts
import component from "@/views/Post.torp";
import { type PageEndPoint } from "@torpor/build";

export default {
	component,
} satisfies PageEndPoint<"/posts/[id]">;
```

Small sites can add routes in code instead:

```ts
// site.config.ts
import { node } from "@torpor/adapter-node";
import { Site, ok } from "@torpor/build";

const site = new Site();
site.adapter = node;

site.addRoute("/", {
	page: "./src/Counter.torp",
});
site.addRoute("/api/time", {
	server: { get: async () => ok({ time: Date.now() }) },
});

export default site;
```

## Layouts

A `_layout.ts` in a route folder wraps every page in and below that folder:

```ts
// src/routes/_layout.ts
import component from "@/views/Layout.torp";
import { type PageEndPoint } from "@torpor/build";

export default {
	component,
} satisfies PageEndPoint;
```

The layout component renders the page through a `<slot />`:

```html
<!-- src/views/Layout.torp -->
<header>...</header>
<main>
	<slot />
</main>
```

Layouts nest: a `docs/_layout.ts` wraps the pages in `docs`, inside the root
`_layout.ts`. A layout can also load its own data with a sibling
`_layout.server.ts`.

**What a layout sees:**

- `$props.data` -- the merged output of every load that ran for the page it's
  wrapping: each layout's own load, plus the page's. On a client-side
  navigation that keeps the layout on screen, its `$props.data` is pointed at
  the new page's data, so a layout can branch on page data and stays correct
  after navigations (a full page load already re-renders it with fresh data).
- `$page` -- through `let { $page } = $context`: the page state (`url`,
  `status`, `form`, `flash`, `error`, `meta`), kept current on every
  navigation.
- `$page.meta` -- static data a page declares for its layouts, e.g.
  `meta: { bare: true }` in the page's endpoint (`+page.ts`). Use it to leave
  elements out for particular pages (a header for most pages, none on sign-in)
  without those pages having to run a load.

A layout renders before its `<slot />`, and on client-side navigation it is
reused rather than re-created: it renders once, and its data follows the page
being shown. When a page (or an error page) can't load its data -- offline, or
the server is down -- it renders over the live layouts, which keep the last
good page's data.

## Hooks and middleware

A `_hook.server.ts` runs around every request in its folder and the folders
below it. Its `enter` function runs first, and can return a response to stop
the request (to redirect someone who isn't signed in, say). Its `exit`
function runs afterwards, even when the request failed. Anything set on
`event.appData` is available to the layouts, pages and endpoints of the same
request.

A request runs the site's global middleware (`site.middleware`) first, then
the folder hooks from the root down, then the route's own `middleware`, then
the load, action or endpoint.
