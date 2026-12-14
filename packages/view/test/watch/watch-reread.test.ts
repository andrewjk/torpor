import { expect, test } from "vite-plus/test";
import $run from "../../src/watch/$run";
import $unwrap from "../../src/watch/$unwrap";
import $watch from "../../src/watch/$watch";
import { isWrappedProxy } from "../../src/watch/deepWrap";

// Re-reading a property skips the deep-wrap check for a value it has already
// checked, but must still wrap a new value

test("an object put on the raw target between reads is wrapped on the next read", () => {
	const $state = $watch({ item: { count: 1 } });
	const first = $state.item;
	expect(isWrappedProxy(first)).toBe(true);
	expect($state.item).toBe(first);

	// Bypass the proxy's set trap
	$unwrap($state).item = { count: 2 };

	const second = $state.item;
	expect(second).not.toBe(first);
	expect(isWrappedProxy(second)).toBe(true);

	let seen = 0;
	$run(() => {
		seen = $state.item.count;
	});
	expect(seen).toBe(2);
	second.count = 3;
	expect(seen).toBe(3);
});

test("an object put back on the raw target after a write is wrapped again", () => {
	const raw = { count: 1 };
	const $state = $watch({ item: raw });
	const proxy = $state.item;
	expect(isWrappedProxy(proxy)).toBe(true);

	$state.item = { count: 2 };
	expect(isWrappedProxy($state.item)).toBe(true);

	// The same proxy is found for the same raw object
	$unwrap($state).item = raw;
	expect($state.item).toBe(proxy);
});

test("an opaque value is returned as it is on every read", () => {
	class Point {
		x = 1;
	}
	const point = new Point();
	const $state = $watch({ point });
	expect($state.point).toBe(point);
	expect($state.point).toBe(point);

	const next = new Point();
	$state.point = next;
	expect($state.point).toBe(next);
	expect($state.point).toBe(next);
});
