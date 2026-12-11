# Sketch: server-rendered pages

Status: built, as sketched here (see the site's Build → Server Pages page
for the user docs). Differences from the sketch: layouts get only their own
data on server pages (the page's data never leaves the server), `@await`
values are stripped from the HTML outside islands, and islands are marked by
`<!--t-island:{"module","hydrate","props"}-->` / `<!--/t-island-->` comments
(hydrated with view's `hydrateBetween`), `serverHtml` lives in
`@torpor/view` while the island and head handling lives in
`@torpor/build/src/nav/serverPage.ts`, which is loaded on demand. Follows from Ryan Carniato's Solid 2
talk ("the cost isn't hydration, it's shipping a client for content the
server owns") and the "pages that don't hydrate apart from their `lazy`
islands" item in [COMPARISON.md](COMPARISON.md).

## The problem

Every Torpor page pays for its content twice. A blog post is sent as HTML,
then again as data (`<script id="t-server-data">`), and the page component's
code is sent so the browser can hydrate it. For pages whose content is the
server's (posts, docs, product pages, search results), the browser never
needs that data or code, except for the few interactive parts.

`lazy(..., { hydrate: "visible" | "idle" })` already defers an island's code,
but the rest of the page still hydrates in full, and its code and data are
still sent.

## Why "mark it server-owned" looked pointless

The difficulty is layouts, and that worry is half right.

- **Layouts stay mounted and react to navigation.** Client navigation
  (`nav/navigate.ts`) keeps each layout that's shared with the next page,
  clears its slot, and renders the next page into it. Each layout reads
  `$page` (active links, titles), and gets the page's data. A layout that
  doesn't hydrate can't do any of that, and most of a layout's markup is
  the interactive shell (menus, theme toggles, search). Making layouts
  server-owned buys little.
- **But pages don't have that problem.** A page is replaced wholesale on
  every navigation. It's the part that changes, and the part with the
  content. If the page is the server's, client navigation just needs the
  next page's HTML instead of its data and code.

So ownership is per route, not per file type: **layouts stay client
components, and a page can be server-rendered.** The router's job changes
from "render the page component into the layout's slot" to "fill the slot
with whatever the route provides": a client component, or server HTML.

## The proposal

### Opting in

A page endpoint flag, next to `prerender`:

```ts
// +page.ts
export default {
	render: "server",
} satisfies PageEndPoint;
```

A site-wide default, keyed by path like `prerender`, would suit docs and
blog sections: `site.render = { "/blog/**": "server" }`.

### First load

1. The server renders the whole document as now, but wraps the page's HTML
   in markers (`<!--t-page-->…<!--/t-page-->`).
2. The page's entry in `t-server-data`'s `loads` array is left out. The
   payload is already per route entry (layouts, then the page), so the
   layouts' data is still sent and the page's isn't.
3. Layouts hydrate as usual. At their `<slot>`, hydration adopts the marked
   range as an opaque region: nothing is created and nothing is hydrated,
   like a `lazy` block whose code hasn't arrived.
4. The page component isn't in the client bundle. The client route entry
   records only `render: "server"`.

### Client navigation to a server page

1. The router fetches the URL with a header (e.g. `x-torpor-page: html`).
2. The server runs the hooks and loads as usual, renders only the page
   component, and replies with JSON:
   `{ html, head, status, meta, layoutLoads, islands }`.
3. The router commits as it does now: the reused layouts get the new layout
   data and `$page`, the slot is cleared, and `html` is inserted as an
   opaque region. Prefetching on hover or focus fetches the same response.

Navigating to a client page from a server page, or the other way, is just
a slot refill, so the two mix freely in one site.

### Islands

Inside a server page, a `lazy` component is an island:

- The server wraps its HTML in a marker that carries its chunk URL and its
  props as JSON (`<!--t-island:{"src":…,"props":…}-->`). Only the props of
  the islands that rendered are sent, not the page's data.
- On load, and after each fragment is inserted, the client finds the markers
  and hydrates each island with the existing late-hydration path, keeping
  `hydrate: "visible" | "idle"`.

The limits of the first version:

- Props must be JSON-serializable, with no functions.
- Islands get `$page` context but no context from the server page's
  components.
- Slot content passed to an island is static HTML.

### Forms, refreshes and errors

- **Forms** work without JavaScript already. With it, a document-level
  submit listener enhances the forms inside server pages: it posts the
  action, then re-fetches the page's HTML (the same as `invalidate`).
- **`$refresh` and invalidation** re-fetch the page's HTML and replace the
  region. Islands inside it are hydrated afresh, so their state resets. A
  later version could morph the HTML and keep islands by key.
- **Errors** render the error page as they do now (as a server page, if the
  route's error component is flagged).

### Tooling

- **Dev:** editing a server page re-fetches its HTML, which is simpler than
  component HMR.
- **Prerendering:** each prerendered server page also writes its fragment
  JSON, so client navigation works on static hosts.
- **Per-page JS report:** server pages should show only the layouts' and
  islands' code, which makes the saving visible.

## What it costs

- **build:** the endpoint flag, leaving server pages out of the client
  manifest, the fragment response, the router's opaque slot fill, and the
  delegated form handling.
- **view:** opaque regions during hydration (mostly there, from `lazy`), and
  island markers with props on the server.
- **One behaviour change, for server pages only:** layouts no longer see the
  page's data, only their own data and `$page`. A layout showing the page's
  title would use `$page.meta` instead.

## Later steps

1. **`@server { … }` blocks inside client pages.** This is finer-grained,
   but much harder: the compiler would have to prove that the data read
   inside the block isn't needed anywhere else, before leaving it out of
   the payload. Server pages with islands first.
2. **Server functions that return HTML** (HTMX-style partial updates). With
   fragments and opaque regions in place, this is small.
3. **Live HTML** over SSE or WebSockets: a server page, or a block of one,
   that streams updates (the talk's chat demo). It builds on 1 and 2 and
   `$stream`.

## How to judge it

Use the site's docs and blog pages as the test case: client layouts with the
sidebar and header, and server pages with the content. Compare their JS and
HTML bytes before and after, and check that navigation, prefetching and the
code-preview islands keep working.
