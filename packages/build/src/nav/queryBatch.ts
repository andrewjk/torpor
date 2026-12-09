import { QUERY_BATCH_HEADER, QUERY_BATCH_PATH } from "../dataRequest.ts";
import { addBaseToPath, getBasePath } from "../site/basePath";
import client from "../state/client";
import { request } from "./api";
import { callFetch } from "./clientMiddleware";

/** A batched query waiting to be sent. */
type BatchedQuery = {
	key: string;
	resolve: (value: unknown) => void;
	reject: (error: unknown) => void;
};

/** A batched query's result, as the server sends it (see `QUERY_BATCH_HEADER`). */
type BatchResult = { status: number; data?: unknown; raw?: boolean };

/** The queries waiting for the end of the current task, shared by every bundle. */
const QUERY_BATCH_SYMBOL: unique symbol = Symbol.for("torp.QueryBatch");

const state: { waiting?: BatchedQuery[] } =
	// @ts-ignore
	(globalThis[QUERY_BATCH_SYMBOL] ??= {});

/**
 * Runs a query in a batch: the batched queries made before the current task
 * ends are sent to the server in one request, which runs them together. A
 * query that's alone, or that the batch couldn't answer (its body isn't JSON,
 * or the batch request failed), is sent on its own instead.
 *
 * @param key The query's url, without the site's base path
 */
export function batchedQuery(key: string): Promise<unknown> {
	if (client.staticData) return requestOne(key);
	return new Promise((resolve, reject) => {
		if (!state.waiting) {
			state.waiting = [];
			setTimeout(sendBatch, 0);
		}
		state.waiting.push({ key, resolve, reject });
	});
}

async function sendBatch(): Promise<void> {
	const queries = state.waiting ?? [];
	state.waiting = undefined;
	const keys = [...new Set(queries.map((query) => query.key))];
	if (keys.length === 1) {
		for (const query of queries) settle(query, requestOne(query.key));
		return;
	}

	let results: Record<string, BatchResult> | undefined;
	try {
		const response = await callFetch("batch", addBaseToPath(QUERY_BATCH_PATH, getBasePath()), {
			method: "POST",
			credentials: "same-origin",
			headers: { "Content-Type": "application/json", [QUERY_BATCH_HEADER]: "1" },
			body: JSON.stringify(keys),
		});
		if (response.ok) results = ((await response.json()) as { results?: typeof results }).results;
	} catch {
		// Each query is sent on its own instead
	}

	for (const query of queries) {
		const result = results?.[query.key];
		if (!result || result.raw) {
			settle(query, requestOne(query.key));
		} else if (result.status >= 200 && result.status <= 299) {
			query.resolve(result.data);
		} else {
			// As `request` does for a failed query on its own
			query.reject(new Error(`API GET ${batchUrl(query.key)} failed: ${result.status}`));
		}
	}
}

function settle(query: BatchedQuery, result: Promise<unknown>): void {
	result.then(query.resolve, query.reject);
}

function requestOne(key: string): Promise<unknown> {
	return request("get", batchUrl(key), undefined);
}

function batchUrl(key: string): string {
	return addBaseToPath(key, getBasePath());
}
