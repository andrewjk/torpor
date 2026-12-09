import type { SqlQuery } from "./types";

/**
 * Builds a query from a `sql` template: the values between the literal parts
 * are bound as parameters, so they can't change the query's meaning.
 *
 * ```ts
 * sql`select * from posts where id = ${id}`
 * ```
 */
export function sql(
	strings: TemplateStringsArray | readonly string[],
	...values: unknown[]
): SqlQuery {
	return { strings: [...strings], values };
}

/**
 * Joins a query's parts into text with numbered (`$1`, for Postgres) or
 * positional (`?`, for SQLite and D1) placeholders, and its parameters.
 */
export function compileSql(
	query: SqlQuery,
	placeholder: "?" | "$n",
): { text: string; params: unknown[] } {
	let text = query.strings[0] ?? "";
	for (let i = 1; i < query.strings.length; i++) {
		text += (placeholder === "?" ? "?" : `$${i}`) + query.strings[i];
	}
	return { text, params: [...query.values] };
}
