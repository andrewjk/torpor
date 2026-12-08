# torpor/create-build

A starter template for building an app with [torpor/build](../build).

## Usage

Use `npm` (or your preferred package manager) to create a project from the
template:

```bash
npm init @torpor/build@latest my-project
cd my-project
npm install
npm run dev
```

The project has:

- `site.config.ts`, which loads the routes in `src/routes` and runs on Node
  with [@torpor/adapter-node](../adapters/adapter-node)
- a home page (`src/routes/+page.ts`) with a counter component in
  `src/views`
- `src/site.html`, the HTML template, and a stylesheet in `src/assets`
- a test for the counter (`src/views/Counter.test.ts`), using
  [@torpor/testing](../testing) and [Vite+](https://viteplus.dev), set up in
  `vitest.config.ts`
- `npm run dev` to start the dev server, `npm run build` to build for
  production, `npm test` to run the tests and `npm run check` to type check
  and lint

See the [documentation](https://torpor.dev/build) for what to add next.
