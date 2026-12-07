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
  - APIs: endpoints with schema validation, a typed API client
    (`makeApi`), and OpenAPI generation (`tb --openapi`).
  - Navigation and output: client navigation with prefetching and scroll
    restoration, opt-in view transitions, prerendering, cache headers, a base
    path, sitemaps and SEO helpers.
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

| Feature                                 | Torpor | Svelte 5                  | Solid               | Vue 3                        | React 19           |
| --------------------------------------- | ------ | ------------------------- | ------------------- | ---------------------------- | ------------------ |
| Fine-grained reactivity                 | Yes    | Yes (runes)               | Yes (signals)       | Yes (refs/proxies)           | No (re-render)     |
| SSR + hydration                         | Yes    | Yes                       | Yes                 | Yes                          | Yes                |
| Streaming HTML with out-of-order chunks | No     | No (SvelteKit: data only) | Yes                 | Partly (Suspense)            | Yes                |
| Server-only components (no client JS)   | No     | No                        | Partly (islands)    | No                           | Yes (RSC)          |
| State-preserving HMR                    | No     | Yes                       | Yes                 | Yes                          | Yes (Fast Refresh) |
| Browser devtools                        | Partly | Yes (community)           | Yes                 | Yes (official)               | Yes (official)     |
| Custom elements output                  | No     | Yes                       | Yes (solid-element) | Yes                          | Yes (consumes)     |
| List reorder animation (FLIP)           | No     | Yes (`animate:`)          | Via libraries       | Yes (`TransitionGroup`)      | Via libraries      |
| Keep-alive (cache unmounted subtrees)   | No     | No                        | No                  | Yes (`KeepAlive`)            | Yes (`Activity`)   |
| Custom renderers (non-DOM targets)      | No     | No                        | Yes (universal)     | Yes (`createRenderer`)       | Yes (reconcilers)  |
| Lazy components / code splitting helper | Partly | Via `{#await import()}`   | Yes (`lazy`)        | Yes (`defineAsyncComponent`) | Yes (`lazy`)       |
| Error boundaries                        | Yes    | Yes                       | Yes                 | Yes                          | Yes                |
| Async boundaries                        | Yes    | Yes                       | Yes (Suspense)      | Yes (Suspense)               | Yes (Suspense)     |
| Component testing library               | No     | Yes                       | Yes                 | Yes                          | Yes                |

### High

- **State-preserving HMR.** Editing a `.torp` file reloads the page. The
  bundler plugin has no `import.meta.hot` handling, so state, open dialogs and
  form input are lost on every save. Every framework above swaps the changed
  component in place. Torpor's regions and compiled component functions
  should make this doable: re-run the changed component's function into its
  own region, keeping `$watch` state where its shape is unchanged.
- **A testing library.** Torpor's own tests compile components through
  internal helpers (`importComponent`, `mountComponent`), and
  `@torpor/build/test`'s `runTest` only runs a route on the server. Apps need
  a `@testing-library/torpor` equivalent: `render(Component, { props, slots })`
  that compiles `.torp` files through Vitest's transform, with `rerender`,
  `unmount` and cleanup. Svelte, Solid, Vue and React all have one, and it's
  what new users reach for first.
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
- **List animations (FLIP).** Transitions cover enter and leave, but not items
  moving in a keyed `@for`. Svelte's `animate:flip` and Vue's
  `TransitionGroup` animate moves. `@torpor/ui/motion` has `measure`, which
  could be a starting point for an `animate` attribute on keyed items.
- **Custom elements.** There's no way to compile a component to a web
  component. It's a cheap way to let non-Torpor pages use Torpor components,
  and it would suit `@torpor/ui`.
- **Lazy components.** Code splitting works with `@await import(...)` and
  `<@component>`, but there's no helper that also preloads on intent, handles
  errors, and works with SSR. Solid's `lazy` and Vue's `defineAsyncComponent`
  are the models.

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
| Typed, validated search params       | No     | No                     | No            | No            | No           | No             | Yes            | No            |
| Route groups / optional segments     | No     | Yes                    | Yes           | Yes           | Yes          | Yes            | Yes            | No            |
| Navigation lifecycle hooks           | No     | Yes                    | Partly        | Yes           | Partly       | Yes            | Yes            | Yes           |
| Pending navigation state             | No     | Yes                    | Yes           | Yes           | Yes          | Yes            | Yes            | No            |
| Loader data caching (staleTime etc.) | No     | No                     | Yes           | Yes           | Yes          | No             | Yes            | n/a           |
| Server functions (RPC), see Part 3   | Partly | Yes (remote functions) | Yes (actions) | Partly        | Yes          | Partly         | Yes            | Yes (actions) |
| Form actions, progressive            | Yes    | Yes                    | Yes           | No            | Yes          | Yes            | Partly         | Yes           |
| Islands / partial hydration          | No     | No                     | Partly        | Partly        | No           | No             | No             | Yes           |
| Image optimization                   | No     | Yes (enhanced-img)     | Yes           | Yes           | No           | No             | No             | Yes           |
| Font optimization                    | No     | No                     | Yes           | Yes           | No           | No             | No             | Yes           |
| i18n routing                         | No     | No                     | Yes           | Yes (module)  | No           | No             | No             | Yes           |
| Content collections / Markdown pages | No     | Via mdsvex             | Via MDX       | Yes (Content) | Via MDX      | Via MDX        | No             | Yes           |
| Incremental regeneration (ISR)       | No     | Yes (Vercel)           | Yes           | Yes           | Partly       | No             | Partly         | Partly        |
| WebSockets / realtime                | No     | No (experimental)      | No            | Yes (Nitro)   | Yes (Nitro)  | No             | Partly         | No            |
| CSP nonces / hashes                  | No     | Yes                    | Yes           | Yes (module)  | No           | No             | No             | Yes           |
| Typed env variables                  | Partly | Yes                    | Partly        | Yes           | No           | No             | No             | Yes           |
| Background tasks / cron              | No     | No                     | No            | Yes (Nitro)   | Yes (Nitro)  | No             | No             | No            |
| Deployment adapters                  | 3      | Many                   | Many          | Many (Nitro)  | Many (Nitro) | Many           | Many (Nitro)   | Many          |
| OpenAPI generation                   | Yes    | No                     | No            | Partly        | No           | No             | No             | No            |

### High

- **Navigation lifecycle and pending state.** `$page` has `url`, `status`,
  `error`, `form`, `flash` and `meta`. There is no "navigating" state for a
  progress bar or a dimmed page, and no hooks before or after navigation. The
  only events are the `torpor:navigation-failed` and `torpor:submit-failed`
  failure events. SvelteKit's `beforeNavigate`/`afterNavigate`/`navigating`
  covers it: cancel to guard unsaved changes, track page views after, and show
  pending UI during. A `$page.navigating` (the target url, or null) and two
  cancelable events would be enough.
- **More deployment adapters.** Node, Cloudflare and Electron leave out
  Vercel, Netlify, Deno, Bun, AWS Lambda and static hosting as a named
  target. Nuxt, SolidStart and TanStack Start get dozens of targets from
  Nitro. Either write the common ones, or emit a standard fetch handler and
  document wrapping it. A static adapter on top of prerendering is the
  cheapest win.
- **Route groups and optional segments.** Folders like `(marketing)` that
  share a layout without adding to the url, and `[[lang]]` optional
  segments, aren't supported. Every file-routing framework here has them.
  Without groups, giving two sections different layouts means splitting the
  url space.
- **Image handling.** There is nothing for responsive images: no `srcset`
  generation, format conversion, size hints or lazy loading by default.
  Astro's `<Image>`, Next's `next/image` and SvelteKit's `enhanced:img` set
  the bar. A build-time `<Image src={import}>` in `@torpor/ui` or
  `@torpor/build`, using Vite's asset pipeline, would cover most uses.

### Medium

- **Islands and partial hydration.** Every page hydrates in full. Astro
  hydrates only marked components (`client:load`, `client:visible`,
  `client:idle`) and sends no JS for the rest. Its server islands also defer
  slow, personalised parts. For content-heavy sites built with Torpor (docs,
  blogs, marketing pages) this matters more than most features here. Torpor's
  region-based hydration may make "hydrate this subtree when visible"
  feasible without a separate islands architecture.
- **Loader caching.** Client navigation re-runs loads on every visit apart
  from reused layouts and prefetches, with no `staleTime`, background
  revalidation or manual invalidation by key. TanStack Router's loader cache
  (and TanStack Query under it) and Nuxt's `useFetch` keys are the models.
  `$async`/`$refresh` in view could make this feel native.
- **Typed, validated search params.** TanStack Router validates search params
  with a schema, types them, and gives update helpers
  (`navigate({ search: (prev) => ... })`). In Torpor, search params are raw
  `URLSearchParams` on `$page.url`. A `search` schema on a page endpoint,
  reusing `@torpor/build/schema`, would make filter/sort/pagination state
  safe and shareable.
- **i18n.** No locale routing, negotiation or message formatting. The build
  README lists it under "Maybe". Astro's i18n routing (prefix strategies,
  fallbacks) is a small, clear model to copy. Message formatting can stay a
  library choice.
- **Content and Markdown.** No way to write pages in Markdown, and no typed
  content collections. Astro's content layer (schemas, loaders,
  `getCollection`) is the best design here. Even `+page.md` support would
  help docs sites, Torpor's own included.
- **CSP.** No nonces or hashes for the inline scripts that hydration and
  deferred data emit. That blocks sites with a strict Content Security
  Policy. SvelteKit's `csp` config (auto nonces or hashes) is the model.

### Low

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
the server and call it from a component like any other function. This is a
**High** gap for Torpor, and the one most likely to come up when people
compare it with SvelteKit or Next.js.

### What Torpor has

- **Endpoints:** `+server` routes with schema validation for the query and
  body.
- **`makeApi`:** a typed client for one endpoint, like
  `makeApi<"/api/posts/[id]", typeof endpoint>("/api/posts/[id]", { id })`.
  It needs a type-only import of the endpoint and the route written twice,
  and every server call needs a route of its own.
- **Form actions:** with progressive enhancement through `<Form>`. After an
  action, the client puts the result in `$page.form` and re-runs the page's
  loads with a second request.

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

- **Server functions called like functions.** Writing server code next to
  the component or in a shared module, then calling it as
  `await savePost(input)`, with no route to name and no types to import by
  hand. The compiler or bundler plugin replaces the client import with a
  stub that sends a request to a generated endpoint.
- **Queries as well as mutations.** SvelteKit's split is the clearest:
  - `query` reads data, cached and deduplicated per argument, and refreshable;
  - `form` is a mutation with progressive enhancement;
  - `command` is an imperative mutation.
    Torpor's `$async` getters are a natural place for a query result to live.
- **Single-flight mutations.** A mutation's response carries the refreshed
  data for the queries on the page, saving the second request Torpor's form
  actions make. SvelteKit and SolidStart both do this.
- **Batching.** SvelteKit's `query.batch` turns many calls in one tick (one
  per list row, say) into one request. That solves the N+1 problem that
  calling the server from components otherwise creates.
- **Pending and optimistic state.** React's `useActionState`,
  `useFormStatus` and `useOptimistic`, SolidStart's `useSubmission` and
  SvelteKit's `form.pending`. Torpor's `<Form>` holds a submit while an async
  `onsubmit` runs, but exposes no pending state, field errors or optimistic
  updates in a general way.
- **Middleware for server functions.** TanStack Start's middleware runs on
  both client and server, and adds typed context (the user, a database
  handle) to the functions after it. Torpor's middleware applies to routes.

### A possible shape for Torpor

Build on what's there rather than adding a second system:

- **Files:** modules ending in `~server` already mean server-only in
  routing. A `~server` module's exported functions, wrapped in
  `query(schema, fn)`, `form(schema, fn)` or `command(schema, fn)`, could
  become remote functions. The plugin would turn a client import of one into
  a typed stub.
- **Validation:** `@torpor/build/schema`, which endpoints already use.
- **Transport:** the existing data-request and streaming code, so a query can
  return deferred promises.
- **OpenAPI:** each function is a real endpoint underneath, so it can appear
  in the generated document, which none of the others offer.
- **Forms:** a `form` function spreads onto `<Form>` and returns field issues,
  replacing hand-wired actions for most cases.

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

- **Search params as typed state.** See above. This is their biggest
  difference, and it fits Torpor's `route()` typing.
- **Route context.** Each route can add to a typed context that its
  children and loaders receive (`beforeLoad` returns it). Torpor's loads get
  their parents' merged data, but it isn't typed per route.
- **Preloading by intent, with a cache.** Preload on hover or touch, then
  keep the result for `preloadStaleTime`. Torpor prefetches on hover already,
  but drops prefetched data on the next commit.
- **Server function middleware.** Composable middleware with typed context,
  shared by server functions and routes, on both client and server.
- **Pending UI thresholds.** `pendingMs` and `pendingMinMs` keep a spinner
  from flashing on fast navigations. It's a small detail people notice.

### From Astro

- **Islands with hydration directives.** `client:load`, `client:idle`,
  `client:visible` and `client:media` on any component. See above.
- **Server islands.** `server:defer` renders the static page from cache and
  fills personalised parts with a later request.
- **Content collections.** Schema-validated content from files or any
  loader, typed in components.
- **Actions.** Typed server functions with validation that work with plain
  forms, and with JavaScript for richer UI. Close to Torpor's form actions
  plus `makeApi`, combined.
- **Prefetch strategies.** `hover`, `tap`, `viewport` and `load`, set per
  link or site-wide.
- **Env schema.** `astro:env` declares variables with types, server or
  client visibility, and secrets checked at startup.

## Suggested order

Ordered by value for the work, with the earlier items small.

1. Navigation pending state and lifecycle events (small, very visible).
2. Server functions: queries, forms and commands with single-flight
   refreshes (Part 3). Bigger, but the most-compared feature.
3. Route groups and optional segments (contained in the router).
4. A testing library for components.
5. State-preserving HMR.
6. A static adapter, then Vercel/Netlify, or a documented fetch-handler
   wrapper.
7. An image component.
8. Typed search params and loader caching, from TanStack.
9. Devtools: move `dev-tools/` into `packages/`, then add props/state
   inspection and effect tracing.
10. Islands / hydrate-on-visible, from Astro, and Markdown pages.
11. Streaming HTML for server `@await`.
12. CSP nonces, i18n routing and custom elements as demand appears.
