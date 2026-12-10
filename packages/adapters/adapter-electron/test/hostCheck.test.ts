import { expect, test } from "vite-plus/test";
import { allowedHosts, isAllowedHost } from "../src/hostCheck";

const request = (host: string) => new Request(`http://${host}/page`);

test("a loopback server only answers for this machine's names, on its port", () => {
	const allowed = allowedHosts("127.0.0.1", 5123);
	expect(isAllowedHost(request("127.0.0.1:5123"), allowed)).toBe(true);
	expect(isAllowedHost(request("localhost:5123"), allowed)).toBe(true);
	expect(isAllowedHost(request("[::1]:5123"), allowed)).toBe(true);
	// A domain pointed at 127.0.0.1, or another program's port
	expect(isAllowedHost(request("rebound.example:5123"), allowed)).toBe(false);
	expect(isAllowedHost(request("127.0.0.1:5124"), allowed)).toBe(false);
	expect(isAllowedHost(request("127.0.0.1"), allowed)).toBe(false);
	expect(allowedHosts("localhost", 80)?.has("localhost")).toBe(true);
	expect(allowedHosts("::1", 5123)?.has("[::1]:5123")).toBe(true);
});

test("a server bound to another host answers for any", () => {
	expect(allowedHosts("0.0.0.0", 5123)).toBeUndefined();
	expect(isAllowedHost(request("192.168.1.20:5123"), allowedHosts("192.168.1.20", 5123))).toBe(
		true,
	);
});
