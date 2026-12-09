# Benchmarks

Two quick-running benchmark suites for the torpor packages:

| Folder | Measures | Compares against | Runner |
|---|---|---|---|
| [`view`](./view) | Client-side DOM updates (krausest js-framework-benchmark ops) | React, Svelte, Vue, Solid | Playwright |
| [`build`](./build) | Server-side HTTP request handling | Express, Hono, Fastify, Elysia | autocannon |

Both suites are deliberately trimmed so a full run finishes in about a minute,
making them cheap enough to run often (e.g. before and after a change).

```sh
cd benchmarks/view && pnpm bench
cd benchmarks/build && pnpm bench
```

Each run prints a comparison table and writes to `benchmarks/results/`: the
latest run as `view` / `build` `.json` + `.html`, plus an immutable archive
per run (`view-<timestamp>.html` + `.json`). Every page shows the time it was
run and links to the previous and next run of its suite (a run's "next" link
is backfilled by the following run) as well as to the other suite's latest
page — open one and follow the links.

Each suite also has a size gate (`pnpm size` in its folder, or both from the
root): `view` gates the runtime's bundle size, and `build` gates the client JS
of a minimal site and the published package's size.

See each folder's README for options (iterations, duration, filters) and
methodology notes.

<!-- results:auto -->

## Latest results

2026-12-02 04:43 UTC · interactive report: [view.html](./results/view.html) · archive: [view-…]

Versions: @torpor/view@1.6.0 · solid-js@1.9.19 · svelte@5.57.3 · vue@3.5.45 · react@19.3.1 + react-dom@19.3.1

| op (ms · lower is better) | torpor  | solid   | svelte  | vue     | react   |
|---|---:|---:|---:|---:|---:|
| run       | **2.22** | 2.62    | 2.72    | 3.72    | 5.82    |
| replace   | **5.12** | 5.44    | 5.78    | 7.12    | 9.54    |
| add       | **2.28** | 2.48    | 2.84    | 4.36    | 5.58    |
| update    | 0.420   | **0.280** | 0.540   | 1.00    | 0.880   |
| select    | **0.137** | 0.147   | 0.188   | 0.493   | 0.153   |
| swap      | **0.260** | 0.360   | 0.460   | 0.980   | 5.04    |
| remove    | **0.160** | 0.280   | 0.480   | 0.640   | 0.920   |
| runlots   | **20.6** | 23.4    | 25.1    | 32.5    | 170     |
| clear     | 28.7    | **28.2** | 30.5    | 30.0    | 43.0    |
| reverse   | 1.22    | **1.06** | 17.8    | 1.90    | 2.60    |
| shuffle   | 1.40    | **1.07** | 1.35    | 2.08    | 1.83    |
| rotatef   | **0.049** | 0.137   | 0.140   | 0.544   | 1.97    |
| rotateb   | **0.050** | 0.122   | 0.095   | 0.536   | 0.156   |
| prepend100 | **0.460** | 0.500   | 0.620   | 1.00    | 1.18    |
| append100 | **0.340** | 0.480   | 0.580   | 1.02    | 0.880   |
| insertmid100 | 0.480   | **0.460** | 0.620   | 0.980   | 1.08    |
| removefirst | **0.063** | 0.084   | 0.112   | 0.463   | 0.189   |
| removeevery10 | 0.174   | 0.224   | **0.165** | 0.325   | 0.316   |
| displace3 | 0.135   | 0.165   | **0.115** | 0.546   | 0.183   |
| **total (geo vs torpor)** | **1.00×** | 1.04×   | 1.20×   | 1.34×   | 2.82×   |

Totals are reference-weighted geometric means vs torpor (1.00 = baseline). Best per row in bold.

<!-- /results:auto -->






