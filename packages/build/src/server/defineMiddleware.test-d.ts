import ok from "../response/ok";
import seeOther from "../response/seeOther";
import type Site from "../site/Site";
import type AppData from "../types/AppData";
import type PageServerEndPoint from "../types/PageServerEndPoint";
import type ServerEndPoint from "../types/ServerEndPoint";
import type ServerHook from "../types/ServerHook";
import defineMiddleware from "./defineMiddleware";
import { jwt, requestId } from "../middleware";
import type {
	MiddlewareContext,
	MiddlewareFromClient,
	MiddlewareToClient,
	TypedMiddleware,
} from "./defineMiddleware";
import { clientMiddleware } from "../nav/clientMiddleware";
import { command, query } from "../nav/serverCalls";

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

// --- Middleware that builds on other middleware ---

const session = defineMiddleware({ requires: [db] }, (ev) => {
	// What the required middleware added is typed
	expectType<Equals<typeof ev.appData.db, Database>>();
	return { sessionCount: ev.appData.db.query("select") };
});
const audit = defineMiddleware({ requires: [session, auth] }, (ev) => {
	expectType<Equals<typeof ev.appData.sessionCount, number>>();
	expectType<Equals<typeof ev.appData.user, User>>();
});
// A route that uses it gets what it and its requirements add
const audited = {
	middleware: [audit],
	get: async (event) => {
		expectType<Equals<typeof event.appData.db, Database>>();
		expectType<Equals<typeof event.appData.user, User>>();
		return ok({ count: event.appData.sessionCount });
	},
} satisfies ServerEndPoint<"/api/audited", {}, [typeof audit]>;
void audited;

// --- First-party middleware ---

const signedToken = jwt<{ sub: string; role: "admin" | "user" }>({ secret: "x" });
const withIds = requestId();
const signedTokenRoute = {
	middleware: [signedToken, withIds],
	get: async (event) => {
		expectType<Equals<typeof event.appData.jwt.role, "admin" | "user">>();
		expectType<Equals<typeof event.appData.requestId, string>>();
		return ok({ id: event.appData.jwt.sub });
	},
} satisfies ServerEndPoint<"/api/token", {}, [typeof signedToken, typeof withIds]>;
void signedTokenRoute;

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

// --- Values from the client ---

declare const tokenSchema: import("../types/StandardSchema").StandardSchemaV1<
	{ token: string },
	{ token: string; parsed: true }
>;
const tokenAuth = defineMiddleware({ fromClient: tokenSchema }, (_ev, sent) => {
	// The schema's output, or undefined when nothing was sent
	expectType<Equals<typeof sent, { token: string; parsed: true } | undefined>>();
	return sent ? { user: { name: sent.token } } : seeOther("/login");
});
expectType<Equals<MiddlewareFromClient<typeof tokenAuth>, { token: string }>>();

// Client middleware is typed by the server middleware, imported as a type
void clientMiddleware<typeof tokenAuth>((call, next) => {
	call.context.token = "abc";
	// @ts-expect-error -- typed by the schema's input
	call.context.token = 5;
	return next();
});
// Or untyped
void clientMiddleware((call, next) => {
	call.context.anything = 1;
	return next();
});

const secured = {
	middleware: [tokenAuth],
	get: async (event) => ok({ name: event.appData.user.name }),
	post: async () => ok({}),
} satisfies ServerEndPoint<"/api/secure", {}, [typeof tokenAuth]>;

async function calls(): Promise<void> {
	// A call's context is typed by the endpoint's middleware
	await query<typeof secured>("/api/secure", { context: { token: "abc" } });
	await command<typeof secured>("/api/secure").post({ context: { token: "abc" } });
	// @ts-expect-error -- typed by the schema's input
	await query<typeof secured>("/api/secure", { context: { token: 5 } });
}
void calls;

// --- Values back to the client ---

const sessionInfo = defineMiddleware({ toClient: () => ({ expiresIn: 60 }) }, (_ev, sent) => {
	// No fromClient schema, so nothing is read
	expectType<Equals<typeof sent, undefined>>();
	return { session: "s1" };
});
expectType<Equals<MiddlewareToClient<typeof sessionInfo>, { expiresIn: number }>>();
expectType<Equals<MiddlewareFromClient<typeof sessionInfo>, {}>>();
expectType<Equals<MiddlewareContext<[typeof sessionInfo]>, { session: string }>>();
// Both ways at once
const both = defineMiddleware(
	{ fromClient: tokenSchema, toClient: () => ({ traceId: "t" }) },
	(_ev, sent) => ({ token: sent?.token }),
);
expectType<Equals<MiddlewareFromClient<typeof both>, { token: string }>>();
expectType<
	Equals<
		MiddlewareToClient<[typeof both, typeof sessionInfo]>,
		{ traceId: string } & { expiresIn: number }
	>
>();

void clientMiddleware<[typeof both, typeof sessionInfo]>(async (call, next) => {
	call.context.token = "abc";
	const response = await next();
	const expires: number | undefined = call.fromServer.expiresIn;
	const trace: string | undefined = call.fromServer.traceId;
	// @ts-expect-error -- typed by toClient's result
	const wrong: string | undefined = call.fromServer.expiresIn;
	void [expires, trace, wrong];
	return response;
});
