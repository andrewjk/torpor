# build benchmarks

Server-side benchmark comparing `@torpor/build` request handling with Express,
Hono, Fastify and Elysia. Adapted from `hono/benchmarks/fetch` (route
contract) and `bun-http-framework-benchmark` (real-HTTP autocannon
methodology), trimmed so a full run takes well under a minute.

Every framework serves the same contract:

- `GET /` → `Hi` (text)
- `GET /id/42?name=bench` → `42 bench` + `x-powered-by: benchmark` header
- `GET /user` → `{"id":123,"name":"Alice","roles":["admin","editor"]}`
- `POST /json` → echoes the JSON body

Each case is verified against the expected response before it is measured, so
a silently broken route can't win.

## Running

```sh
pnpm bench                    # from this folder; 1s per case, 100 connections
DURATION=5 pnpm bench         # longer, less noisy
FRAMEWORKS=torpor,hono pnpm bench
CASE=query pnpm bench         # cases starting with "query"
--rebuild                     # force a fresh torpor build
BENCH_JSON=path               # also write a machine-readable copy
```

The runner starts each framework server on `127.0.0.1` (own port per
framework), runs a short discarded warmup, then measures with autocannon. The
torpor fixture (`servers/torpor`) is an endpoints-only site built once with
`tb --build` and served through the same production path as `tb --preview`
(`serverEntry.load` via the node adapter).

At the end the runner prints the comparison table and writes to
`benchmarks/results/`: `build.json` plus a self-contained `build.html` for the
latest run (heatmapped req/sec and latency tables, geometric-mean total vs
torpor), archived as `build-<timestamp>.{json,html}`. Each page shows when it
was run and links to the previous/next run of the suite and to the `view`
suite's latest page.

If a framework fails to start (e.g. the Elysia node adapter
`@elysia/node` changes) it is skipped with a warning rather than failing the
run. Total time is roughly `frameworks × cases × (DURATION + 0.3s warmup)` —
about 30s at the defaults.

## Size

`size.mjs` measures two sizes of `@torpor/build` and gates them against
`size-baseline.json`:

- **Client JS**: what a minimal site (`size-site`: a layout, two linked pages
  and a form) ships to the browser, built with `tb --build`. Most of it is the
  build client runtime (router, navigation, form submits, hydration) and the
  `@torpor/view` runtime. Its brotli size fails the run when it grows by more
  than 2% (and more than 128 bytes).
- **Package**: `@torpor/build` as published (`pnpm pack`), which is what
  installing it downloads. Its unpacked size fails the run when it grows by
  more than 2% (and more than 2 kB). Dependencies aren't counted.

The site's server bundle is printed for context but isn't gated.

```sh
pnpm build             # size.mjs measures the built packages
pnpm size              # from this folder (the root `pnpm size` runs this and the view gate)
pnpm size:update       # rewrite the baseline after an intentional change
```
