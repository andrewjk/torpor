import ok from "../response/ok";
import type PageServerEndPoint from "../types/PageServerEndPoint";
import type ServerEndPoint from "../types/ServerEndPoint";
import type ServerLoadEvent from "../types/ServerLoadEvent";
import type { StandardSchemaV1 } from "../types/StandardSchema";
import { action, command, isOptimistic, override, query, queryRef } from "./serverCalls";
import type { ActionCalls, ActionFailure, EndpointRoute } from "./serverCalls";

declare function expectType<_T extends true>(): void;

type Equals<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

declare const titleSchema: StandardSchemaV1<{ title?: string }, { title: string }>;
declare const sortSchema: StandardSchemaV1<{ sort?: string }, { sort: "asc" | "desc" }>;

// --- Endpoints, as `+server` and `+page.server` files export them ---

const postSchema = { get: sortSchema, patch: titleSchema };
const post = {
	schema: postSchema,
	get: async (event) => ok({ id: event.params.id, sort: (await event.query()).sort }),
	patch: async (event) => ok({ title: (await event.json()).title }),
	del: async () => new Response(null, { status: 204 }),
} satisfies ServerEndPoint<"/api/posts/[id]", typeof postSchema>;

// An endpoint can answer batched queries together
const getUsers = async (events: ServerLoadEvent<"/api/users/[id]">[]) =>
	events.map((event) => ok({ id: event.params.id }));
const user = {
	get: async (event) => (await getUsers([event]))[0],
	getBatch: getUsers,
} satisfies ServerEndPoint<"/api/users/[id]">;
expectType<Equals<EndpointRoute<typeof user>, "/api/users/[id]">>();
async function batchedUser(): Promise<void> {
	const result = await query<typeof user>("/api/users/[id]", { params: { id: 1 }, batch: true });
	expectType<Equals<typeof result, { id: string } | Response>>();
}
void batchedUser;

const time = {
	get: async () => ok({ time: 1 }),
} satisfies ServerEndPoint<"/api/time">;

const unannotated = {
	get: async (event) => ok({ url: event.url.href }),
} satisfies ServerEndPoint;

const page = {
	actions: {
		save: async (event) => ok({ id: event.params.id }),
		remove: async (_event) => undefined,
	},
} satisfies PageServerEndPoint<"/posts/[id]">;

// --- The route is read from the annotation ---

expectType<Equals<EndpointRoute<typeof post>, "/api/posts/[id]">>();
expectType<Equals<EndpointRoute<typeof page>, "/posts/[id]">>();
// Handlers that don't take the event can't carry the route
expectType<Equals<EndpointRoute<typeof time>, string>>();
expectType<Equals<EndpointRoute<typeof unannotated>, string>>();

// --- query ---

async function queries(): Promise<void> {
	const result = await query<typeof post>("/api/posts/[id]", {
		params: { id: 5 },
		query: { sort: "asc" },
	});
	expectType<Equals<typeof result, { id: string; sort: "asc" | "desc" } | Response>>();

	// @ts-expect-error -- the path must be the endpoint's route
	await query<typeof post>("/api/post/[id]", { params: { id: 5 } });
	// @ts-expect-error -- the params are required
	await query<typeof post>("/api/posts/[id]");
	// @ts-expect-error -- and checked
	await query<typeof post>("/api/posts/[id]", { params: { slug: "a" } });
	// @ts-expect-error -- the query is typed by the get schema
	await query<typeof post>("/api/posts/[id]", { params: { id: 5 }, query: { sort: "up" } });

	await query<typeof post>("/api/posts/[id]", { params: { id: 5 }, batch: true });

	// An unannotated endpoint takes any path
	await query<typeof unannotated>("/anything");
	await query<typeof time>("/api/time");
}

// --- command ---

async function commands(): Promise<void> {
	const calls = command<typeof post>("/api/posts/[id]", { id: "a" });
	expectType<Equals<keyof typeof calls, "patch" | "del">>();

	const updated = await calls.patch({ body: { title: "Hi" } });
	expectType<Equals<typeof updated, { title: string } | Response>>();

	// @ts-expect-error -- the body is typed by the patch schema
	await calls.patch({ body: { name: "Hi" } });
	// @ts-expect-error -- the params are required
	command<typeof post>("/api/posts/[id]");
}

// --- action ---

async function actions(): Promise<void> {
	const calls = action<typeof page>("/posts/[id]", { id: 1 });
	expectType<Equals<keyof typeof calls, "save" | "remove">>();

	const result = await calls.save({ form: { title: "Hi" } });
	if (result.ok) {
		expectType<Equals<typeof result.data, { id: string } | undefined>>();
	} else {
		expectType<Equals<typeof result.data, ActionFailure | undefined>>();
	}

	// A form element or FormData is fine too
	await calls.save({ form: new FormData() });

	// Form values are loosely typed: a page's actions map is keyed by string,
	// so an action's schema doesn't reach its event
	await calls.save({ form: { title: "Hi", tags: ["a", "b"], count: 2 } });
	// @ts-expect-error -- the path must be the page's route
	action<typeof page>("/post/[id]", { id: 1 });
}

// --- override ---

async function overrides(): Promise<void> {
	const update = override<typeof post>(
		"/api/posts/[id]",
		(current) => {
			// The current result is the parsed one, without the raw Response
			expectType<Equals<typeof current, { id: string; sort: "asc" | "desc" }>>();
			return { ...current, sort: "desc" };
		},
		{ params: { id: 5 }, query: { sort: "asc" } },
	);
	await command<typeof post>("/api/posts/[id]", { id: 5 }).patch({
		body: { title: "Hi" },
		optimistic: [update],
	});
	await action<typeof page>("/posts/[id]", { id: 1 }).save({ optimistic: [update] });

	// @ts-expect-error -- the update returns the query's result type
	override<typeof post>("/api/posts/[id]", () => ({ id: 1 }), { params: { id: 5 } });
	// @ts-expect-error -- the params are required
	override<typeof post>("/api/posts/[id]", (current) => current);

	expectType<Equals<ReturnType<typeof isOptimistic>, boolean>>();
	isOptimistic<typeof post>("/api/posts/[id]", { params: { id: 5 } });
	// @ts-expect-error -- the path must be the endpoint's route
	isOptimistic<typeof post>("/api/post/[id]", { params: { id: 5 } });

	const posts = queryRef<typeof post>("/api/posts/[id]", { params: { id: 5 } });
	await command<typeof post>("/api/posts/[id]", { id: 5 }).del({ queries: [posts, update] });
	await action<typeof page>("/posts/[id]", { id: 1 }).save({ queries: [posts] });
	// @ts-expect-error -- the params are required
	queryRef<typeof post>("/api/posts/[id]");
}

void queries;
void overrides;
void commands;
void actions;

// An unannotated page type accepts any action name
expectType<Equals<keyof ActionCalls<PageServerEndPoint>, string>>();

// Callers count their calls in flight
declare const pageCalls: ActionCalls<typeof page>;
expectType<Equals<typeof pageCalls.save.pending, number>>();
