import badRequest from "../response/badRequest";
import ok from "../response/ok";
import type PageServerEndPoint from "../types/PageServerEndPoint";
import type { StandardSchemaV1 } from "../types/StandardSchema";
import { actionForms } from "./actionForm";
import type { ActionFieldName, ActionName } from "./actionForm";
import { action } from "./serverCalls";
import type { ActionFailure } from "./serverCalls";

declare function expectType<_T extends true>(): void;

type Equals<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

declare const postSchema: StandardSchemaV1<
	{ title: string; body?: string; draft?: "on" },
	{ title: string; body: string; draft: boolean }
>;

const schema = { create: postSchema };
const server = {
	schema,
	actions: {
		create: async ({ form }) => {
			const post = await form();
			return post.title ? ok({ id: 1 }) : badRequest({ message: "No title" });
		},
		remove: async () => ok({ removed: true }),
		rename: async ({ form }) => ok({ to: (await form()).name }),
	},
} satisfies PageServerEndPoint<"/posts", Record<string, any>, typeof schema>;

declare const page: { form?: Record<string, any>; formAction?: string };

// --- Names ---

expectType<Equals<ActionName<typeof server>, "create" | "remove" | "rename">>();
const forms = actionForms<typeof server>();
// @ts-expect-error -- not one of the page's actions
void forms.delete;

// --- Fields ---

const create = forms.create;
expectType<Equals<typeof create.name, "create">>();
// From the schema's input
expectType<Equals<ActionFieldName<typeof server, "create">, "title" | "body" | "draft">>();
expectType<Equals<typeof create.fields.title, "title">>();
// @ts-expect-error -- not one of the schema's fields
void create.fields.titel;
// Without a schema, any name
expectType<Equals<ActionFieldName<typeof server, "rename">, string>>();
void forms.rename.fields.anything;

// --- Results ---

expectType<
	Equals<
		ReturnType<typeof create.result>,
		{ id: number } | { message: string } | ActionFailure | undefined
	>
>();
const removed = forms.remove.result(page);
expectType<Equals<typeof removed, { removed: boolean } | ActionFailure | undefined>>();

// --- Untyped ---

const loose = actionForms().anything;
expectType<Equals<typeof loose.fields.whatever, string>>();
expectType<Equals<ReturnType<typeof loose.result>, Record<string, any> | undefined>>();

// --- The actions' own events ---

type CreateEvent = Parameters<NonNullable<typeof server.actions.create>>[0];
type RenameEvent = Parameters<NonNullable<typeof server.actions.rename>>[0];
// An action with a schema reads its output
expectType<
	Equals<Awaited<ReturnType<CreateEvent["form"]>>, { title: string; body: string; draft: boolean }>
>();
// The others on the same page are loose
expectType<Equals<Awaited<ReturnType<RenameEvent["form"]>>, any>>();

// And calls from code take the schema's fields
async function call(): Promise<void> {
	const calls = action<typeof server>("/posts");
	await calls.create({ form: { title: "Hi", draft: true } });
	// @ts-expect-error -- not one of the schema's fields
	await calls.create({ form: { titel: "Hi" } });
}
void call;
