# torpor/adapter-node

A @torpor/build adapter for running on Node.

🚧 WARNING: WORK IN PROGRESS 🚧

## Installation

Install the adapter using `npm` (or your preferred package manager):

```bash
npm install @torpor/adapter-node
```

Then use the adapter in your `site.config.ts`:

```ts
import { node } from "@torpor/adapter-node";
import { Site } from "@torpor/build";

const site = new Site();
site.adapter = node;
```

`tb --build` then builds a Node server, and `tb --preview` runs it.

## Behind a proxy

The server listens on `HOST` and `PORT` (`localhost:7059` unless they're set
in the environment). Behind a proxy that ends TLS, it's asked for `http` urls,
so set `ORIGIN` to the site's public origin:

```bash
ORIGIN=https://example.com tb --preview
```

Requests' urls then have that origin, whatever their `Host` header says.
Without it, the site's own form posts look like they come from another site
(their `Origin` is `https`), and are refused.

## Your own server

The adapter also exports the pieces it's built from, for running a fetch
handler in your own Node server: `createNodeServer(handler)` makes an
`http.Server` from a `(request) => Response` function, and
`createFetchHandler` and `createUpgradeHandler` make its request and upgrade
listeners. Each takes `{ origin }` as a second argument, for a server behind a
proxy (as `ORIGIN` above).

## Streaming and upgrades

`ReadableStream` response bodies are streamed to the client as they arrive, so
server-sent events work. HTTP upgrade requests (WebSockets) are routed to the
same fetch handler with the raw Node socket pair available from
`upgradePair(request)`. Complete the handshake yourself (e.g. with `ws`'s
`handleUpgrade`) and return a `101` response; any other status is sent to the
client and the socket is closed:

```ts
// src/routes/api/socket/+server.ts
import { upgradePair } from "@torpor/adapter-node";
import { type ServerEndPoint } from "@torpor/build";

export default {
	get: async (event) => {
		const pair = upgradePair(event.request);
		if (!pair) return new Response("Expected an upgrade", { status: 400 });

		// e.g. wss.handleUpgrade(event.request, pair.socket, pair.head, ...)
		return new Response(null, { status: 101 });
	},
} satisfies ServerEndPoint;
```

## Services, schedules and queues

The services in `@torpor/build/services` default to
[torpor/driver-node](../../drivers/driver-node)'s drivers: files in
`storage/`, an SQLite database in `data.db`, key-value entries and a queue in
memory, and mail printed to the console.

The server runs the site's schedules (`site.addSchedule`) in its process, and the
memory queue delivers messages to the site's consumers (`site.addQueue`) in
the same process. Messages still waiting when it stops are lost, and a site
that runs several processes runs its schedules in each.
