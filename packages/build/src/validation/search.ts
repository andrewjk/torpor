import type { StandardSchemaV1 } from "../types/StandardSchema";
import searchParamsToRecord from "../utils/searchParamsToRecord";
import ValidationError from "./ValidationError";
import validate from "./validate";

/** The outcome of validating a url's search params against a page's schema. */
export type SearchResult =
	| { ok: true; search: Record<string, any> }
	| { ok: false; search: Record<string, any>; message: string };

/**
 * Validates a url's search params against a page endpoint's `search` schema.
 * Without a schema, the raw values are returned (one string per param, or an
 * array when a param is repeated). When validation fails, the raw values are
 * returned too, with a message describing the issues.
 */
export default async function validateSearch(
	schema: StandardSchemaV1 | undefined,
	searchParams: URLSearchParams,
): Promise<SearchResult> {
	const raw = searchParamsToRecord(searchParams);
	if (!schema) return { ok: true, search: raw };
	try {
		return { ok: true, search: (await validate(schema, raw)) as Record<string, any> };
	} catch (error) {
		if (!(error instanceof ValidationError)) throw error;
		return { ok: false, search: raw, message: searchMessage(error) };
	}
}

/** Describes the issues with a url's search params, e.g. `Invalid search params: page`. */
function searchMessage(error: ValidationError): string {
	const keys = error.issues
		.map((issue) =>
			(issue.path ?? [])
				.map((segment) =>
					typeof segment === "object" && segment !== null && "key" in segment
						? String(segment.key)
						: String(segment),
				)
				.join("."),
		)
		.filter(Boolean);
	const unique = [...new Set(keys)];
	return unique.length > 0
		? `Invalid search params: ${unique.join(", ")}`
		: "Invalid search params";
}
