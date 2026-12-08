# torpor/examples-mini

A mini demo site built with [torpor/build](../../packages/build).

This shows a minimal but still full-featured torpor/build site:

- `Layout` and `Error` components in `src`, for the layout and the error
  page
- a page component, `src/Counter.torp`
- `src/routes.ts`, which adds the routes in code: the page with a form
  action, the layout, the error page and a hook, plus a JSON endpoint at
  `/api/time`
- `site.config.ts`, which loads the routes

When a site gets more complicated, move to file-based routing in
`src/routes`, as the [demo](../demo) does.

## Running

Clone Torpor and use [pnpm](https://pnpm.io) (this is a pnpm workspace) to
install dependencies and build the packages, then run the demo:

```bash
git clone https://github.com/andrewjk/torpor.git
cd torpor
pnpm install
pnpm build
cd examples/mini
pnpm run dev
```
