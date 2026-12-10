# torpor/adapter-cloudflare

A @torpor/build adapter for deploying to Cloudflare Pages.

## Installation

Install the adapter using `npm` (or your preferred package manager):

```bash
npm install @torpor/adapter-cloudflare
```

Then use the adapter in your `site.config.ts`:

```ts
import { cloudflare } from "@torpor/adapter-cloudflare";
import { Site } from "@torpor/build";

const site = new Site();
site.adapter = cloudflare;
```

## Commands

- `tb --dev` runs the site's server code in workerd, Cloudflare's runtime,
  through `@cloudflare/vite-plugin`, so bindings work in development
- `tb --build` builds the site, then a Pages `_worker.js` (advanced mode)
  into the output folder
- `tb --preview` previews the built worker with `wrangler dev`

## Request context

The worker puts Cloudflare's `env` and execution context on `globalThis.adapter`,
where endpoints and hooks can reach them as `event.adapter.env` and
`event.adapter.ctx` (or `globalThis.adapter.env` / `.ctx` anywhere else).
`ctx.waitUntil(promise)` schedules background work that keeps running after the
response is sent:

```ts
// src/routes/api/hello/+server.ts
import { type ServerEndPoint } from "@torpor/build";

export default {
	get: async (ev) => {
		ev.adapter.ctx?.waitUntil(logRequest(ev.request));
		return new Response("ok");
	},
} satisfies ServerEndPoint;
```

(`ctx` is only present on Cloudflare; guard for other adapters.)

## Schedules and queues

The worker runs the site's schedules (`site.addSchedule`) from cron triggers, and
hands each message from a queue consumer to the site's consumer with the same
name (`site.addQueue`), retrying it when the consumer throws. The preview's
`wrangler.toml` declares them; a deploy's wrangler config needs them too:

```toml
[triggers]
crons = ["0 3 * * *"]

[[queues.producers]]
queue = "emails"
binding = "QUEUE_EMAILS"

[[queues.consumers]]
queue = "emails"
```
