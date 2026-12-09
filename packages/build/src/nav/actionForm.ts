import type { StandardSchemaV1 } from "../types/StandardSchema";
import type { ActionFailure, ActionsOf, ResponseBody } from "./serverCalls";

/** The names of a page's actions, from its `+page.server` file's type. */
export type ActionName<Endpoint> = [ActionsOf<Endpoint>] extends [never]
	? string
	: keyof ActionsOf<Endpoint> & string;

/**
 * The field names an action reads: the keys of its schema's input when it has
 * one, or of what its `form()` returns, or any string.
 */
export type ActionFieldName<Endpoint, Name extends string> = string &
	(Endpoint extends { schema?: infer Schemas }
		? NonNullable<Schemas> extends { [Key in Name]: StandardSchemaV1 }
			? StandardSchemaV1.InferInput<NonNullable<Schemas>[Name]> extends object
				? keyof StandardSchemaV1.InferInput<NonNullable<Schemas>[Name]>
				: string
			: HandlerFieldName<ActionsOf<Endpoint>, Name>
		: HandlerFieldName<ActionsOf<Endpoint>, Name>);

type HandlerFieldName<Actions, Name extends string> = Name extends keyof Actions
	? Actions[Name] extends (event: infer Event) => any
		? Event extends { form: () => Promise<infer Form> }
			? Record<string, any> extends Form
				? string
				: keyof Form
			: string
		: string
	: string;

/**
 * What an action's result can be: its typed body, or a failure (4xx). A loose
 * record when the page isn't typed.
 */
export type ActionFormResult<Endpoint, Name extends string> = [ActionsOf<Endpoint>] extends [never]
	? Record<string, any>
	:
			| (Name extends keyof ActionsOf<Endpoint> ? ResponseBody<ActionsOf<Endpoint>[Name]> : unknown)
			| ActionFailure;

/** The page state that `result` reads: `$context.$page`. */
type PageFormState = { form?: unknown; formAction?: string } | undefined;

/** A typed form for one of a page's actions (see `actionForms`). */
export type ActionFormRef<Endpoint, Name extends string> = {
	/** The action's name. */
	readonly name: Name;
	/**
	 * The url to post the form to, for `<Form action>`: `?/name`, on the
	 * current page, or on the page `remote` named.
	 */
	readonly action: string;
	/**
	 * The action's field names, for `<Field name>` and inputs: each is its own
	 * name, typed by the action's schema (or its `form()`), so a misspelt or
	 * renamed field is a type error.
	 */
	readonly fields: { readonly [Key in ActionFieldName<Endpoint, Name>]: Key };
	/**
	 * The action's result, when the page's last form result (`$page.form`) was
	 * this action's: its typed body, or the failure it returned (e.g. its
	 * schema's issues). Undefined otherwise.
	 *
	 * @param page The page state, `$context.$page`
	 */
	result(page: PageFormState): ActionFormResult<Endpoint, Name> | undefined;
};

/** Each field's name, for any field asked for. */
const fieldNames: Record<string, string> = new Proxy(
	{},
	{ get: (_target, key) => (typeof key === "string" ? key : undefined) },
);

/** A typed form for each of a page's actions (see `actionForms`). */
export type ActionForms<Endpoint> = {
	readonly [Name in ActionName<Endpoint>]: ActionFormRef<Endpoint, Name>;
};

/**
 * Typed forms for a page's actions, one per action, e.g.
 *
 * ```ts
 * import type server from "./+page.server";
 * const forms = actionForms<typeof server>();
 * ```
 * ```html
 * <Form action={forms.create.action}>
 *   <Field name={forms.create.fields.title}>...</Field>
 * </Form>
 * {#if forms.create.result($page)?.id} Saved {/if}
 * ```
 *
 * The page comes in as a type-only import, so no server code reaches the
 * client. The action's name is checked against the page's actions, and its
 * field names against its schema (or its `form()`). Each is a plain form
 * posting to `?/name`, so it works without JavaScript, as any `<Form>` does.
 */
export function actionForms<Endpoint = unknown>(): ActionForms<Endpoint>;
/** @internal With the page's url, for `remote`. */
export function actionForms<Endpoint = unknown>(url: string): ActionForms<Endpoint>;
export function actionForms<Endpoint = unknown>(url = ""): ActionForms<Endpoint> {
	const made = new Map<string, ActionFormRef<unknown, string>>();
	return new Proxy({} as ActionForms<Endpoint>, {
		get: (_target, name) => {
			// (Not `then`, so that the forms aren't taken for a promise)
			if (typeof name !== "string" || name === "then") return undefined;
			let form = made.get(name);
			if (!form) {
				form = actionForm(name, url);
				made.set(name, form);
			}
			return form;
		},
	});
}

/** A typed form for one action. */
function actionForm(name: string, url: string): ActionFormRef<unknown, string> {
	return {
		name,
		action: `${url}?/${encodeURIComponent(name)}`,
		fields: fieldNames,
		result: (page) => (page?.formAction === name ? (page.form as ActionFailure) : undefined),
	};
}
