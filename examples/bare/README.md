# torpor/examples-bare

A bare demo site built with [torpor/build](../../packages/build).

This shows a bare torpor/build site that just has an endpoint (no
components):

- `src/routes.ts` adds the routes in code
- `site.config.ts` creates the site, loads the routes and sets the Node
  adapter

When a site grows, [mini](../mini) adds pages, a layout and an error page,
and [demo](../demo) uses file-based routing.

## Running

Clone Torpor and use [pnpm](https://pnpm.io) (this is a pnpm workspace) to
install dependencies and build the packages, then run the demo:

```bash
git clone https://github.com/andrewjk/torpor.git
cd torpor
pnpm install
pnpm build
cd examples/bare
pnpm run dev
```
