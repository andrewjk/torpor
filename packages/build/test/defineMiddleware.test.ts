import { expect, test, vi } from "vite-plus/test";
import ok from "../src/response/ok";
import seeOther from "../src/response/seeOther";
import ServerEvent from "../src/server/ServerEvent";
import defineMiddleware from "../src/server/defineMiddleware";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import { SERVER_ROUTE } from "../src/types/RouteType";

const event = (path = "/") => new ServerEvent(new Request(`http://localhost${path}`));

test("what enter returns is merged into appData", async () => {
	const ev = event();
	ev.appData.existing = 1;
	const middleware = defineMiddleware(async () => ({ user: { name: "Ann" } }));

	expect(await middleware.enter!(ev)).toBeUndefined();
	expect(ev.appData).toEqual({ existing: 1, user: { name: "Ann" } });
});

test("a Response from enter short-circuits, and nothing is merged", async () => {
	const ev = event();
	const middleware = defineMiddleware(() => seeOther("/login"));

	const response = await middleware.enter!(ev);
	expect(response).toBeInstanceOf(Response);
	expect(response!.status).toBe(303);
	expect(ev.appData).toEqual({});
});

test("nothing returned adds nothing, and exit is kept", async () => {
	const exit = vi.fn();
	const middleware = defineMiddleware(() => {}, exit);
	const ev = event();
	await middleware.enter!(ev);
	expect(ev.appData).toEqual({});
	expect(middleware.exit).toBe(exit);
});

test("a route's handlers read what its typed middleware added", async () => {
	const auth = defineMiddleware((ev) =>
		ev.request.headers.has("Authorization") ? { user: { name: "Ann" } } : seeOther("/login"),
	);
	const db = defineMiddleware(() => ({ db: { count: () => 3 } }));
	const endPoint = {
		middleware: [auth, db],
		get: async (event: any) =>
			ok({ name: event.appData.user.name, count: event.appData.db.count() }),
	};
	const routes: ManifestRoute[] = [
		{
			path: "/api/me",
			type: SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: endPoint }),
			subFolder: undefined,
		},
	];
	const load = createServerLoad(new Router().addPages(routes));

	const signedIn = await load(
		new ServerEvent(
			new Request("http://localhost/api/me", { headers: { Authorization: "Bearer x" } }),
		),
	);
	expect(await signedIn.json()).toEqual({ name: "Ann", count: 3 });

	const signedOut = await load(event("/api/me"));
	expect(signedOut.status).toBe(303);
	expect(signedOut.headers.get("Location")).toBe("/login");
});

function routeLoad(endPoint: object, global: any[] = []) {
	const routes: ManifestRoute[] = [
		{
			path: "/api",
			type: SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: endPoint }),
			subFolder: undefined,
		},
	];
	return createServerLoad(new Router().addPages(routes), "", global);
}

test("required middleware runs first, once, and its exit runs after", async () => {
	const log: string[] = [];
	const db = defineMiddleware(
		() => {
			log.push("db");
			return { db: { name: "main" } };
		},
		() => void log.push("db exit"),
	);
	const auth = defineMiddleware({ requires: [db] }, (ev) => {
		log.push(`auth reads ${ev.appData.db.name}`);
		return { user: "Ann" };
	});
	const audit = defineMiddleware({ requires: [db, auth] }, (ev) => {
		log.push(`audit ${ev.appData.user}`);
	});
	const load = routeLoad({
		middleware: [auth, audit],
		get: async (event: any) => {
			log.push("get");
			return ok(event.appData.user);
		},
	});

	expect(await (await load(event("/api"))).text()).toBe("Ann");
	expect(log).toEqual(["db", "auth reads main", "audit Ann", "get", "db exit"]);
});

test("required middleware that already ran for the request isn't run again", async () => {
	let runs = 0;
	const db = defineMiddleware(() => ({ db: ++runs }));
	const auth = defineMiddleware({ requires: [db] }, (ev) => ({ user: `user of ${ev.appData.db}` }));
	const load = routeLoad(
		{ middleware: [auth], get: async (event: any) => ok(event.appData.user) },
		[db],
	);
	expect(await (await load(event("/api"))).text()).toBe("user of 1");
	expect(runs).toBe(1);
});

test("a short-circuit in required middleware skips the rest", async () => {
	const guard = defineMiddleware(() => seeOther("/login"));
	const after = vi.fn();
	const page = defineMiddleware({ requires: [guard] }, after);
	const response = await routeLoad({ middleware: [page], get: async () => ok("1") })(event("/api"));
	expect(response.status).toBe(303);
	expect(after).not.toHaveBeenCalled();
});

test("middleware can't require each other in a loop", async () => {
	const a: any = { enter: () => {} };
	const b: any = { enter: () => {}, requires: [a] };
	a.requires = [b];
	await expect(
		routeLoad({ middleware: [a], get: async () => ok("1") })(event("/api")),
	).rejects.toThrow("in a loop");
});
