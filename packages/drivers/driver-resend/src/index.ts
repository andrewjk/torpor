import env from "@torpor/build/env";
import type { MailAddress, MailDriver } from "@torpor/build/services";

export interface ResendOptions {
	/** Defaults to `RESEND_API_KEY` from the environment, read when mail is first sent */
	apiKey?: string;
	/** The sender for messages that don't set one, on a domain verified with Resend */
	from?: MailAddress;
}

/** Mail sent with [Resend](https://resend.com)'s api. */
export default function resend(options: ResendOptions = {}): MailDriver {
	return {
		async send(message) {
			const apiKey = options.apiKey ?? readEnv().RESEND_API_KEY;
			if (!apiKey) {
				throw new Error(
					"The resend driver needs an api key: pass `apiKey`, or set RESEND_API_KEY in the environment.",
				);
			}
			const from = message.from ?? options.from;
			if (!from) {
				throw new Error("The message has no sender: set `from` on it, or on resend({ from }).");
			}
			const response = await fetch("https://api.resend.com/emails", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${apiKey}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					from,
					to: [message.to].flat(),
					cc: message.cc,
					bcc: message.bcc,
					reply_to: message.replyTo,
					subject: message.subject,
					text: message.text,
					html: message.html,
					headers: message.headers,
				}),
			});
			const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
			if (!response.ok) {
				throw new Error(
					`Resend failed to send the message: ${response.status} ${body.message ?? ""}`,
				);
			}
			return { id: body.id };
		},
	};
}

function readEnv(): Record<string, string | undefined> {
	try {
		return env() as unknown as Record<string, string | undefined>;
	} catch {
		return typeof process !== "undefined" ? process.env : {};
	}
}

export { resend };
