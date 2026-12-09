import type { RouteParamsOf } from "./ParseRouteParams";
import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import type { MiddlewareContext, TypedMiddleware } from "../server/defineMiddleware";
import type { OpenApiEndpointOverrides } from "../openapi/types";
import type ServerLoadEvent from "./ServerLoadEvent";
import type { FormDataRecord, QueryRecord } from "./ServerLoadEvent";
import type { StandardSchemaV1 } from "./StandardSchema";
import type ServerRequest from "./ServerRequest";

/**
 * Optional standard schemas for +server endpoints, keyed by handler name.
 * Any schema implementing the Standard Schema interface (zod, valibot,
 * arktype, etc) can be used.
 *
 * - `get`/`head` schemas validate the URL's query string, surfaced through
 *   `event.query()`
 * - `post`/`patch`/`put`/`del`/`options` schemas validate the JSON request
 *   body, surfaced through `event.json()`
 * - a `params` schema validates (and generally coerces) the route params,
 *   surfaced through `event.params`
 *
 * When a request body or query string fails validation, the handler is not
 * called and a 422 response with the schema's issues is returned. When route
 * params fail validation, a 404 response is returned, since the URL can't
 * refer to an existing resource.
 */
export type ServerEndPointSchemas = {
	params?: StandardSchemaV1;
	get?: StandardSchemaV1;
	post?: StandardSchemaV1;
	patch?: StandardSchemaV1;
	put?: StandardSchemaV1;
	del?: StandardSchemaV1;
	options?: StandardSchemaV1;
	head?: StandardSchemaV1;
};

/**
 * The json body type for a handler, inferred from its schema. Falls back to
 * `unknown` for handlers without a declared schema.
 */
export type SchemaBody<Schemas extends ServerEndPointSchemas, Method extends string> = [
	Method,
] extends [keyof Schemas & string]
	? Schemas[Method] extends StandardSchemaV1
		? StandardSchemaV1.InferOutput<Schemas[Method]>
		: unknown
	: unknown;

/**
 * The query type for a handler, inferred from its schema. Falls back to a
 * loose record for handlers without a declared schema.
 */
export type SchemaQuery<Schemas extends ServerEndPointSchemas, Method extends string> = [
	Method,
] extends [keyof Schemas & string]
	? Schemas[Method] extends StandardSchemaV1
		? StandardSchemaV1.InferOutput<Schemas[Method]>
		: QueryRecord
	: QueryRecord;

/**
 * The route params type for an endpoint, inferred from its `params` schema.
 * Falls back to the route's string params when no schema is declared.
 */
export type ParamsOf<
	Schemas extends { params?: StandardSchemaV1 },
	Route extends string | undefined,
> = Schemas extends { params: StandardSchemaV1 }
	? StandardSchemaV1.InferOutput<Schemas["params"]>
	: RouteParamsOf<Route>;

/**
 * For +server. Annotate with a route path to get typed params, e.g.
 * `ServerEndPoint<"/api/posts/[id]">`, and with a schemas object to get
 * typed (and validated) request bodies, query strings and params, e.g.
 * `ServerEndPoint<"/api/posts", typeof schema>`.
 */
type ServerEndPoint<
	Route extends string | undefined = undefined,
	Schemas extends ServerEndPointSchemas = ServerEndPointSchemas,
	Middleware extends readonly TypedMiddleware<any>[] = [],
> = MiddlewareOption<Middleware> & {
	/**
	 * Optional standard schemas for validating requests, keyed by handler
	 * name (plus a `params` schema for the route params), e.g.
	 *
	 * ```ts
	 * const schema = {
	 *   params: z.object({ id: z.coerce.number() }),
	 *   get: z.object({ sort: z.enum(["asc", "desc"]) }),
	 *   post: z.object({ title: z.string() }),
	 * };
	 * export default {
	 *   schema,
	 *   get: async (event) => ok(await event.query()),
	 *   post: async (event) => ok((await event.json()).title),
	 * } satisfies ServerEndPoint<"/api/posts/[id]", typeof schema>;
	 * ```
	 */
	schema?: Schemas | undefined;
	/**
	 * Raw OpenAPI overrides for this endpoint's operations, keyed by handler
	 * name (`del` for DELETE), merged over what the `openApi()` plugin derives
	 * from the schemas. Use it for a JSON Schema request body (no Standard
	 * Schema wrapper needed), response statuses and headers, extra parameters,
	 * or an operation's summary/operationId/tags, e.g.
	 *
	 * ```ts
	 * export default {
	 *   openapi: {
	 *     post: {
	 *       requestBody: { content: { "application/json": { schema: postJsonSchema } } },
	 *       responses: {
	 *         "201": { description: "Created", headers: { Location: { schema: { type: "string" } } } },
	 *         "409": { description: "Conflict" },
	 *       },
	 *     },
	 *   },
	 *   post: async (event) => created(await createPost(await event.json())),
	 * } satisfies ServerEndPoint;
	 * ```
	 */
	openapi?: OpenApiEndpointOverrides | undefined;
	/**
	 * Performs a GET. Its schema validates the query string.
	 */
	get?: ServerRequest<
		Route,
		unknown,
		FormDataRecord,
		SchemaQuery<Schemas, "get">,
		ParamsOf<Schemas, Route>,
		MiddlewareContext<Middleware>
	>;
	/**
	 * Answers several GETs together, when client queries made with
	 * `batch: true` reach this endpoint in one batch: e.g. one database query
	 * for a list's rows rather than one per row. Each event has been through
	 * the route's hooks and middleware and validated, as for `get`. Returns
	 * one response per event, in the same order. Requests that aren't batched
	 * still go to `get`, which can call this with one event.
	 */
	getBatch?: (
		events: ServerLoadEvent<
			Route,
			unknown,
			FormDataRecord,
			SchemaQuery<Schemas, "get">,
			ParamsOf<Schemas, Route>,
			MiddlewareContext<Middleware>
		>[],
	) => readonly (Response | undefined | void)[] | Promise<readonly (Response | undefined | void)[]>;
	/**
	 * Performs a POST. Its schema validates the JSON request body.
	 */
	post?: ServerRequest<
		Route,
		SchemaBody<Schemas, "post">,
		FormDataRecord,
		QueryRecord,
		ParamsOf<Schemas, Route>,
		MiddlewareContext<Middleware>
	>;
	/**
	 * Performs a PATCH. Its schema validates the JSON request body.
	 */
	patch?: ServerRequest<
		Route,
		SchemaBody<Schemas, "patch">,
		FormDataRecord,
		QueryRecord,
		ParamsOf<Schemas, Route>,
		MiddlewareContext<Middleware>
	>;
	/**
	 * Performs a PUT. Its schema validates the JSON request body.
	 */
	put?: ServerRequest<
		Route,
		SchemaBody<Schemas, "put">,
		FormDataRecord,
		QueryRecord,
		ParamsOf<Schemas, Route>,
		MiddlewareContext<Middleware>
	>;
	/**
	 * Performs a DELETE. Its schema validates the JSON request body.
	 */
	del?: ServerRequest<
		Route,
		SchemaBody<Schemas, "del">,
		FormDataRecord,
		QueryRecord,
		ParamsOf<Schemas, Route>,
		MiddlewareContext<Middleware>
	>;
	/**
	 * Performs an OPTIONS request. Its schema validates the JSON request body.
	 */
	options?: ServerRequest<
		Route,
		SchemaBody<Schemas, "options">,
		FormDataRecord,
		QueryRecord,
		ParamsOf<Schemas, Route>,
		MiddlewareContext<Middleware>
	>;
	/**
	 * Performs a HEAD request. Its schema validates the query string.
	 */
	head?: ServerRequest<
		Route,
		unknown,
		FormDataRecord,
		SchemaQuery<Schemas, "head">,
		ParamsOf<Schemas, Route>,
		MiddlewareContext<Middleware>
	>;
};

/**
 * The `middleware` option of a server endpoint. When the endpoint's type names
 * typed middleware (see `defineMiddleware`), it's required, and must start
 * with them in the same order, so that what they add to `appData` is there.
 */
export type MiddlewareOption<Middleware extends readonly TypedMiddleware<any>[]> = 0 extends 1 &
	Middleware
	? { middleware?: readonly MiddlewareFunction[] }
	: Middleware extends readonly []
		? {
				/**
				 * Route middleware, run for this route's handlers after the
				 * global middleware (see `site.middleware`) and the folder
				 * hooks, so it can read what the hooks loaded from
				 * `ev.appData` (e.g. the user). `enter` may return a Response
				 * to short-circuit; `exit` hooks run in reverse. Middleware see
				 * the raw request url.
				 */
				middleware?: readonly MiddlewareFunction[];
			}
		: {
				/**
				 * Route middleware, starting with the typed middleware named in
				 * the route's type, whose additions to `appData` its handlers
				 * read. See `defineMiddleware`.
				 */
				middleware: readonly [...Middleware, ...MiddlewareFunction[]];
			};

export default ServerEndPoint;
