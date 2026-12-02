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

2026-12-02 04:37 UTC · interactive report: [view.html](./results/view.html) · archive: [view-…]

Versions: @torpor/view@1.6.0 · solid-js@1.9.19 · svelte@5.57.3 · vue@3.5.45 · react@19.3.1 + react-dom@19.3.1

| op (ms · lower is better) | torpor  | solid   | svelte  | vue     | react   |
|---|---:|---:|---:|---:|---:|
| run       | **2.34** | 2.48    | 2.76    | 3.78    | 5.64    |
| replace   | 5.28    | **5.16** | 5.88    | 6.90    | 10.1    |
| add       | 2.54    | **2.42** | 3.16    | 4.44    | 5.78    |
| update    | 0.360   | **0.260** | 0.580   | 1.04    | 0.900   |
| select    | 0.220   | **0.100** | 0.280   | 0.240   | 0.480   |
| swap      | 0.340   | **0.320** | 0.500   | 1.12    | 5.28    |
| remove    | **0.260** | 0.340   | 0.460   | 0.840   | 0.860   |
| runlots   | **21.5** | 22.5    | 24.1    | 33.6    | 169     |
| clear     | 29.4    | **28.5** | 33.8    | 31.9    | 42.1    |
| reverse   | 1.26    | **1.10** | 25.1    | 1.90    | 2.57    |
| shuffle   | 1.49    | **0.950** | 1.89    | 2.49    | 1.77    |
| rotatef   | **0.051** | 0.136   | 0.151   | 0.589   | 2.05    |
| rotateb   | **0.050** | 0.125   | 0.109   | 0.699   | 0.167   |
| prepend100 | **0.480** | 0.540   | 0.820   | 1.50    | 1.16    |
| append100 | **0.400** | 0.440   | 1.10    | 1.08    | 0.920   |
| insertmid100 | **0.460** | 0.540   | 1.06    | 0.940   | 1.08    |
| removefirst | **0.063** | 0.091   | 0.142   | 0.500   | 0.184   |
| removeevery10 | **0.207** | 0.333   | 0.228   | 0.405   | 0.377   |
| displace3 | **0.142** | 0.196   | 0.144   | 0.550   | 0.201   |
| **total (geo vs torpor)** | 1.00×   | **0.988×** | 1.23×   | 1.35×   | 2.73×   |

Totals are reference-weighted geometric means vs torpor (1.00 = baseline). Best per row in bold.

<!-- /results:auto -->






