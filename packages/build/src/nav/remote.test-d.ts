import notFound from "../response/notFound";
import ok from "../response/ok";
import unprocessable from "../response/unprocessable";
import type PageServerEndPoint from "../types/PageServerEndPoint";
import type ServerEndPoint from "../types/ServerEndPoint";
import type { StandardSchemaV1 } from "../types/StandardSchema";
import { remote } from "./remote";
import type { ActionFailure } from "./serverCalls";

declare function expectType<_T extends true>(): void;

type Equals<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

declare const titleSchema: StandardSchemaV1<{ title?: string }, { title: string }>;
declare const sortSchema: StandardSchemaV1<{ sort?: string }, { sort: "asc" | "desc" }>;

const postSchema = { get: sortSchema, patch: titleSchema };
const post = {
	schema: postSchema,
	get: async (event) => ok({ id: event.params.id, sort: (await event.query()).sort }),
	patch: async (event) => ok({ title: (await event.json()).title }),
	del: async () => new Response(null, { status: 204 }),
} satisfies ServerEndPoint<"/api/posts/[id]", typeof postSchema>;

// Error responses throw, so they aren't part of a call's result. (A typed
// response alongside a plain `new Response()` is folded into Response by
// TypeScript, so that handler's result is untyped)
const mixed = {
	get: async (event) =>
		event.params.id === "0"
			? notFound()
			: event.params.id === "1"
				? unprocessable({ message: "No" })
				: ok({ found: true }),
	patch: async (event) => (event.params.id ? ok({ found: true }) : new Response("text")),
	del: async () => new Response(null, { status: 204 }),
} satisfies ServerEndPoint<"/api/mixed/[id]">;

const posts = {
	post: async () => ok({ created: true }),
} satisfies ServerEndPoint<"/api/posts">;

const pageSchema = { save: titleSchema };
const page = {
	schema: pageSchema,
	load: async () => ok({ title: "Hi" }),
	actions: {
		save: async ({ form }) => ok({ saved: (await form()).title }),
	},
} satisfies PageServerEndPoint<"/posts/[id]", Record<string, any>, typeof pageSchema>;

async function calls(): Promise<void> {
	// --- Endpoints ---

	const one = remote<typeof post>("/api/posts/[id]", { id: 5 });
	const data = await one.get({ query: { sort: "asc" }, staleTime: 1000 });
	expectType<Equals<typeof data, { id: string; sort: "asc" | "desc" }>>();
	await one.patch({ body: { title: "Hi" } });
	// @ts-expect-error -- typed by the patch schema
	await one.patch({ body: { title: 5 } });
	await one.del();
	const mixedCall = remote<typeof mixed>("/api/mixed/[id]", { id: 1 });
	expectType<Equals<Awaited<ReturnType<typeof mixedCall.get>>, { found: boolean }>>();
	expectType<Equals<Awaited<ReturnType<typeof mixedCall.patch>>, unknown>>();
	expectType<Equals<Awaited<ReturnType<typeof mixedCall.del>>, unknown>>();
	expectType<Equals<typeof one.patch.pending, number>>();
	// @ts-expect-error -- the endpoint has no put
	void one.put;

	// Query helpers
	await one.patch({
		body: { title: "Hi" },
		optimistic: [one.override((current) => ({ ...current, sort: "desc" }))],
		queries: [one.ref({ query: { sort: "asc" } })],
	});
	expectType<Equals<ReturnType<typeof one.isOptimistic>, boolean>>();
	// @ts-expect-error -- typed by the get schema
	one.ref({ query: { sort: 5 } });

	// The path is the endpoint's route
	// @ts-expect-error -- not the endpoint's route
	remote<typeof post>("/api/post/[id]", { id: 5 });
	// @ts-expect-error -- its params are required
	remote<typeof post>("/api/posts/[id]");
	// @ts-expect-error -- and checked
	remote<typeof post>("/api/posts/[id]", { slug: 5 });

	// No get, so no query helpers
	const many = remote<typeof posts>("/api/posts");
	await many.post();
	// @ts-expect-error -- the endpoint has no get
	void many.get;
	// @ts-expect-error -- or actions
	void many.actions;

	// --- Pages ---

	const edit = remote<typeof page>("/posts/[id]", { id: "1" });
	const result = await edit.actions.save({ form: { title: "Hi" } });
	if (result.ok) expectType<Equals<typeof result.data, { saved: string } | undefined>>();
	else expectType<Equals<typeof result.data, ActionFailure | undefined>>();
	// @ts-expect-error -- not one of its actions
	void edit.actions.remove;
	expectType<Equals<typeof edit.forms.save.fields.title, "title">>();
	// @ts-expect-error -- a page's load isn't a query
	void edit.get;
}
void calls;
