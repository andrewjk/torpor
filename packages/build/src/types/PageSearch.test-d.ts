import type { PageSearch } from "./PageEndPoint";
import type PageEndPoint from "./PageEndPoint";
import type { StandardSchemaV1 } from "./StandardSchema";

type Equals<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Expect<T extends true> = T;

declare const search: StandardSchemaV1<Record<string, unknown>, { page: number; q?: string }>;

// The load event's search is the schema's output
export const typedPage: PageEndPoint<"/posts", Record<string, any>, typeof search> = {
	search,
	load: (ev) => {
		const page: number = ev.search.page;
		// @ts-expect-error -- not in the schema
		void ev.search.missing;
		void page;
	},
};

// PageSearch reads it back off an endpoint, for `$page.search`
export type S01 = Expect<Equals<PageSearch<typeof typedPage>, { page: number; q?: string }>>;

// Without a schema, search is a loose record
export const loosePage: PageEndPoint<"/posts"> = {
	load: (ev) => {
		void ev.search.anything;
	},
};
export type S02 = Expect<Equals<PageSearch<typeof loosePage>, Record<string, any>>>;
export type S03 = Expect<Equals<PageSearch<{ component: () => void }>, Record<string, any>>>;
