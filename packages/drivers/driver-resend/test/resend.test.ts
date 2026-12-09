import { afterEach, expect, test, vi } from "vite-plus/test";
import resend from "../src";

afterEach(() => {
	vi.unstubAllGlobals();
});

test("sends the message to Resend's api", async () => {
	const calls: { url: string; init: RequestInit }[] = [];
	vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
		calls.push({ url, init });
		return Response.json({ id: "re_1" });
	});
	const result = await resend({ apiKey: "key", from: "Site <site@example.com>" }).send({
		to: "ann@example.com",
		replyTo: "help@example.com",
		subject: "Hi",
		html: "<p>Hi</p>",
	});
	expect(result).toEqual({ id: "re_1" });
	expect(calls[0].url).toBe("https://api.resend.com/emails");
	expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer key");
	expect(JSON.parse(calls[0].init.body as string)).toEqual({
		from: "Site <site@example.com>",
		to: ["ann@example.com"],
		reply_to: "help@example.com",
		subject: "Hi",
		html: "<p>Hi</p>",
	});
});

test("failures include Resend's message", async () => {
	vi.stubGlobal("fetch", async () => Response.json({ message: "Invalid from" }, { status: 422 }));
	await expect(
		resend({ apiKey: "key", from: "x@y.z" }).send({ to: "a@b.c", subject: "s", text: "t" }),
	).rejects.toThrow("422 Invalid from");
});

test("needs an api key and a sender", async () => {
	vi.stubEnv("RESEND_API_KEY", "");
	await expect(resend().send({ to: "a@b.c", subject: "s", text: "t" })).rejects.toThrow(
		"RESEND_API_KEY",
	);
	vi.unstubAllEnvs();
	await expect(
		resend({ apiKey: "k" }).send({ to: "a@b.c", subject: "s", text: "t" }),
	).rejects.toThrow("no sender");
});
