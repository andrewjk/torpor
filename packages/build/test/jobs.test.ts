import { afterEach, expect, test, vi } from "vite-plus/test";
import { cronMatches, parseCron } from "../src/services/cron";
import {
	scheduleCrons,
	deliver,
	fakeQueue,
	kv,
	memoryQueue,
	queue,
	runSchedule,
	setDefaultDrivers,
	setDrivers,
	setJobs,
	startSchedules,
} from "../src/services";
import Site from "../src/site/Site";
import { runSchedule as runSiteSchedule, runTest } from "../src/test";
import { ok } from "../src/response";

afterEach(() => {
	setDrivers({});
	setDefaultDrivers({});
	setJobs({ schedules: [], queues: [] });
	vi.useRealTimers();
});

const at = (iso: string) => new Date(iso);

test("cron schedules match minutes in UTC", () => {
	const nightly = parseCron("30 3 * * *");
	expect(cronMatches(nightly, at("2026-01-05T03:30:00Z"))).toBe(true);
	expect(cronMatches(nightly, at("2026-01-05T03:31:00Z"))).toBe(false);

	const every15 = parseCron("*/15 * * * *");
	expect([0, 15, 30, 45].every((m) => every15.minutes.has(m))).toBe(true);
	expect(every15.minutes.size).toBe(4);

	// 2026-01-05 is a Monday
	const weekdays = parseCron("0 9 * JAN-MAR MON-FRI");
	expect(cronMatches(weekdays, at("2026-01-05T09:00:00Z"))).toBe(true);
	expect(cronMatches(weekdays, at("2026-01-04T09:00:00Z"))).toBe(false);
	expect(cronMatches(weekdays, at("2026-04-06T09:00:00Z"))).toBe(false);

	// A restricted day of month and day of week: either will do
	const either = parseCron("0 0 1 * SUN");
	expect(cronMatches(either, at("2026-01-01T00:00:00Z"))).toBe(true);
	expect(cronMatches(either, at("2026-01-04T00:00:00Z"))).toBe(true);
	expect(cronMatches(either, at("2026-01-05T00:00:00Z"))).toBe(false);

	expect(parseCron("0,30 8-17/2 * * *").hours).toEqual(new Set([8, 10, 12, 14, 16]));
});

test("bad cron schedules fail when they're added", () => {
	const site = new Site();
	expect(() => site.addSchedule("* * * *", () => {})).toThrow("five fields");
	expect(() => site.addSchedule("61 * * * *", () => {})).toThrow('"61"');
	expect(() => site.addSchedule("0 0 * * 1-5", () => {})).toThrow("use names");
	expect(() => site.addSchedule("0 0 * * *", () => {})).not.toThrow();
});

test("queue names are checked, and have one consumer", () => {
	const site = new Site();
	expect(() => site.addQueue("bad name", () => {})).toThrow("isn't a valid queue name");
	site.addQueue("emails", () => {});
	expect(() => site.addQueue("emails", () => {})).toThrow("already has a consumer");
});

test("runSchedule runs every job with the schedule, even when one fails", async () => {
	const ran: string[] = [];
	setJobs({
		schedules: [
			{ cron: "0 * * * *", handler: async () => ({ default: () => void ran.push("a") }) },
			{
				cron: "0 * * * *",
				handler: async () => ({
					default: () => {
						throw new Error("b failed");
					},
				}),
			},
			{ cron: "0 * * * *", handler: async () => ({ default: () => void ran.push("c") }) },
			{ cron: "5 * * * *", handler: async () => ({ default: () => void ran.push("d") }) },
		],
		queues: [],
	});
	expect(scheduleCrons()).toEqual(["0 * * * *", "5 * * * *"]);
	await expect(runSchedule("0 * * * *")).rejects.toThrow("b failed");
	expect(ran).toEqual(["a", "c"]);
	await expect(runSchedule("1 * * * *")).rejects.toThrow("no schedule");
});

test("startSchedules runs jobs when they're due", async () => {
	vi.useFakeTimers({ now: at("2026-01-05T03:29:30Z") });
	const runs: string[] = [];
	setJobs({
		schedules: [
			{
				cron: "30 3 * * *",
				handler: async () => ({ default: (e) => void runs.push(e.scheduledTime.toISOString()) }),
			},
		],
		queues: [],
	});
	const stop = startSchedules();
	await vi.advanceTimersByTimeAsync(31_000);
	expect(runs).toEqual(["2026-01-05T03:30:00.000Z"]);
	await vi.advanceTimersByTimeAsync(60_000);
	expect(runs).toHaveLength(1);
	stop();
});

test("deliver needs a consumer", async () => {
	await expect(
		deliver("nope", { id: "1", body: 1, attempts: 1, timestamp: new Date() }),
	).rejects.toThrow('site.addQueue("nope"');
});

test("the memory queue delivers later, retrying a consumer that throws", async () => {
	vi.useFakeTimers();
	vi.spyOn(console, "error").mockImplementation(() => {});
	const got: { body: unknown; attempts: number }[] = [];
	setJobs({
		schedules: [],
		queues: [
			{
				name: "work",
				handler: async () => ({
					default: (m) => {
						got.push({ body: m.body, attempts: m.attempts });
						if (m.attempts < 3) throw new Error("not yet");
					},
				}),
			},
		],
	});
	setDrivers({ queue: memoryQueue({ retryDelay: 1 }) });

	const body = { n: 1 };
	await queue.send("work", body, { delay: 10 });
	body.n = 2;
	expect(got).toEqual([]);
	await vi.advanceTimersByTimeAsync(10_000);
	expect(got).toEqual([{ body: { n: 1 }, attempts: 1 }]);
	await vi.advanceTimersByTimeAsync(1_000);
	expect(got).toHaveLength(2);
	await vi.advanceTimersByTimeAsync(2_000);
	expect(got.map((g) => g.attempts)).toEqual([1, 2, 3]);
	await vi.advanceTimersByTimeAsync(60_000);
	expect(got).toHaveLength(3);
});

test("the memory queue drops a message after its retries", async () => {
	vi.useFakeTimers();
	const errors = vi.spyOn(console, "error").mockImplementation(() => {});
	let attempts = 0;
	setJobs({
		schedules: [],
		queues: [
			{
				name: "work",
				handler: async () => ({
					default: () => {
						attempts++;
						throw new Error("never");
					},
				}),
			},
		],
	});
	setDrivers({ queue: memoryQueue({ maxRetries: 2, retryDelay: 1 }) });
	await queue.send("work", 1);
	await vi.advanceTimersByTimeAsync(60_000);
	expect(attempts).toBe(3);
	expect(String(errors.mock.lastCall?.[0])).toContain("failed 3 times, and was dropped");
});

test("runTest's queue keeps messages until they're drained", async () => {
	const site = new Site();
	const sent = fakeQueue();
	site.queue = sent;
	site.addQueue("signups", async (message: { body: { email: string } }) => {
		await kv.set("welcomed", message.body.email);
	});
	site.addRoute("/signup", {
		server: {
			post: async () => {
				await queue.send("signups", { email: "ann@example.com" });
				return ok({ queued: true });
			},
		},
	});

	const { ServerEvent } = await import("../src/server");
	await runTest(
		site,
		"/signup",
		new ServerEvent(new Request("http://localhost/signup", { method: "POST" })),
	);
	expect(sent.sent).toEqual([
		{ queue: "signups", body: { email: "ann@example.com" }, delay: undefined },
	]);
	expect(await kv.get("welcomed")).toBeUndefined();

	await sent.drain();
	expect(sent.sent).toEqual([]);
	expect(await kv.get("welcomed")).toBe("ann@example.com");
});

test("runSchedule from the test helpers runs a site's jobs", async () => {
	const site = new Site();
	site.addSchedule("0 3 * * *", async (event) => {
		await kv.set("cleaned", event.scheduledTime.toISOString());
	});
	await runSiteSchedule(site, "0 3 * * *", at("2026-01-05T03:00:00Z"));
	expect(await kv.get("cleaned")).toBe("2026-01-05T03:00:00.000Z");
});
