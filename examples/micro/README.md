# torpor/examples-micro

A micro demo site built with [torpor/build](../../packages/build).

This shows the absolute bare minimum required for a torpor/build site:

- a component, `src/Counter.torp`
- `site.config.ts`, which adds a route for the component
- `src/site.html`, the HTML template

When you need more, [mini](../mini) adds a layout, an error page and routes
in their own file, and [demo](../demo) uses file-based routing.

## Running

Clone Torpor and use [pnpm](https://pnpm.io) (this is a pnpm workspace) to
install dependencies and build the packages, then run the demo:

```bash
git clone https://github.com/andrewjk/torpor.git
cd torpor
pnpm install
pnpm build
cd examples/micro
pnpm run dev
```
