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

See each folder's README for options (iterations, duration, filters) and
methodology notes.

<!-- results:auto -->

## Latest results

2026-12-02 03:56 UTC · interactive report: [view.html](./results/view.html) · archive: [view-…]

Versions: @torpor/view@1.6.0 · solid-js@1.9.19 · svelte@5.57.3 · vue@3.5.45 · react@19.3.1 + react-dom@19.3.1

| op (ms · lower is better) | torpor  | solid   | svelte  | vue     | react   |
|---|---:|---:|---:|---:|---:|
| run       | **2.32** | 2.42    | 2.70    | 3.72    | 5.48    |
| replace   | **5.00** | 5.16    | 5.48    | 6.40    | 9.52    |
| add       | **2.34** | 2.40    | 2.72    | 4.22    | 5.74    |
| update    | 0.360   | **0.320** | 0.500   | 0.980   | 0.780   |
| select    | 0.380   | **0.100** | 0.260   | 0.240   | 0.520   |
| swap      | **0.280** | 0.320   | 0.440   | 1.02    | 5.40    |
| remove    | **0.200** | 0.340   | 0.420   | 0.780   | 1.02    |
| runlots   | **20.2** | 21.4    | 24.3    | 32.4    | 170     |
| clear     | **27.1** | 27.9    | 29.8    | 29.7    | 41.4    |
| reverse   | 1.05    | **0.960** | 17.2    | 1.80    | 2.21    |
| shuffle   | 1.40    | **1.32** | 1.44    | 1.85    | 2.00    |
| rotatef   | **0.054** | 0.136   | 0.138   | 0.532   | 1.96    |
| rotateb   | **0.053** | 0.122   | 0.093   | 0.521   | 0.157   |
| prepend100 | **0.460** | 0.480   | 0.640   | 0.960   | 1.16    |
| append100 | **0.360** | 0.420   | 0.700   | 0.940   | 0.940   |
| insertmid100 | **0.440** | 0.440   | 0.640   | 0.900   | 1.04    |
| removefirst | **0.063** | 0.083   | 0.119   | 0.464   | 0.182   |
| removeevery10 | 0.193   | 0.203   | **0.168** | 0.355   | 0.302   |
| displace3 | **0.129** | 0.157   | 0.137   | 0.527   | 0.181   |
| **total (geo vs torpor)** | **1.00×** | 1.03×   | 1.20×   | 1.36×   | 2.89×   |

Totals are reference-weighted geometric means vs torpor (1.00 = baseline). Best per row in bold.

<!-- /results:auto -->






