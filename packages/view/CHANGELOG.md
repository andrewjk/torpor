# @torpor/view

## 1.11.2

<sub>2026-12-18</sub>

- _(patch)_ Fix: keep the scroll position when a dev server update re-renders or reloads the page
- _(patch)_ Fix: concurrent server renders with @await blocks no longer fail with a lost boundary sentinel
- _(patch)_ Fix: dropping a conditional read no longer stops other effects reacting to that value

## 1.11.1

<sub>2026-12-17</sub>

- _(patch)_ Fix: the dev warning for reactive reads in onmount shows once per callback and names its component
- _(patch)_ Fix: removing a keyed @for row now disposes its child components' effects in dev (HMR) builds

## 1.11.0

<sub>2026-12-15</sub>

- _(minor)_ Feat: add codes, messages and docs to compiler errors
- _(minor)_ Feat: add worker modules (.worker.ts files)
- _(minor)_ Feat: add server-rendered pages with islands
- _(patch)_ Fix: run an @if before its branch effects when state changes mid-flush
- _(patch)_ Fix: keep template literals and quotes intact in a client-rendered <title>
- _(patch)_ Feat: faster signal reads and updates; readers of a $cache getter only re-check when it changes
- _(patch)_ Fix: a $cache getter that throws no longer makes later untracked reads subscribe an effect
- _(patch)_ Fix: scope style rules that start with :global(), and keep quoted ; and { in selectors and values

## 1.10.1

<sub>2026-12-09</sub>

- _(patch)_ Fix: reject calls in shorthand attributes
- _(patch)_ Fix: make @const reactive
- _(patch)_ Fix: drop HMR code from production bundles
- _(patch)_ Fix: drop exit transition code when unused
- _(patch)_ Fix: publish without source maps or JSDoc in the JS, for smaller installs
- _(patch)_ Fix: ship ESM only, dropping the CommonJS build (require() loads the ESM on Node 20.19+)

## 1.10.0

<sub>2026-12-09</sub>

- _(minor)_ Feat: lazy() components take hydrate: "idle" | "visible" to hydrate later
- _(minor)_ Feat: setUrlRewriter rewriters get the element and attribute being rewritten

## 1.9.0

<sub>2026-12-08</sub>

- _(minor)_ Feat: hot-reload edited components in place, keeping their $watch state
- _(minor)_ Feat: transition-move animates keyed @for items to their new places when they move
- _(minor)_ Feat: defineCustomElement registers a component as a custom element for non-Torpor pages
- _(minor)_ Feat: capitalized top-level consts, like a lazy component, can be used as component tags
- _(minor)_ Feat: lazy() makes a code-split component that loads on first render, with preload()
- _(patch)_ Fix: leave transitions play before @if/@for content is removed, and lone transition-out works

## 1.8.1

<sub>2026-12-07</sub>

- _(patch)_ Fix: a reused layout keeps updating after the client navigates away from a page

## 1.8.0

<sub>2026-12-02</sub>

- _(minor)_ Feat: add &{$state.value} binding shortcut
- _(patch)_ Fix: @replace and @component no longer re-render content when their value has not changed
- _(patch)_ Fix: reject unknown element bindings

## 1.7.0

<sub>2026-12-02</sub>

- _(minor)_ Feat: forward a component's slots to a child with `$slots={$slots}`
- _(minor)_ Feat: run an `onmount` passed in a spread when the element mounts
- _(minor)_ Feat: add `$raw` to keep an object from being wrapped by `$watch`
- _(minor)_ Feat: add `<@portal to={target}>` to render content into another element
- _(patch)_ Fix: clearing a hydrated block that starts with a nested component no longer removes its siblings
- _(patch)_ Fix: declare `$slots` in components that read it without rendering a `<slot>`
- _(patch)_ Fix: notify index reads on array mutation
- _(patch)_ Fix: run each `onmount` callback once when an earlier one writes state that re-renders
- _(patch)_ Fix: allow a trailing comma after a component's `$props` parameter
- _(patch)_ Fix: give state bindings their own effects
- _(patch)_ Fix: report imports of names Torpor imports itself, like `SlotRender`, at the import
- _(patch)_ Fix: a mount or hydration that throws no longer leaves its mount callbacks or hydration state behind
- _(patch)_ Fix: keep a dynamic element when its tag expression re-runs without changing the tag

## 1.6.0

<sub>2026-12-02</sub>

- _(minor)_ Feat: add isServer, true in the server runtime and false on the client

## 1.5.1

<sub>2026-12-02</sub>

- _(patch)_ Fix: read spreads with spaces in them, like `{...attrs(a, b)}`

## 1.5.0

<sub>2026-12-02</sub>

- _(minor)_ Feat: add <>…</> fragments, to put text in a control block without an element around it
- _(minor)_ Feat: add $id(), for ids that match between the server render and hydration
- _(minor)_ Feat: add spread attributes on elements and components, kept reactive and server-rendered
- _(minor)_ Feat: add $rest(), to pass the props a component did not take on to a spread
- _(minor)_ Feat: add a props type to Component, so torp-check checks components made at run time
- _(minor)_
  !Feat: put props, context and slots first in client components and slot renders, as on the server

  BREAKING: A compiled client component is now called `(props, context, slots, parent, anchor)` and a slot render `($slot, context, parent, anchor)`; code that calls components or slot renders directly, or writes them by hand, must use the new order (`mount`, `hydrate` and `.torp` files are unchanged).

- _(patch)_ Fix: report text in a control block as one error, not as unclosed elements around it

## 1.4.2

<sub>2026-11-30</sub>

- _(patch)_ Fix: give bare components an empty $props

## 1.4.1

<sub>2026-11-30</sub>

- _(patch)_ Fix: make tb --check work on real sites

## 1.4.0

<sub>2026-11-26</sub>

- _(minor)_
  !Fix: stop interpolating quoted attribute values

  BREAKING: Quoted attribute values no longer interpolate `{...}`; use `{expression}` or a backtick template literal.

- _(minor)_ Feat: pass a root context to mount and hydrate
- _(minor)_
  !Fix: only deep-wrap plain reactive objects

  BREAKING: Class instances, RegExp, typed arrays and other non-plain or non-extensible objects are no longer deep-watched.

- _(minor)_ Feat: support URL and URLSearchParams state
- _(minor)_
  !Fix: detect components from imports and local declarations

  BREAKING: Components must be imported or declared in the same `.torp` file; unimported capitalized tags are now compile errors instead of being treated as components.

- _(minor)_ Feat: warn in dev about competing page titles
- _(patch)_ Fix: bubble delegated events through nested handlers
- _(patch)_ Fix: escape class, style and bound values in server-rendered attributes
- _(patch)_ Fix: don't escape SSR text in script/style
- _(patch)_ Fix: delegated events in shadow roots/iframes
- _(patch)_ Fix: track array read method elements
- _(patch)_ Fix: detect cycles per effect, not per flush
- _(patch)_ Fix: restore tracking when $peek throws
- _(patch)_ Fix: don't tear down on unregistered unmount
- _(patch)_ Fix: keep render context clean on mount error
- _(patch)_ Fix: don't notify on unchanged NaN writes
- _(patch)_ Fix: track in checks with a has trap
- _(patch)_ Fix: don't notify on missing collection delete
- _(patch)_ Fix: stop index writes notifying length
- _(patch)_ Refactor: share SSR escaping rules
- _(patch)_ Test: guard SSR twin signatures
- _(patch)_
  !Fix: treat inline script/style contents as raw

  BREAKING: Inline `<script>` and `<style>` contents are literal now; use `@html` for dynamic script/style markup.

- _(patch)_ Fix: ignore braces in strings and comments
- _(patch)_ Fix: keep cleared number inputs empty
- _(patch)_ Fix: parse @for and @const headers
- _(patch)_ Fix: scope styles on every component element
- _(patch)_ Fix: shrink production bundles by tree-shaking unused runtime code
- _(patch)_ Fix: count server $async timeouts from the start of the render
- _(patch)_ Fix: add the base path to client-set links

## 1.3.3

<sub>2026-11-23</sub>

- _(patch)_ Fix: compile dashed props on components
- _(patch)_ Fix: dispose @if branch bindings before they re-run
- _(patch)_ Fix: keep tracking after iterating a watched array

## 1.3.2

<sub>2026-11-19</sub>

- _(patch)_ Fix: multiline headers in dev boundary labels
- _(patch)_ Fix: empty attribute values -- `alt=""` rendered as `alt="&quot;&quot;"` and `alt={""}` dropped the attribute
- _(patch)_ Fix: unused t_next import in compiled code
- _(patch)_ Fix: $bind clears bound values to undefined

## 1.3.1

<sub>2026-11-11</sub>

- _(patch)_ Fix: nested embeds keep the host context
- _(patch)_ Fix: escaping hint for unescaped @ in text
- _(patch)_ Fix: fold branch region bookkeeping into t_run_branch

## 1.3.0

<sub>2026-11-11</sub>

- _(minor)_
  Feat: @torpor/view/runtime, a self-contained minified browser build of the runtime (replaces the hand-flattened REPL view.txt)
- _(minor)_ Feat: restricted-mode build target (buildRestricted) serializing server templates to a no-eval instruction format
- _(minor)_
  Feat: restricted build serializes $watch client state (scanStateInitializers) and validates template identifier refs at compile time
- _(minor)_ Feat: restricted build serializes component usage, slot elements, and $slot.<prop> reads in fills
- _(minor)_ Feat: restricted build serializes scoped class props on component usages (static and reactive)
- _(minor)_ Feat: restricted build serializes slot props; requirements keep the $props param named for the injected $data binding
- _(minor)_
  Fix: slot fills that auto-close their wrapper (li-in-li, p shapes) throw at SSR with an actionable error instead of shipping unhydratable markup
- _(minor)_ Feat: key add/delete re-runs Object.keys/spread readers
- _(minor)_ Feat: warn on plain lets initialized from $props
- _(minor)_ Feat: manifest-only data requirements
- _(minor)_ Fix: flatten generated element walks
- _(patch)_
  Fix: restricted-mode parity with the server build (text anchors for merged whitespace nodes, separate $data binding chunk, whitespace trimming)
- _(patch)_ Fix: collapse $async settle flags into one union
- _(patch)_ Feat: devAssert invariants for the runtime state machines
- _(patch)_ Fix: attribute for-var write errors to the shadowing loop
- _(patch)_ Fix: slot fills only declare used $context
- _(patch)_ Fix: skip no-op list item updates

## 1.2.6

<sub>2026-11-05</sub>

- _(patch)_ Fix: emit single-line @for item pushes
- _(patch)_ Fix: single server class/style attr calls
- _(patch)_ Fix: server class/style in ssr folder
- _(patch)_ Fix: drop slot param suppression comments
- _(patch)_ Fix: fold hydration cursor advance into mount
- _(patch)_ Fix: rank layout slot regions by parent depth

## 1.2.5

<sub>2026-11-03</sub>

- _(patch)_ Fix: end identity animations on none

## 1.2.4

<sub>2026-10-30</sub>

- _(patch)_ Fix: hydrate list rows beyond server markup

## 1.2.3

<sub>2026-10-30</sub>

- _(patch)_ Fix: layout slot refill region depth
- _(patch)_ Fix: hydrate the branch the client picked
- _(patch)_ Fix: set form control value as property, not attribute

## 1.2.2

<sub>2026-10-21</sub>

- _(patch)_ Fix: emit @const before controls that read it
- _(patch)_ Fix: read server async getters by identity
- _(patch)_ Fix: suspend @await content on pending reads

## 1.2.1

<sub>2026-10-15</sub>

- _(patch)_ Fix: lazy-load shiki via server value

## 1.2.0

<sub>2026-10-08</sub>

- _(minor)_ Feat: make @for loop variables read-only (bare assignment is now a compile error)
- _(patch)_ Fix: resolve read-only @for loop vars via per-scope lexical bindings (shadowing, no-space operators)
- _(patch)_ Fix: self-heal stale view test output fixtures
- _(patch)_ Fix: server-render ternary-valued attributes with their names
- _(patch)_ Fix: use the server runtime for shared modules during SSR
- _(patch)_ Fix: clear removed properties in dynamic style bindings

## 1.1.3

<sub>2026-10-01</sub>

- _(patch)_ Fix: `.torp` scripts with a capitalised `const` object literal now compile

## 1.1.2

<sub>2026-09-22</sub>

- _(patch)_
  Fix: hydration of an empty `@if`/`@else` branch wiped adjacent siblings

  An empty control block (its SSR output is only markers, e.g. a nested
  `@if`/`else if` where no branch matched) emitted one `<!^>` branch-break marker
  per non-taken branch. `nodeAnchor` stripped only the first, so the active
  region captured a marker — or, when there were none, the `<!]>` end marker —
  as its `startNode`. The end marker is then removed, leaving the region with a
  detached start node, and a later `clearRegion` walked backwards past the
  block and removed preceding siblings. `nodeAnchor` now skips all leading
  branch-break markers and, for a block with no content, sets the region's
  bounds to the anchor (matching `mount`).

- _(patch)_
  Fix: warn about duplicate `@key` values in keyed `@for` lists

  `runListItems` matches old and new rows by key first-match-wins, so duplicate
  `@key` values (e.g. two rows with `id: -1`) make updates and removals hit the
  wrong regions and silently desync the DOM from the data. A dev-mode warning
  now reports each duplicate key once per list (gated by `devContext.enabled`,
  so it is a no-op in production builds), and unkeyed lists — which the
  reconciler matches positionally — are ignored.

- _(patch)_
  Fix: `mount()`/`hydrate()` now throw on SSR-compiled components

  Passing a component compiled with `{ server: true }` (e.g. every `.torp`
  import under the unplugin's `test: true` option) to `mount()` rendered
  nothing and didn't throw -- the component ran its server render to an HTML
  string that went nowhere, with any failure surfacing only as an unhandled
  rejection from `serverFlush`. SSR components are always emitted as
  `async function`s, so `mount` and `hydrate` now check for that shape up
  front (via the intrinsic `AsyncFunction` constructor, which survives
  minification) and throw a clear "compiled for SSR" error pointing at the
  `?client` import query. The check runs once per mount call, not in any
  per-node render path.

- _(patch)_
  Fix: add missing `await` on `hydrateComponent` in the on-mount `$run` test

  `test/on-mount/mount-with-run.ts` called `hydrateComponent(...)` without
  `await`, so the hydration assertions could run before the SSR HTML was
  guaranteed to be in the container. Also renamed the file to
  `mount-with-run.test.ts` -- it had been added without the `.test.ts`
  suffix, so vitest's include pattern never picked it up and neither test
  in it was actually running. Both tests pass with the `await` and the
  rename in place.

## 1.1.1

<sub>2026-09-22</sub>

- _(patch)_
  Fix: `&value` binding clobbered by a user `oninput` handler on the same element

  When an element had both a `&`-binding (`&value`, `&checked`, `&group`) and an
  `on<event>` attribute for the same event, the compiler emitted two `t_event`
  calls -- and since delegated event handlers are last-write-wins per element
  and type, the user handler replaced the binding's state write. Typing in an
  `Input`/`TextArea` that passes `oninput` (e.g. `@torpor/ui`'s form fields)
  never updated the bound state, so `$bind` chains and `Form.validate()` saw the
  initial value forever. The compiler now pairs the two and emits a single
  `t_event` that calls the binding write and the user handler in source order.

## 1.1.0

<sub>2026-09-10</sub>

- _(minor)_
  Feat: opt-in server-side fetching for async data

  `$async` getters can now fetch during the server render with
  `{ source: "server" }`: the `@await` boundary ships its content resolved
  (with values embedded for hydration -- no fallback flash, and dependency
  changes still re-fetch on the client), and degrades to the `with` branch +
  client fetch on a timeout (`timeout`, default 5000ms), a rejection, or a
  client-fetch getter inside the boundary. Streaming delivery may be added
  later without the option changing.

  To support this, compiled server components are now `async` functions
  returning `Promise<{ body, head }>`, and `ServerComponent` /
  `ServerSlotRender` are typed accordingly -- call sites (including
  `loadView`) await the result, which also accepts the old plain-object
  shape. Most of the work is detailed in `packages/view/ASYNC.md`.

  Also: the test harness now maps every runtime helper import to source, so
  view tests no longer silently run a stale built package.

## 1.0.3

<sub>2026-09-09</sub>

- _(patch)_ Fix: build head element in SSR

## 1.0.2

<sub>2026-09-08</sub>

- _(patch)_
  Fix: replace the `development` export condition with a custom `torpor:source`
  condition. Vite's dev server activates `development` by default, so registry
  installs resolved `@torpor/view` (and `@torpor/view/dev`) to the unpublished
  `src/` files and failed with "Failed to resolve import ... Does the file
  exist?" errors in `tb --dev`. The custom condition is only activated when the
  framework is linked into the app (source mode), so published installs now
  always resolve the compiled `dist` files.

## 1.0.1

<sub>2026-09-08</sub>

- _(patch)_
  Fix: store component region with $onmount functions so that any $run effects inside the $onmount can be attached to the correct region
- _(patch)_ Fix: @html hydration (no longer duplicates html when updating after hydration)
- _(patch)_
  Fix: dev servers no longer run the framework from source. `tb --dev` resolves
  `@torpor/view` to its compiled dist for registry installs; the source-based
  `development` export conditions are now only active when the framework is
  symlinked into the app (workspace/`link:` installs), so `src` is no longer
  shipped in the release.

## 1.0.0

<sub>2026-09-03</sub>

- _(major)_ Version 1 is here!
- _(minor)_ !Edit: rename `$sprops` to `$slot`
- _(minor)_
  - Async components: `@await` boundaries with suspend/fallback branches, `$pending` reactive query state, `$stream` for subscribing to events and `$refresh` for refetching data
  - Error boundaries: `@try`/`@catch` in `@render` blocks plus top-level `@error`
  - Two-way binding with `Bindable<T>` and `$bind`; `$handle` for skipping an event's first run; `$mount` renamed to `$onmount`
  - Spread attributes on elements and spread props on components
  - Reactive `Date`/`Set`/`Map` proxy wrappers, replacing `ReactiveDate`
  - Whitespace is now trimmed by default
  - Performance: delegated events, single-element fragments, signal reuse and `@for` no-proxy specialization
  - Fixes for SSR text escaping, hydration edge cases, circular imports and optional-chaining bindings
- _(patch)_ Fix: append element styles instead of replacing
- _(patch)_ Fix: slightly fewer hydration checks
- _(patch)_ Style: standardize some prettier output
- _(patch)_ Fix: set non-reactive $props values with `as const`
- _(patch)_ Fix: copy attributes for dynamic @elements
- _(patch)_ Fix: set &ref element before everything else
- _(patch)_ Feat: include comments in AST for formatting
- _(patch)_ Fix: style parsing
- _(patch)_ Fix: dynamic @elements containing slots
- _(patch)_ Fix: don't close void tags
- _(patch)_ Fix: slot node parsing
- _(patch)_ Feat: allow spreading props on components
- _(patch)_ Fix: switches without defaults

## 0.4.18

### Patch Changes

- 1eb56a9: Fix: make symbols global and prefixed
- 31b1261: Fix: scope CSS classes with selectors
- 2be9d75: Fix: handle Symbols and Proxies in text
- efc50a3: Fix: kebab case style names

## 0.4.17

### Patch Changes

- 8527e96: Fix: declare svg elements with the right type
- 6d51161: Fix: don't set empty styles and classes

## 0.4.16

### Patch Changes

- 802cb4c: Chore: only publish files in the dist folder

## 0.4.15

### Patch Changes

- 1b19c1d: Fix: set style hash on component classes

## 0.4.14

### Patch Changes

- 9bca98e: Feat: mapping for interpolated attribute values
- 7382b6d: Fix: allow null and undefined in classes and styles
- d68d347: Fix: some mapping
- 4e3d726: Fix: ifs and switches in @heads don't add elements
- adfa504: Fix: ok I think those types are finally right

## 0.4.13

### Patch Changes

- aa0c0e2: Feat: export class and style types

## 0.4.12

### Patch Changes

- c612d9d: Edit: types for building classes and styles

## 0.4.11

### Patch Changes

- 195e93b: Fix: only include $peek if used

## 0.4.10

### Patch Changes

- 3aa92de: Fix: run @if, @switch and @await without closures
- 81a3512: Fix: shorter generated code

## 0.4.9

### Patch Changes

- b5fe877: Fix: add subscriptions for non-existent properties

## 0.4.8

### Patch Changes

- ef5c44c: Fix: ignore $mount return errors
- 6a236a7: Fix: $context is required in slots
- 6a236a7: Fix: standard optionality for $props, $context, $slots
- 9fdb297: Fix: create a typed $props param on the server
- 21a4256: Fix: ignore className.baseVal type error
- 42cf24c: Fix: create a typed $sprops param

## 0.4.7

### Patch Changes

- 3cc2168: Fix: ignore null event attributes
- 13f2afb: Fix: more HTML variable types

## 0.4.6

### Patch Changes

- ebef5ae: Fix: map head element attributes
- f4a85c3: Fix: type errors in control statements
- 986ea9e: Fix: map @html params
- b2ae05b: Fix: map component attributes => props
- b8c8122: Fix: assignment assertions in shortcut attributes
- 4c80139: Fix: map user-supplied $props

## 0.4.5

### Patch Changes

- 39a4b1f: Fix: scoping class attributes with multiple values

## 0.4.4

### Patch Changes

- 84b5b9e: Fix: for var names before commas

## 0.4.3

### Patch Changes

- 00a1868: Fix: escape quotes in dev boundary names

## 0.4.2

### Patch Changes

- d1bc0cc: Fix: ensure that dev context is always in scope

## 0.4.1

### Patch Changes

- d5bfa0c: Fix: ensure that context is in scope

## 0.4.0

### Minor Changes

- 168dff3: !Edit: rename Range to Region to avoid name conflicts
- 42c6b60: !Fix: transitions

### Patch Changes

- 255aad3: Fix: slightly better source mapping
- 8b377a2: Fix: nested for statements
- 450b739: Fix: nested for var names
- fc60fe0: Fix: only re-push regions on subsequent control runs
- 2818679: Fix: for var after `!`
- 38fd0a5: Fix: create a typed $props param
- 3e6f3f7: Fix: replace for variable names in component props
- 051998b: Feat: very rudimentary dev tools

## 0.3.4

### Patch Changes

- 07d8266: Fix: share var names between @head and @render

## 0.3.3

### Patch Changes

- 456f793: Fix: be less fancy about unused $context and $slots

## 0.3.2

### Patch Changes

- f4716c5: Fix: isolate components
- 1253f7a: Fix: handle unclosed elements
- 6268e00: Fix: run @if, @switch and @await with cached signals
- f2fb547: Fix: better type definition generation

## 0.3.1

### Patch Changes

- 29f5441: Chore: re-add the CJS build for @torpor/view

## 0.3.0

### Minor Changes

- 51dbba7: Chore: drop CJS build and go ESM only
- 9fcc613: Feat: add proper signals reactivity
- c4f9d18: !Feat: replaced <:head> with @head
- 5598bc9: !Feat: remove `:` from special tags and attributes
- c2b5c02: Feat: source maps

### Patch Changes

- be98b35: Fix: keep options when setting a new proxied value
- 2298a87: Fix: SVG classes
- 3a8431a: Fix: run @ifs, @switches and @awaits with a closure signal
- eb58d37: Feat: ReactiveDate wrapper for use in reactive state
- e0637be: Fix: moving a range that was in a fragment
- f5f84e6: Fix: slightly better global style parsing
- 6cc57ff: Fix: don't double render slots
- 18f1ccf: Perf: combine fragment effects
- 91d1536: Fix: re-check whether the parent is a fragment
- 4dc16df: Fix: slightly better selector style parsing
- 543b229: Fix: run @ifs and @switches with an index signal
- 3cf3ae6: Fix: skip hydration start when getting the root

## 0.2.0

### Minor Changes

- b716d5c: Feat: inline styles during SSR

### Patch Changes

- c38f914: Fix: moving a range that was in a fragment
- 995d950: Fix: merge :class and class (making :class obsolete)
- 014bda0: Fix: skip hydration start when getting the root

## 0.1.11

### Patch Changes

- 741a289: !Refactor: rename runLayoutSlot to fillLayoutSlot

## 0.1.10

### Patch Changes

- 74bf42d: Fix: store (and clear) the right layout slot ranges

## 0.1.9

### Patch Changes

- df6c62b: Fix: remove alert!

## 0.1.8

### Patch Changes

- 1be84b1: Fix: component hydration nodes

## 0.1.7

### Patch Changes

- 14f7694: Fix: reset anchor nodes after hydration

## 0.1.6

### Patch Changes

- 1866f30: Fix: set range end nodes correctly when hydrating
- a31647f: Feat: `@async function` in @render
- 951a86f: Feat: re-use layout data and UI
- 6d6fb89: Feat: top-level control statements in @render
- 9c13f0f: Feat: allow multiple top-level elements in @render

## 0.1.5

### Patch Changes

- f390b78: Fix: don't scope media queries and CSS properties

## 0.1.4

### Patch Changes

- daba2ad: Fix: passing `:class` and `:style` to components

## 0.1.3

### Patch Changes

- de51225: Fix: passing `:class` and `:style` to components

## 0.1.2

### Patch Changes

- 0e69292: Fix: null check
- b69fde1: Fix: replace for var names in control statements

## 0.1.1

### Patch Changes

- f9fd76d: Fix: make sure an animated element has been added
- 1ddc240: Fix: delay $mount effects until after hydrating
- 7b9dc31: Fix: bind refs first, so they can be used in attributes

## 0.1.0

### Minor Changes

- 995513a: Break: specify binding with `&` rather than `:`

### Patch Changes

- 98602ec: Fix: don't re-run the entire loop/control statement
- a49d307: Fix: allow const destructuring in components
- c9a9cf8: Fix: flush :onmounts when adding a fragment
- cbd07ca: Feat: bind component props with `&name`
- f53b184: Feat: watch $props
- 215db17: Fix: allow $unwrapping a null object
- 95e866b: Feat: shortcut syntax for object properties

## 0.0.14

### Patch Changes

- fb896c6: Fix: make sure we've got $props on the server
- 85bccf6: Fix: apply scope to elements without a class

## 0.0.13

### Patch Changes

- ed4a6db: Fix: include quoted content in styles

## 0.0.12

### Patch Changes

- ff5f459: Fix: scope more styles

## 0.0.11

### Patch Changes

- 78e78b9: Fix: use the existing fragment name

## 0.0.10

### Patch Changes

- 3cf6de6: Fix: use namespace when creating svg fragments

## 0.0.9

### Patch Changes

- 47c5277: Chore: update dependencies

## 0.0.8

### Patch Changes

- a8ead36: Fix: always pass $context down

## 0.0.7

### Patch Changes

- b90d729: Dumb: forgot to build

## 0.0.6

### Patch Changes

- 808da4c: Fix: hydrating a node with empty text

## 0.0.5

### Patch Changes

- 44cf656: Fix: replace @for vars in even more places

## 0.0.4

### Patch Changes

- 76dd6ea: Fix: return on invalid style
- 8f0a0a1: Fix: replace @for vars in more places

## 0.0.3

### Patch Changes

- Fix: component names can only start with A-Z
- Fix: handle empty strings in functions
- Fix: type errors
- Fix: always move next after adding a fragment
- Fix: rewrite @for vars in braces
