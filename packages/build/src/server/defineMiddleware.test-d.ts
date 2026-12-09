import ok from "../response/ok";
import seeOther from "../response/seeOther";
import type Site from "../site/Site";
import type AppData from "../types/AppData";
import type PageServerEndPoint from "../types/PageServerEndPoint";
import type ServerEndPoint from "../types/ServerEndPoint";
import type ServerHook from "../types/ServerHook";
import defineMiddleware from "./defineMiddleware";
import type { MiddlewareContext, TypedMiddleware } from "./defineMiddleware";

declare function expectType<_T extends true>(): void;

type Equals<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

type User = { name: string };
declare function getUser(): Promise<User | undefined>;

// What global middleware and folder hooks add, declared for every request.
// (Optional, since this declaration applies to every file checked with this
// one, and other tests make events with an empty appData)
declare module "../types/AppData" {
	export default interface AppData {
		requestId?: string;
	}
}

// --- defineMiddleware ---

const auth = defineMiddleware(async () => {
	const user = await getUser();
	if (!user) return seeOther("/login");
	return { user };
});
type Database = { query: (sql: string) => number };
declare const database: Database;
const db = defineMiddleware(() => ({ db: database }));
const logger = defineMiddleware(() => {});

expectType<Equals<typeof auth, TypedMiddleware<{ user: User }>>>();
expectType<Equals<typeof logger, TypedMiddleware<{}>>>();
expectType<
	Equals<
		MiddlewareContext<[typeof auth, typeof db]>,
		{ user: User } & { db: { query: (_sql: string) => number } } & {}
	>
>();

// --- Endpoints ---

const me = {
	middleware: [auth, db],
	get: async (event) => {
		expectType<Equals<typeof event.appData.user, User>>();
		expectType<Equals<typeof event.appData.requestId, string | undefined>>();
		// Undeclared keys are still allowed
		expectType<Equals<typeof event.appData.other, any>>();
		return ok({ name: event.appData.user.name, rows: event.appData.db.query("") });
	},
} satisfies ServerEndPoint<"/api/me", {}, [typeof auth, typeof db]>;

// @ts-expect-error -- the typed middleware must be listed
void ({ get: async () => ok({}) } satisfies ServerEndPoint<"/api/me", {}, [typeof auth]>);
// @ts-expect-error -- in the same order, first
void ({ middleware: [db, auth], get: async () => ok({}) } satisfies ServerEndPoint<
	"/api/me",
	{},
	[typeof auth, typeof db]
>);
// Other middleware can follow them
void ({ middleware: [auth, { enter: () => {} }], get: async () => ok({}) } satisfies ServerEndPoint<
	"/api/me",
	{},
	[typeof auth]
>);

// Without typed middleware, only AppData is typed
void ({
	get: async (event) => {
		expectType<Equals<typeof event.appData.requestId, string | undefined>>();
		// @ts-expect-error -- the user isn't there
		const _name: string = event.appData.user.name;
		return ok({});
	},
} satisfies ServerEndPoint<"/api/time">);

const page = {
	middleware: [auth],
	load: async (event) => ok({ name: event.appData.user.name }),
	actions: {
		save: async (event) => ok({ by: event.appData.user.name }),
	},
} satisfies PageServerEndPoint<"/account", Record<string, any>, {}, [typeof auth]>;

// Hooks see AppData
const hook = {
	enter: (event) => {
		expectType<Equals<typeof event.appData.requestId, string | undefined>>();
	},
} satisfies ServerHook;

// Typed endpoints can be added as code routes
declare const site: Site;
site.addRoute("/api/me", { server: me });
site.addRoute("/account", { pageServer: page, hookServer: hook });

void (null as unknown as AppData);
