import type { MailAddress, MailDriver } from "@torpor/build/services";
import binding from "./binding";
import type { EmailAddress, SendEmail } from "./types";

export interface CloudflareEmailOptions {
	/** The `send_email` binding's name in wrangler.toml. Defaults to `EMAIL` */
	binding?: string;
	/** The sender for messages that don't set one, on a domain set up with Email Service */
	from?: MailAddress;
}

/** Mail sent with Cloudflare's Email Service, through its binding. */
export default function cloudflareEmail(options: CloudflareEmailOptions = {}): MailDriver {
	const name = options.binding ?? "EMAIL";
	return {
		async send(message) {
			const from = message.from ?? options.from;
			if (!from) {
				throw new Error(
					"The message has no sender: set `from` on it, or on cloudflareEmail({ from }).",
				);
			}
			const sender = binding<SendEmail>(
				name,
				"Cloudflare email",
				`[[send_email]] name = "${name}"`,
			);
			const result = await sender.send({
				from: address(from),
				to: addresses(message.to),
				cc: addresses(message.cc),
				bcc: addresses(message.bcc),
				replyTo: message.replyTo ? address(message.replyTo) : undefined,
				subject: message.subject,
				text: message.text,
				html: message.html,
				headers: message.headers,
			});
			return { id: result.messageId };
		},
	};
}

/** `Ann <ann@example.com>` as `{ name, email }`; a bare address as it is. */
function address(value: MailAddress): EmailAddress {
	const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(value);
	if (!match) return value.trim();
	return match[1] ? { name: match[1].replace(/^"|"$/g, ""), email: match[2] } : match[2];
}

function addresses(value: MailAddress | MailAddress[] | undefined): EmailAddress[] | undefined {
	return value === undefined ? undefined : [value].flat().map(address);
}
