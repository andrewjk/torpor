// eslint-disable no-unused-expressions
import { expect, test, vi } from "vite-plus/test";
import $batch from "../../src/watch/$batch";
import $cache from "../../src/watch/$cache";
import $run from "../../src/watch/$run";
import $watch from "../../src/watch/$watch";

// A computed's readers are only told about a change to one of its sources
// once the computed has been checked and found to have changed

test("readers of an unchanged computed don't re-run", () => {
	const $state = $watch({
		count: 0,
		get positive() {
			return $cache(() => $state.count >= 0);
		},
	});

	let runs = 0;
	for (let i = 0; i < 100; i++) {
		$run(() => {
			$state.positive;
			runs++;
		});
	}
	expect(runs).toBe(100);

	$state.count = 1;
	expect(runs).toBe(100);

	$state.count = -1;
	expect(runs).toBe(200);
	expect($state.positive).toBe(false);
});

test("an unchanged computed in a chain stops the change", () => {
	const parity = vi.fn();
	const label = vi.fn();
	const $state = $watch({
		count: 1,
		get odd() {
			return $cache(() => {
				parity();
				return $state.count % 2 === 1;
			});
		},
		get label() {
			return $cache(() => {
				label();
				return $state.odd ? "odd" : "even";
			});
		},
	});

	let text = "";
	$run(() => {
		text = $state.label;
	});
	expect(text).toBe("odd");
	expect(parity).toHaveBeenCalledTimes(1);
	expect(label).toHaveBeenCalledTimes(1);

	$state.count = 3;
	expect(text).toBe("odd");
	expect(parity).toHaveBeenCalledTimes(2);
	expect(label).toHaveBeenCalledTimes(1);

	$state.count = 4;
	expect(text).toBe("even");
	expect(parity).toHaveBeenCalledTimes(3);
	expect(label).toHaveBeenCalledTimes(2);
});

test("a diamond re-runs its reader once, with consistent values", () => {
	const $state = $watch({
		count: 1,
		get double() {
			return $cache(() => $state.count * 2);
		},
		get triple() {
			return $cache(() => $state.count * 3);
		},
	});

	const seen: number[][] = [];
	$run(() => {
		seen.push([$state.double, $state.triple]);
	});

	$state.count = 2;
	expect(seen).toEqual([
		[2, 3],
		[4, 6],
	]);
});

test("an effect re-runs before an effect it created, when it reads a changed computed", () => {
	const $state = $watch({
		count: 0,
		get double() {
			return $cache(() => $state.count * 2);
		},
	});

	const log: string[] = [];
	$run(() => {
		log.push("parent");
		// The child is created (and reads the source) before the parent first
		// reads the computed
		$run(() => {
			log.push(`child ${$state.count}`);
		});
		log.push(`parent ${$state.double}`);
	});
	expect(log).toEqual(["parent", "child 0", "parent 0"]);

	log.length = 0;
	$state.count = 1;
	expect(log[0]).toBe("parent");
});

test("a reader that stops reading a computed doesn't make it recompute", () => {
	const spy = vi.fn();
	const $state = $watch({
		show: true,
		name: "a" as string | null,
		get upper() {
			return $cache(() => {
				spy();
				return $state.name!.toUpperCase();
			});
		},
	});

	let text = "";
	$run(() => {
		text = $state.show ? $state.upper : "";
	});
	expect(text).toBe("A");
	expect(spy).toHaveBeenCalledTimes(1);

	// The computed would throw, but it's no longer read
	$batch(() => {
		$state.name = null;
		$state.show = false;
	});
	expect(text).toBe("");
	expect(spy).toHaveBeenCalledTimes(1);
});

test("a computed that throws re-throws in its reader", () => {
	const $state = $watch({
		name: "a" as string | null,
		get upper() {
			return $cache(() => $state.name!.toUpperCase());
		},
	});

	let text = "";
	$run(() => {
		text = $state.upper;
	});
	expect(text).toBe("A");

	// The error isn't swallowed when the computed is checked before its
	// reader runs
	expect(() => {
		$state.name = null;
	}).toThrow(TypeError);
});

test("a computed read only by computeds outside of effects is recomputed", () => {
	const $state = $watch({
		count: 0,
		get double() {
			return $cache(() => $state.count * 2);
		},
		get label() {
			return $cache(() => `${$state.double}!`);
		},
	});

	expect($state.label).toBe("0!");
	$state.count = 1;
	expect($state.label).toBe("2!");
});

test("a computed read in a batch after a write is up to date, and its readers re-run once", () => {
	const $state = $watch({
		count: 0,
		get double() {
			return $cache(() => $state.count * 2);
		},
	});

	const seen: number[] = [];
	$run(() => {
		seen.push($state.double);
	});

	$batch(() => {
		$state.count = 1;
		expect($state.double).toBe(2);
		expect(seen).toEqual([0]);
	});
	expect(seen).toEqual([0, 2]);
});

test("an effect that changes a computed's source re-runs its readers", () => {
	const $state = $watch({
		count: 0,
		mirror: 0,
		get double() {
			return $cache(() => $state.mirror * 2);
		},
	});

	const seen: number[] = [];
	$run(() => {
		seen.push($state.double);
	});
	$run(() => {
		$state.mirror = $state.count;
	});

	$state.count = 2;
	expect(seen).toEqual([0, 4]);
});
