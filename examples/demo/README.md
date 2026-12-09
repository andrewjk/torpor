# torpor/examples-demo

A demo site built with [torpor/build](../../packages/build), using
file-based routing with a layout and an error page:

- `/` walks through the basics: reactivity, `@if`, `@for`, `@switch`,
  `@await`, two-way binding, functions and child components
- `/party` has the [Component Party](https://component-party.dev) examples
  written for Torpor (declaring and updating state, computed state, loops,
  events, element references, conditionals, lifecycle and more)
- `/todos` calls the site's api with remote functions (`remote()`): a
  cached query, optimistic commands that are taken back when the server
  refuses them, pending states, and a command that brings the refreshed
  list back with its own response
- `/bench` is a page for trying out rendering performance by hand

`pnpm test` runs its tests.

## Running

Clone Torpor and use [pnpm](https://pnpm.io) (this is a pnpm workspace) to
install dependencies and build the packages, then run the demo:

```bash
git clone https://github.com/andrewjk/torpor.git
cd torpor
pnpm install
pnpm build
cd examples/demo
pnpm run dev
```
