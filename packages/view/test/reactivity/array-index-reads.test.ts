import { expect, test } from "vite-plus/test";
import { $run } from "../../src/index";
import $watch from "../../src/watch/$watch";
test("shift and unshift notify effects that read an index", () => {
	const s = $watch({ items: ["a", "b", "c"] });
	let first = "",
		len = 0;
	$run(() => {
		first = s.items[0];
	});
	$run(() => {
		len = s.items.length;
	});
	s.items.shift();
	expect(len).toBe(2);
	expect(first).toBe("b");
	s.items.unshift("z");
	expect(first).toBe("z");
});
test("splice, sort, reverse, push and pop notify effects that read an index", () => {
	const s = $watch({ items: [3, 1, 2] });
	let first = 0,
		last: any = 0;
	$run(() => {
		first = s.items[0];
	});
	$run(() => {
		last = s.items[2];
	});
	s.items.sort((a, b) => a - b);
	expect([first, last]).toEqual([1, 3]);
	s.items.reverse();
	expect([first, last]).toEqual([3, 1]);
	s.items.splice(0, 1);
	expect([first, last]).toEqual([2, undefined]);
	s.items.push(9);
	expect(last).toBe(9);
	s.items.pop();
	expect(last).toBe(undefined);
	s.items.splice(1, 0, 7, 8);
	expect([first, last]).toEqual([2, 8]);
});
