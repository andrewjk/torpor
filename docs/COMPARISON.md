# What Torpor is missing

A survey of what other UI frameworks and metaframeworks offer that Torpor
doesn't, to help decide what to build next.

- **Torpor:** checked against the code at `@torpor/view` 1.8.0, December 2026.
  Each "missing" item was searched for in the packages, not just remembered.
- **Other frameworks:** described from their documentation and releases up to
  mid 2026. Svelte 5 and SvelteKit 2, Solid 1.9 and SolidStart, Vue 3 and Nuxt
  4, React 19 and Next.js 15/16, React Router 7 (formerly Remix), TanStack
  Router and Start, and Astro 5. Check the details before relying on them:
  these projects move quickly.

Each gap gets a rough priority:

- **High:** people choosing a framework will notice, or real apps will
  hit it soon.
- **Medium:** worth having, but there's a workaround.
- **Low:** niche, or a big project for the payoff.

## What Torpor already has

Gaps make more sense against what's there. In brief:

- **@torpor/view:**
  - Reactivity: fine-grained proxies with `$watch`, `$run`, `$cache`, `$peek`,
    `$batch` and `$stream`, plus `$async`/`$pending`/`$refresh` for async
    getters. Dates, Maps, Sets and URLs are reactive too.
  - Template blocks: `@if`, keyed `@for`, `@switch`, `@await` boundaries,
    `@try` error boundaries and `@error`.
  - Components: two-way bindings (now with the `&{$state.x}` shortcut),
    slots and fills, `$context`, scoped `@style`, transitions, `onmount`, and
    `<@element>`, `<@component>` and `<@portal>`.
  - Rendering: SSR with hydration, including server `@await`.
- **@torpor/build:**
  - Routing: file- or code-based, with typed `route()` paths, `[id]` and
    `[...rest]` segments, layouts, error pages and hooks (`_hook`).
  - Data: page and layout loads on the server and client. Promise values are
    streamed after the page as deferred data.
  - Forms: actions with progressive enhancement and CSRF checks.
  - Server: sessions, flash messages, cookies and headers, and middleware.
  - APIs: endpoints with schema validation, typed calls by route
    (`query`, `command`, `action`), and OpenAPI generation
    (`tb --openapi`).
  - Navigation and output: client navigation with prefetching and scroll
    restoration, opt-in view transitions, prerendering, cache headers, a base
    path, sitemaps and SEO helpers.
  - i18n: locale urls (`/fr/about`) from `site.i18n`, with `$page.locale`,
    localized links, locale detection, `hreflang` links and per-locale
    prerendering. Messages are left to a library (Paraglide).
  - Security: a Content Security Policy (`site.csp`) with a nonce per
    response or hashes (always hashes for prerendered pages), and
    `$page.nonce` for components' own inline scripts.
  - Adapters: Node, Cloudflare and Electron.
- **Tooling:**
  - An early browser devtools extension in `dev-tools/`.
  - A language server and VS Code extension, `torp-check` type checking, and
    a Prettier plugin.
  - Highlighting via TextMate and Shiki, and a bundler plugin (`unplugin`).
  - `create-build` scaffolding and `@torpor/embed` for components authored at
    run time.
- **@torpor/ui:** a large set of unstyled components, including data grid,
  calendar, command palette, combo box, tree, virtual list, drag and drop, and
  motion helpers. It's bigger than what most frameworks ship first-party.

## Part 1: The component framework (@torpor/view)

Compared with Svelte 5, Solid, Vue 3 and React 19.

| Feature                                 | Torpor | Svelte 5                  | Solid               | Vue 3                        | React 19          |
| --------------------------------------- | ------ | ------------------------- | ------------------- | ---------------------------- | ----------------- |
| Fine-grained reactivity                 | Yes    | Yes (runes)               | Yes (signals)       | Yes (refs/proxies)           | No (re-render)    |
| SSR + hydration                         | Yes    | Yes                       | Yes                 | Yes                          | Yes               |
| Streaming HTML with out-of-order chunks | No     | No (SvelteKit: data only) | Yes                 | Partly (Suspense)            | Yes               |
| Server-only components (no client JS)   | No     | No                        | Partly (islands)    | No                           | Yes (RSC)         |
| Browser devtools                        | Partly | Yes (community)           | Yes                 | Yes (official)               | Yes (official)    |
| Custom elements output                  | Yes    | Yes                       | Yes (solid-element) | Yes                          | Yes (consumes)    |
| List reorder animation (FLIP)           | Yes    | Yes (`animate:`)          | Via libraries       | Yes (`TransitionGroup`)      | Via libraries     |
| Keep-alive (cache unmounted subtrees)   | No     | No                        | No                  | Yes (`KeepAlive`)            | Yes (`Activity`)  |
| Custom renderers (non-DOM targets)      | No     | No                        | Yes (universal)     | Yes (`createRenderer`)       | Yes (reconcilers) |
| Lazy components / code splitting helper | Yes    | Via `{#await import()}`   | Yes (`lazy`)        | Yes (`defineAsyncComponent`) | Yes (`lazy`)      |
| Error boundaries                        | Yes    | Yes                       | Yes                 | Yes                          | Yes               |
| Async boundaries                        | Yes    | Yes                       | Yes (Suspense)      | Yes (Suspense)               | Yes (Suspense)    |
| Component testing library               | Yes    | Yes                       | Yes                 | Yes                          | Yes               |

### High

- **Browser devtools.** There's a start: `dev-tools/` holds a WXT browser
  extension (version 0.0.1, marked work in progress) that adds a Torpor panel.
  It reads the dev context the page exposes in dev mode
  (`Symbol.for("t_dev_context")`). The panel lists the boundary tree with
  details, highlights a boundary's elements on hover, and shows recent
  updates and events, refreshed by hand. What it's missing compared with Vue
  Devtools and Solid's devtools:
  - inspecting and editing a component's props, state and context;
  - which effects ran, what triggered them, and how long they took;
  - a timeline of updates;
  - @torpor/build's routes, `$page` and load data;
  - a Firefox build and store listings.

  It also sits outside `packages/`, so it isn't in the workspace and isn't
  released with the rest. Moving it to `packages/devtools` would get it
  built, checked and released (as a zip for the stores) like the other
  packages.

### Medium

- **Streaming HTML.** On the server, `@await` boundaries resolve before the
  response is sent: the page waits for its slowest boundary. Only the data
  layer streams, as deferred promises after the page. Solid and React stream
  the `with` (fallback) markup first, then send each boundary's content as it
  resolves. Torpor's sentinel-based server `@await` already renders each
  boundary separately, so streaming it out of order may be a moderate step.

### Low

- **Keep-alive.** A way to keep a subtree's DOM and state while it's hidden
  (tabs, back-navigation caches). Vue's `KeepAlive` and React's `Activity`
  show the use cases. Regions could be detached rather than cleared.
- **Server-only components.** Components that render on the server and send
  no client code, like React Server Components or Astro's default. This is a
  big architectural change. Islands (Part 2) get most of the benefit for much
  less work.
- **Custom renderers.** Rendering to canvas, terminals or native views. The
  compiler emits DOM calls directly, so this would mean a second back end.
- **Standard signals interop.** If the TC39 signals proposal lands, adapting
  `$watch`'s signals to it would let Torpor share state with other libraries.
  Wait for it to stabilise.

## Part 2: The metaframework (@torpor/build)

Compared with SvelteKit, Next.js, Nuxt, SolidStart, React Router 7, TanStack
Start and Astro.

| Feature                              | Torpor | SvelteKit              | Next.js       | Nuxt          | SolidStart   | React Router 7 | TanStack Start | Astro         |
| ------------------------------------ | ------ | ---------------------- | ------------- | ------------- | ------------ | -------------- | -------------- | ------------- |
| File-based routing                   | Yes    | Yes                    | Yes           | Yes           | Yes          | Yes (opt-in)   | Yes            | Yes           |
| Typed route paths                    | Yes    | Partly                 | Yes           | Yes           | No           | Yes            | Yes            | No            |
| Typed, validated search params       | Yes    | No                     | No            | No            | No           | No             | Yes            | No            |
| Route groups / optional segments     | Yes    | Yes                    | Yes           | Yes           | Yes          | Yes            | Yes            | No            |
| Navigation lifecycle hooks           | Yes    | Yes                    | Partly        | Yes           | Partly       | Yes            | Yes            | Yes           |
| Pending navigation state             | Yes    | Yes                    | Yes           | Yes           | Yes          | Yes            | Yes            | No            |
| Loader data caching (staleTime etc.) | Partly | No                     | Yes           | Yes           | Yes          | No             | Yes            | n/a           |
| Typed server calls, see Part 3       | Yes    | Yes (remote functions) | Yes (actions) | Partly        | Yes          | Partly         | Yes            | Yes (actions) |
| Form actions, progressive            | Yes    | Yes                    | Yes           | No            | Yes          | Yes            | Partly         | Yes           |
| Islands / partial hydration          | Partly | No                     | Partly        | Partly        | No           | No             | No             | Yes           |
| Image optimization                   | Yes    | Yes (enhanced-img)     | Yes           | Yes           | No           | No             | No             | Yes           |
| Font optimization                    | No     | No                     | Yes           | Yes           | No           | No             | No             | Yes           |
| i18n routing                         | Yes    | No                     | Yes           | Yes (module)  | No           | No             | No             | Yes           |
| Content collections / Markdown pages | Partly | Via mdsvex             | Via MDX       | Yes (Content) | Via MDX      | Via MDX        | No             | Yes           |
| Incremental regeneration (ISR)       | No     | Yes (Vercel)           | Yes           | Yes           | Partly       | No             | Partly         | Partly        |
| WebSockets / realtime                | No     | No (experimental)      | No            | Yes (Nitro)   | Yes (Nitro)  | No             | Partly         | No            |
| CSP nonces / hashes                  | Yes    | Yes                    | Yes           | Yes (module)  | No           | No             | No             | Yes           |
| Typed env variables                  | Partly | Yes                    | Partly        | Yes           | No           | No             | No             | Yes           |
| Background tasks / cron              | No     | No                     | No            | Yes (Nitro)   | Yes (Nitro)  | No             | No             | No            |
| Deployment adapters                  | 4      | Many                   | Many          | Many (Nitro)  | Many (Nitro) | Many           | Many (Nitro)   | Many          |
| OpenAPI generation                   | Yes    | No                     | No            | Partly        | No           | No             | No             | No            |

### High

- **More deployment adapters.** Node, Cloudflare, Electron and static files
  leave out Vercel, Netlify, Deno, Bun and AWS Lambda. Nuxt, SolidStart and
  TanStack Start get dozens of targets from Nitro. Either write the common
  ones, or emit a standard fetch handler and document wrapping it.

### Medium

- **Islands and partial hydration.** A `lazy` component can wait to load its
  code and hydrate until it's visible or the browser is idle
  (`lazy(loader, { hydrate: "visible" })`), like Astro's `client:visible`
  and `client:idle`. But the rest of the page still hydrates in full, and its
  code is still sent: Astro sends no JS for components that aren't marked.
  Its server islands also defer slow, personalised parts. For content-heavy
  sites built with Torpor (docs, blogs, marketing pages), the next step
  would be pages (or layouts) that don't hydrate at all, apart from their
  `lazy` islands. `hydrate: "media"` and hydrating on interaction (with the
  event replayed) are also missing.
- **Content and Markdown.** Markdown already works: the docs site's blog
  reads `.md` files with a `?raw` glob import, renders them with a parser
  (allmark) in a load function, and shows them with `@html`, in about 100
  lines. What's missing is components inside Markdown (it's plain HTML, so
  a page's scoped styles don't reach it either), typed content collections
  (each site writes its own frontmatter checks; Astro's content layer, with
  schemas, loaders and `getCollection`, is the design to copy), and
  `.md` files as routes without a load and a component.

### Low

- **i18n extras.** Next to Astro's i18n: fallbacks (showing the default
  locale's page when a translation is missing), a domain per locale, and
  translated slugs (`/fr/a-propos`). The locale routing itself is done.
- **Incremental regeneration.** Prerendering is all or nothing at build time.
  ISR (regenerate a prerendered page after N seconds, or on demand) mostly
  matters on hosts that support it. Cache headers with `stale-while-revalidate`
  already get part of the way.
- **WebSockets.** "Type-safe websocket communication" is in the build
  README's "Maybe" list. Nitro-based frameworks expose WebSocket routes
  through crossws. The Cloudflare adapter would need Durable Objects for it to
  mean much.
- **Background tasks.** Also in "Maybe". Nitro's tasks and scheduled jobs
  are the model, but most hosts already offer cron.
- **Fonts.** Self-hosting and preloading fonts with fallback metrics, as
  `next/font` and Astro's fonts API do. Nice to have; easy to do by hand.

## Part 3: Calling server code from the client

How client code reaches the server is where metaframeworks have moved most in
the last two years. React, Svelte and Solid now let you write a function on
the server and call it from a component like any other function. That's the
feature people are most likely to ask about when they compare Torpor with
SvelteKit or Next.js.

Torpor deliberately doesn't hide a fetch behind a function call. Server code
stays in route files, and the client calls it by URL, with a type-only import
for the types. The call is typed, but it's still clear that it crosses to the
server. Those calls exist now; the gaps below are in what surrounds them.

### What Torpor has

- **Endpoints:** `+server` routes with schema validation for the query and
  body.
- **Typed calls by route:** `query` for an endpoint's `get`, `command` for
  its other methods, and `action` for a page's actions:

  ```ts
  import type posts from "@/routes/api/posts/[id]/+server";
  import type page from "./+page.server";

  const post = await query<typeof posts>("/api/posts/[id]", { params: { id } });
  await command<typeof posts>("/api/posts/[id]", { id }).patch({ body });
  const result = await action<typeof page>("/posts/[id]", { id }).save({ form });
  ```

  The route file comes in as a type-only import, so no server code reaches
  the client. The route is read from the file's annotation, so a wrong URL
  is a compile error, and the build checks it against the file's location.
  Params, queries, bodies and results are typed by the route, the schemas
  and the responses. Queries share requests in flight, keep results for a
  `staleTime`, and re-run their `$async` getters when invalidated or after
  a form action. `makeApi` is the older form, with the route written
  twice.

- **Form actions:** with progressive enhancement through `<Form>`, or called
  from code with `action`. A successful action's response carries the
  page's refreshed server data, so the page re-renders without a second
  request (single-flight). Loads that stream deferred values still take a
  second request. `<Form>` exposes its pending state as `$slot.pending`,
  and `action` and `command` callers have a reactive `pending` count.
- **Server-only imports blocked:** a client import of a `.server` or
  `~server` file fails the build.

### What the others do

| Framework       | Mechanism                                                                       | Validation           | Works without JS         | Refreshing data afterwards                                                 |
| --------------- | ------------------------------------------------------------------------------- | -------------------- | ------------------------ | -------------------------------------------------------------------------- |
| React / Next.js | `"use server"` functions (Server Functions / Actions)                           | By hand              | Yes, as `<form action>`  | `revalidatePath`/`revalidateTag`, in the same response                     |
| SvelteKit       | Remote functions: `query`, `form`, `command`, `prerender` in `.remote.ts` files | Standard Schema      | Yes, `form`              | Single-flight: a `form`/`command` refreshes chosen queries in its response |
| SolidStart      | `"use server"` functions, wrapped in `query()` and `action()`                   | By hand              | Yes, actions on `<form>` | Single-flight, with keyed `revalidate`                                     |
| TanStack Start  | `createServerFn()` with `.inputValidator()`, `.middleware()`, `.handler()`      | Any schema library   | No                       | By TanStack Router invalidation or TanStack Query keys                     |
| Astro           | Actions: `defineAction({ input, handler })`, called as `actions.name()`         | Zod                  | Yes, `accept: "form"`    | Page reload, or by hand                                                    |
| React Router 7  | A route's `action`, called by `<Form>` or `useFetcher`                          | By hand              | Yes                      | Loaders re-run automatically after an action                               |
| Nuxt            | `server/api` routes with inferred types for `$fetch`/`useFetch`                 | By hand (h3 helpers) | No                       | `refresh()` / `refreshNuxtData(key)`                                       |

Vue and Solid on their own have nothing built in: it's the metaframework's
job.

### What Torpor is missing

- **Queries kept while they're read.** SvelteKit keeps a query's result
  while a component uses it. Torpor's `query` shares requests in flight and
  keeps results for a `staleTime`, but doesn't know when its readers are
  gone, so sharing between reads that aren't concurrent needs a
  `staleTime`.
- **Typed action forms.** A page's `actions` map is keyed by string, so an
  action's schema doesn't type its event, and `action` takes loosely typed
  form values.
- **Refreshing chosen queries.** Torpor's single-flight refresh covers the
  page's loads. SvelteKit and SolidStart can also name the queries a
  mutation refreshes in the same response. Torpor's `invalidate` refreshes
  queries with a second request, and a `command` refreshes nothing by
  itself.
- **Batching.** SvelteKit's `query.batch` turns many calls in one tick (one
  per list row, say) into one request. That solves the N+1 problem that
  calling the server from components otherwise creates.
- **Optimistic state and server field errors.** React's `useOptimistic`
  and SolidStart's `useSubmission` show a mutation's expected result while
  it runs. Torpor has pending state (`<Form>`'s `$slot.pending`, and a
  `pending` count on `action` and `command` callers), but no optimistic
  updates, and `<Form>` doesn't map an action's schema issues onto its
  fields.
- **Middleware with typed context.** TanStack Start's middleware runs on
  both client and server, and adds typed context (the user, a database
  handle) to the functions after it. Torpor's middleware applies to routes,
  and doesn't type what it adds.

### A possible shape for the rest

Build on the calls rather than adding a second system:

- **Refreshing:** an action or command can name the queries to refresh, and
  their new data comes back in the same response, as the page's loads
  already do.
- **Transport:** the existing data-request and streaming code, so a query can
  return deferred promises.
- **Forms:** an action's schema issues are applied to `<Form>`'s fields,
  replacing hand-wired error state for most cases.
- **OpenAPI:** each call is to a real endpoint, so it already appears in the
  generated document, which none of the others offer.

## Part 4: Ecosystem and tooling

- **Scaffolding with choices.** `create-build` exists. `sv create` and
  `create-next-app` offer add-ons at creation time (testing, linting, auth,
  database, Tailwind). A few templates would help.
- **Documentation.** The docs site covers both @torpor/view and
  @torpor/build (routing, loading data, actions, API endpoints, hooks,
  sessions, caching, prerendering, navigation). It has no API reference
  generated from the types, and no tutorial that builds a whole app.
- **Playground.** There's a playground on the site. A shareable REPL link,
  like Svelte's or Solid's, gets used for bug reports and answers.
- **Agent skill / llms.txt.** `TORPOR_AGENTS.md` is a good base. Publishing
  it as `llms.txt` on the site, and as an installable skill as UI SDK does,
  would help people building Torpor apps with agents.
- **Auth.** No recipe or package. Lucia-style guides (SvelteKit), Auth.js
  integrations and Better Auth adapters are what people look for. Sessions
  are already there; a documented pattern may be enough.
- **Linting.** There are no Torpor-specific lint rules (missing `@key`,
  unused props, accessibility checks in templates). Svelte's compiler warns on
  accessibility issues in markup, which is a cheap win.

## Ideas worth borrowing from TanStack and Astro

These two are built differently from Torpor, which is why they have the
most to teach.

### From TanStack Router and Start

- **Search params as typed state.** Torpor now has a `search` schema on
  page endpoints, `$page.search`, and `setSearch()`. `route()` doesn't take
  search params yet.
- **Route context.** Each route can add to a typed context that its
  children and loaders receive (`beforeLoad` returns it). Torpor's loads get
  their parents' merged data, but it isn't typed per route.
- **Preloading by intent, with a cache.** Preload on hover or touch, then
  keep the result for `preloadStaleTime`. Torpor prefetches on hover, and a
  page's `staleTime` keeps prefetched and loaded data, but there's no
  background revalidation (stale-while-revalidate) yet.
- **Server function middleware.** Composable middleware with typed context,
  shared by server functions and routes, on both client and server.
- **Pending UI thresholds.** `pendingMs` and `pendingMinMs` keep a spinner
  from flashing on fast navigations. It's a small detail people notice.

### From Astro

- **Islands with hydration directives.** `client:load`, `client:idle`,
  `client:visible` and `client:media` on any component. Torpor has `idle`
  and `visible` for `lazy` components; see above.
- **Server islands.** `server:defer` renders the static page from cache and
  fills personalised parts with a later request.
- **Content collections.** Schema-validated content from files or any
  loader, typed in components.
- **Actions.** Typed server functions with validation that work with plain
  forms, and with JavaScript for richer UI. Close to Torpor's form actions
  and `action` calls.
- **Prefetch strategies.** `hover`, `tap`, `viewport` and `load`, set per
  link or site-wide.
- **Env schema.** `astro:env` declares variables with types, server or
  client visibility, and secrets checked at startup.

## Suggested order

Ordered by value for the work, with the earlier items small.

1. Refreshing chosen queries in a mutation's response, then optimistic
   updates and server field errors in `<Form>` (Part 3).
2. Vercel/Netlify adapters, or a documented fetch-handler wrapper.
3. Devtools: move `dev-tools/` into `packages/`, then add props/state
   inspection and effect tracing.
4. Pages that don't hydrate apart from their `lazy` islands, from Astro.
5. Streaming HTML for server `@await`.
6. i18n fallbacks and domains, and components in Markdown or
   typed content collections, as demand appears.
