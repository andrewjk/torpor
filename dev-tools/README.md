# torpor/dev

Browser dev tools for Torpor, as a browser extension built with
[WXT](https://wxt.dev).

🚧 WARNING: WORK IN PROGRESS 🚧

It adds a Torpor panel to the browser's dev tools, which reads the dev
context a Torpor page exposes in dev mode (`Symbol.for("torp.DevContext")`):

- the UI tab lists the page's boundaries (components and control blocks) as
  a tree, with the details of each, and highlights a boundary's elements when
  you hover over it
- the events tab shows recent updates

The panel refreshes when the tab changes or reloads, or with its Refresh
button.

## Running

Its dependencies on `@torpor/view` and `@torpor/unplugin` use `workspace:^`,
but the folder isn't listed in `pnpm-workspace.yaml`, so add it there (or
move it into `packages/`) before installing. Then, from this folder:

```bash
pnpm dev            # opens Chrome with the extension loaded
pnpm dev:firefox    # or Firefox
pnpm build          # builds the extension into .output
pnpm zip            # zips it for the Chrome Web Store
```

Then open a Torpor site running in dev mode (`tb --dev`), open the browser's
dev tools and choose the Torpor panel.

Because it's outside the workspace, it isn't built, checked or released with
the packages.
