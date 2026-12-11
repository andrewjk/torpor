import { type Component } from "@torpor/view";
import type { ExactRouteParams, ParseRouteParams, RouteParamsOf } from "./ParseRouteParams";
import type PageLoadEvent from "./PageLoadEvent";
import type { PageLoadReturn } from "./PageLoadReturn";
import type { StandardSchemaV1 } from "./StandardSchema";

/**
 * The search params type for a page, from its `search` schema's output (a
 * loose record without one).
 */
type SearchOf<SearchSchema> = [SearchSchema] extends [never]
	? Record<string, any>
	: [SearchSchema] extends [StandardSchemaV1]
		? LooseIfUnknown<StandardSchemaV1.InferOutput<SearchSchema>>
		: Record<string, any>;

/** A schema with an unknown output (e.g. the default `StandardSchemaV1`) gives a loose record. */
type LooseIfUnknown<T> = unknown extends T ? Record<string, any> : T;

/**
 * For +page. Annotate with a route path to get typed params, and with a data
 * shape to flag loads that return keys the page doesn't expect, e.g.
 * `PageEndPoint<"/posts/[id]", PageData<typeof server>>`. Annotate with a
 * search schema's type to get typed search params, e.g.
 * `PageEndPoint<"/posts", Record<string, any>, typeof search>`.
 */
export default interface PageEndPoint<
	Route extends string | undefined = undefined,
	Data = Record<string, any>,
	SearchSchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
> {
	/**
	 * Builds the route path for the page in a type-safe manner. The params
	 * object is checked for exact keys when `Route` is annotated.
	 *
	 * NOTE: The rest args conditional must stay INLINE — routing it through a
	 * type alias defeats `Params` inference, and excess keys stop being checked
	 */
	route?: <Params extends RouteParamsOf<Route>>(
		...args: Route extends string
			? string extends Route
				? [params?: Record<string, string>]
				: keyof ParseRouteParams<Route> extends never
					? []
					: {} extends ParseRouteParams<Route>
						? [params?: Params & ExactRouteParams<Params, ParseRouteParams<Route>>]
						: [params: Params & ExactRouteParams<Params, ParseRouteParams<Route>>]
			: [params?: Record<string, string>]
	) => string;
	/**
	 * Set to `false` on a page endpoint whose layouts are already rendered and
	 * whose page has no server load, to skip the `~server` request on
	 * client-side navigation. Folder hooks don't run for that navigation, so
	 * only use it when they don't gate access.
	 */
	serverData?: boolean;
	/**
	 * Static data for layouts: exposed to every component as `$page.meta` and
	 * replaced on each navigation, e.g. `meta: { bare: true }` on pages that
	 * want the root layout's header left out. Unlike load data, it's known
	 * before anything renders (no load needed), so the server HTML is right
	 * the first time.
	 */
	meta?: Record<string, any>;
	/**
	 * A standard schema (zod, valibot, arktype etc) for the url's search
	 * params, which validates and parses them (e.g. turning `?page=2` into a
	 * number) for `$page.search` and the `search` of client and server loads.
	 * Search params that don't match get the error page, with a 400 status;
	 * give the schema defaults or fallbacks (e.g. zod's `.catch()`) to accept
	 * them instead. The schema is passed the raw values: one string per
	 * param, or an array when a param is repeated.
	 */
	search?: SearchSchema;
	/**
	 * How long the page's loaded data stays fresh on the client, in
	 * milliseconds. Within that time, coming back to the same url (with the
	 * back button, or a link) shows the data it loaded before without loading
	 * it again, as does a link that was prefetched. Defaults to 0, so every
	 * visit loads. Clear it early with `invalidate()`; form actions clear it
	 * for every page.
	 */
	staleTime?: number;
	/**
	 * Loads data for the page.
	 */
	load?: (
		event: PageLoadEvent<Route, Record<string, any>, SearchOf<SearchSchema>>,
	) => PageLoadReturn<Data> | Promise<PageLoadReturn<Data>>;
	/**
	 * Marks the page for prerendering: `tb build` renders it to a static HTML
	 * file at build time. Layout flags apply to every route below them, and
	 * `site.prerender` applies to everything, so `false` can opt a single
	 * route (or section) back out. Dynamic routes need the params to build
	 * with, e.g. `prerender: { params: [{ id: "1" }] }` under `/posts/[id]`.
	 */
	prerender?: boolean | { params: Record<string, unknown>[] };
	/**
	 * Where the page's component renders. With `"server"`, it only renders on
	 * the server: the browser gets its HTML, but not its code or data, and
	 * doesn't hydrate it. Client navigation to it fetches its HTML. Its
	 * `lazy` components are islands, which load and hydrate on their own.
	 * Layouts are unaffected, but don't see the page's data.
	 */
	render?: "server";
	/**
	 * The component that is displayed for the page.
	 */
	component?: Component;
	// TODO: Better typing
	/**
	 * The head element data for the page, which may include a <title> and <meta> elements.
	 */
	head?: HeadElement[] | ((event: PageLoadEvent<Route>) => HeadElement[]);
}

type HeadElement = TitleElement | MetaElement | PropertyMetaElement;

interface TitleElement {
	title: string;
}

interface MetaElement {
	name: string;
	content: string;
}

/**
 * A meta element declared with the `property` attribute, used by Open Graph
 * and Twitter (e.g. `og:title`). Created by the `seo()` helper.
 */
interface PropertyMetaElement {
	property: string;
	content: string;
}

/**
 * The search params type of a page endpoint, from its `search` schema, e.g.
 * `let search = $page.search as PageSearch<typeof endpoint>`.
 */
type PageSearch<EndPoint> = EndPoint extends { search?: infer SearchSchema }
	? SearchOf<Exclude<SearchSchema, undefined>>
	: Record<string, any>;

export type { HeadElement, PageSearch };
