import { type Adapter } from "@torpor/build";
import { Server } from "@torpor/build/server";
import { fileURLToPath } from "node:url";
import createNodeServer from "./createNodeServer";

export default {
	// Files on disk, memory key-value, printed mail and an SQLite file, for
	// the services the site doesn't set
	// (A getter, as it's only for the build: the adapter can end up in the
	// server bundle, which can't resolve the drivers package from there)
	get drivers() {
		return fileURLToPath(import.meta.resolve("@torpor/driver-node/defaults"));
	},
	serve: async (server: Server, _site, runtime) => {
		process.env.PROTOCOL ??= "http:";
		process.env.HOST ??= "localhost";
		process.env.PORT ??= "7059";

		// Put adapter-specific functionality in the `adapter` property of
		// globalThis for now
		// @ts-ignore
		globalThis.adapter = { env: process.env };

		// Create the Node server and start listening
		const url = `${process.env.PROTOCOL}//${process.env.HOST}:${process.env.PORT}`;
		console.log(`\nConnecting to ${url}`);
		// ORIGIN is the site's public origin, for a server behind a proxy
		const devServer = createNodeServer(server.fetch, { origin: process.env.ORIGIN });
		devServer.listen(parseInt(process.env.PORT), process.env.HOST, () => {
			console.log(`Listening on ${url}\n`);
		});

		// Run the site's schedules on time in this process
		await runtime?.startSchedules();
	},
} satisfies Adapter as Adapter;
