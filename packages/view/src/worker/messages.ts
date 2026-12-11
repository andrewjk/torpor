import type { SignalPlace } from "./signals";

/** A message from the page to a worker module's worker. */
export type WorkerRequest =
	| { id: number; name: string; args: unknown[]; signal?: SignalPlace }
	| { abort: number; reason: unknown };

/** A worker's reply to a call. */
export type WorkerResponse =
	| { id: number; ok: true; value: unknown }
	| { id: number; ok: false; error: unknown };
