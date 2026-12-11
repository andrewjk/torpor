import { afterEach, expect, test, vi } from "vite-plus/test";
import type { WorkerRequest, WorkerResponse } from "../../src/worker/messages";
import t_worker_client from "../../src/worker/workerClient";
import t_worker_host, { type WorkerScope } from "../../src/worker/workerHost";
import $async from "../../src/watch/$async";
import $run from "../../src/watch/$run";
import $watch from "../../src/watch/$watch";

const module = {
	async sum(rows: number[]) {
		return rows.reduce((a, b) => a + b, 0);
	},
	async echo(value: unknown) {
		return value;
	},
	async wait(ms: number, options?: { signal?: AbortSignal }) {
		await new Promise((resolve) => setTimeout(resolve, ms));
		return options?.signal?.aborted ? "aborted" : "done";
	},
	async fail() {
		throw new TypeError("boom");
	},
	async badResult() {
		return { fn: () => 1 };
	},
};

/**
 * A worker that runs the host in this thread, copying messages with structured
 * clone as a real worker would.
 */
class FakeWorker {
	onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null = null;
	onerror: ((event: ErrorEvent) => void) | null = null;
	scope: WorkerScope;
	received: WorkerRequest[] = [];
	terminated = false;

	constructor(exports: Record<string, unknown>) {
		this.scope = {
			onmessage: null,
			postMessage: (message) => {
				const data = structuredClone(message);
				queueMicrotask(() => this.onmessage?.({ data } as MessageEvent<WorkerResponse>));
			},
		};
		t_worker_host(exports, this.scope);
	}

	postMessage(message: WorkerRequest) {
		const data = structuredClone(message);
		this.received.push(data);
		queueMicrotask(() => this.scope.onmessage?.({ data } as MessageEvent<WorkerRequest>));
	}

	terminate() {
		this.terminated = true;
	}
}

afterEach(() => {
	vi.unstubAllGlobals();
});

function workerClient() {
	vi.stubGlobal("Worker", FakeWorker);
	const workers: FakeWorker[] = [];
	const call = t_worker_client(
		() => {
			const worker = new FakeWorker(module);
			workers.push(worker);
			return worker as unknown as Worker;
		},
		async () => module,
	);
	return { call, workers };
}

test("a call runs in the worker and returns its result", async () => {
	const { call, workers } = workerClient();
	expect(workers.length).toBe(0);
	expect(await call("sum", [[1, 2, 3]])).toBe(6);
	expect(await call("sum", [[4, 5]])).toBe(9);
	// Started on the first call, and kept for the rest
	expect(workers.length).toBe(1);
});

test("arguments and results are copied", async () => {
	const { call } = workerClient();
	const value = { nested: { list: [1, 2] } };
	const result = (await call("echo", [value])) as typeof value;
	expect(result).toEqual(value);
	expect(result).not.toBe(value);
});

test("an error thrown in the worker rejects the call", async () => {
	const { call } = workerClient();
	// (Its class is the page's own in a browser; jsdom and Node have separate ones)
	await expect(call("fail", [])).rejects.toMatchObject({ name: "TypeError", message: "boom" });
});

test("a result that can't be copied rejects the call", async () => {
	const { call } = workerClient();
	await expect(call("badResult", [])).rejects.toThrow();
});

test("an argument that can't be copied rejects the call", async () => {
	const { call } = workerClient();
	await expect(call("echo", [() => 1])).rejects.toThrow();
});

test("an unknown export rejects the call", async () => {
	const { call } = workerClient();
	await expect(call("missing", [])).rejects.toThrow('no function named "missing"');
});

test("aborting a call rejects it straight away, and aborts it in the worker", async () => {
	const { call, workers } = workerClient();
	const controller = new AbortController();
	const result = call("wait", [50, { signal: controller.signal }]);
	await Promise.resolve();
	controller.abort(new Error("stopped"));
	await expect(result).rejects.toThrow("stopped");
	// The signal was replaced with a placeholder, and the abort was sent on
	const [request, abort] = workers[0].received;
	expect(request).toMatchObject({ name: "wait", args: [50, {}], signal: [1, true] });
	expect(abort).toMatchObject({ abort: (request as { id: number }).id });
});

test("the worker's signal is aborted with the page's", async () => {
	vi.stubGlobal("Worker", FakeWorker);
	let seen: AbortSignal | undefined;
	const exports = {
		async watch(signal: AbortSignal) {
			seen = signal;
			await new Promise((resolve) => setTimeout(resolve, 20));
			return signal.aborted;
		},
	};
	const call = t_worker_client(
		() => new FakeWorker(exports) as unknown as Worker,
		async () => exports,
	);
	const controller = new AbortController();
	const result = call("watch", [controller.signal]);
	await new Promise((resolve) => setTimeout(resolve, 5));
	controller.abort();
	await expect(result).rejects.toThrow();
	expect(seen).toBeInstanceOf(AbortSignal);
	expect(seen).not.toBe(controller.signal);
	expect(seen!.aborted).toBe(true);
});

test("an already-aborted signal rejects without calling the worker", async () => {
	const { call, workers } = workerClient();
	const controller = new AbortController();
	controller.abort(new Error("too late"));
	await expect(call("sum", [[1], controller.signal])).rejects.toThrow("too late");
	expect(workers.length).toBe(0);
});

test("a worker that fails rejects its calls, and the next call starts a new one", async () => {
	const { call, workers } = workerClient();
	const pending = call("wait", [20]);
	await Promise.resolve();
	workers[0].onerror!({ message: "load failed", preventDefault() {} } as ErrorEvent);
	await expect(pending).rejects.toThrow("load failed");
	expect(workers[0].terminated).toBe(true);
	expect(await call("sum", [[1, 1]])).toBe(2);
	expect(workers.length).toBe(2);
});

test("without workers, calls run in this thread, copied the same way", async () => {
	vi.stubGlobal("Worker", undefined);
	let loads = 0;
	const call = t_worker_client(
		() => {
			throw new Error("no worker should be started");
		},
		async () => {
			loads++;
			return module;
		},
	);
	const value = { list: [1, 2] };
	const result = await call("echo", [value]);
	expect(result).toEqual(value);
	expect(result).not.toBe(value);
	expect(await call("sum", [[2, 3]])).toBe(5);
	expect(loads).toBe(2);

	const controller = new AbortController();
	const waiting = call("wait", [50, { signal: controller.signal }]);
	controller.abort(new Error("stopped"));
	await expect(waiting).rejects.toThrow("stopped");
});

/**
 * Rebuilds a copied value with this realm's classes: in jsdom, structured clone
 * makes them in Node's, which `toEqual` tells apart for sets and maps.
 */
function local(value: unknown): unknown {
	if (value === null || typeof value !== "object") return value;
	if (Array.isArray(value)) return value.map(local);
	if (Object.prototype.toString.call(value) === "[object Set]") {
		return new Set([...(value as Set<unknown>)].map(local));
	}
	if (Object.prototype.toString.call(value) === "[object Map]") {
		return new Map([...(value as Map<unknown, unknown>)].map(([k, v]) => [local(k), local(v)]));
	}
	return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, local(v)]));
}

test("watched state is sent as its data", async () => {
	const { call } = workerClient();
	const $state = $watch({
		rows: [
			{ id: 1, tags: new Set(["a"]) },
			{ id: 2, tags: new Set<string>() },
		],
		lookup: new Map([["x", { n: 1 }]]),
		get count() {
			return this.rows.length;
		},
	});
	// Reading nested values wraps them in proxies too
	expect($state.rows[0].tags.has("a")).toBe(true);

	expect(local(await call("echo", [$state.rows]))).toEqual([
		{ id: 1, tags: new Set(["a"]) },
		{ id: 2, tags: new Set() },
	]);
	// Getters are computed state, and aren't sent
	expect(local(await call("echo", [$state]))).toEqual({
		rows: [
			{ id: 1, tags: new Set(["a"]) },
			{ id: 2, tags: new Set() },
		],
		lookup: new Map([["x", { n: 1 }]]),
	});
	// Watched values inside plain ones
	expect(local(await call("echo", [{ first: $state.rows[0], count: $state.count }]))).toEqual({
		first: { id: 1, tags: new Set(["a"]) },
		count: 2,
	});
});

test("a call in an $async getter re-runs when the watched data it sends changes", async () => {
	vi.stubGlobal("Worker", undefined);
	const call = t_worker_client(
		() => {
			throw new Error("no worker");
		},
		async () => module,
	);
	const $state = $watch({
		rows: [1, 2, 3],
		get total() {
			return $async(() => call("sum", [this.rows]) as Promise<number>);
		},
	});
	const totals: (number | undefined)[] = [];
	$run(() => {
		totals.push($state.total);
	});
	await new Promise((resolve) => setTimeout(resolve, 10));
	$state.rows.push(4);
	await new Promise((resolve) => setTimeout(resolve, 10));
	$state.rows[0] = 10;
	await new Promise((resolve) => setTimeout(resolve, 10));
	// (Readers keep the last total while the next one loads)
	expect([...new Set(totals.filter((total) => total !== undefined))]).toEqual([6, 10, 19]);
});
