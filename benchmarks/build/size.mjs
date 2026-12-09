// Size gate for @torpor/build.
//
// Measures two things and compares them against `size-baseline.json`:
//
// - client: the JS a minimal site ships to the browser (`size-site`: a layout,
//   two linked pages and a form), built with `tb --build`. Most of it is
//   @torpor/build's client runtime (router, navigation, form submits,
//   hydration) and the @torpor/view runtime; the components are tiny.
// - package: @torpor/build as published (`pnpm pack`), i.e. what installing it
//   downloads and writes to disk. Its dependencies aren't counted.
//
// The site's server bundle is printed for context (it matters for hosts with
// a worker size limit) but isn't gated.
//
// Usage:
//   pnpm size              # from benchmarks/build (or `pnpm --filter @torpor/benchmarks-build size`)
//   pnpm size:update       # rewrite the baseline after an intentional size change
//
// Requires built packages: run `pnpm build` first (or build @torpor/build,
// @torpor/view and @torpor/adapter-node).
//
// Like the view gate, it only fails on growth beyond max(2%, an allowance), so
// minifier and packing jitter doesn't trip it.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants, gunzipSync, gzipSync } from "node:zlib";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");
const BASELINE_FILE = path.join(HERE, "size-baseline.json");
const SITE_DIR = path.join(HERE, "size-site");
const BUILD_DIR = path.join(REPO_ROOT, "packages", "build");
const TB = path.join(BUILD_DIR, "dist", "bin", "index.js");

const MAX_GROWTH = 0.02;
// Bytes, so tiny jitter doesn't fail the gate
const ALLOWANCE = { client: 128, package: 2048 };

const UPDATE = process.argv.includes("--update");

function compressed(contents) {
	return {
		raw: contents.length,
		gzip: gzipSync(contents, { level: 9 }).length,
		brotli: brotliCompressSync(contents, {
			params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
		}).length,
	};
}

function sum(sizes) {
	return sizes.reduce(
		(total, size) => ({
			raw: total.raw + size.raw,
			gzip: total.gzip + size.gzip,
			brotli: total.brotli + size.brotli,
		}),
		{ raw: 0, gzip: 0, brotli: 0 },
	);
}

function format(bytes) {
	return `${(bytes / 1000).toFixed(1)} kB`;
}

function checkDist() {
	if (!fs.existsSync(TB)) {
		console.error("@torpor/build dist not found. Build it first:\n  pnpm build");
		process.exit(1);
	}
	const newestSource = newestSourceMtime(path.join(BUILD_DIR, "src"));
	if (newestSource > fs.statSync(TB).mtimeMs) {
		console.warn(
			"Warning: packages/build/dist is older than packages/build/src — the numbers below " +
				"measure a stale build. Run `pnpm --filter @torpor/build build` first.\n",
		);
	}
}

function newestSourceMtime(dir) {
	let newest = 0;
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			newest = Math.max(newest, newestSourceMtime(full));
		} else if (entry.name.endsWith(".ts")) {
			newest = Math.max(newest, fs.statSync(full).mtimeMs);
		}
	}
	return newest;
}

/** Builds the fixture site and measures its client and server JS. */
function measureSite() {
	fs.rmSync(path.join(SITE_DIR, "dist"), { recursive: true, force: true });
	execFileSync(process.execPath, [TB, "--build"], { cwd: SITE_DIR, stdio: "pipe" });

	const assetsDir = path.join(SITE_DIR, "dist", "client", "assets");
	const chunks = fs
		.readdirSync(assetsDir)
		.filter((file) => file.endsWith(".js"))
		.map((file) => ({
			// Without the content hash, so the listing is stable
			name: file.replace(/-[\w-]{8}\.js$/, ".js"),
			...compressed(fs.readFileSync(path.join(assetsDir, file))),
		}))
		.sort((a, b) => b.brotli - a.brotli);

	const server = compressed(fs.readFileSync(path.join(SITE_DIR, "dist", "server", "serverEntry.js")));
	return { chunks, client: sum(chunks), server };
}

/** Packs @torpor/build as it would be published, and measures the tarball. */
function measurePackage() {
	const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "torpor-build-size-"));
	try {
		execFileSync("pnpm", ["pack", "--pack-destination", outDir], { cwd: BUILD_DIR, stdio: "pipe" });
		const tarball = fs.readdirSync(outDir).find((file) => file.endsWith(".tgz"));
		const packed = fs.readFileSync(path.join(outDir, tarball));
		const { files, unpacked } = readTar(gunzipSync(packed));
		return { packed: packed.length, unpacked, files };
	} finally {
		fs.rmSync(outDir, { recursive: true, force: true });
	}
}

/** Counts the files in a tar archive and adds up their sizes. */
function readTar(buffer) {
	let files = 0;
	let unpacked = 0;
	let offset = 0;
	while (offset + 512 <= buffer.length) {
		const header = buffer.subarray(offset, offset + 512);
		if (header.every((byte) => byte === 0)) break;
		const size = parseInt(header.subarray(124, 136).toString("utf8").replace(/\0.*$/, "").trim(), 8) || 0;
		const type = String.fromCharCode(header[156]);
		if (type === "0" || type === "\0") {
			files++;
			unpacked += size;
		}
		offset += 512 + Math.ceil(size / 512) * 512;
	}
	return { files, unpacked };
}

checkDist();

const site = measureSite();
const pkg = measurePackage();

console.log("\nClient JS (size-site: layout, two linked pages, a form; production build):\n");
console.log("chunk                raw        gzip       brotli");
for (const chunk of site.chunks) {
	console.log(
		`${chunk.name.padEnd(18)} ${format(chunk.raw).padStart(9)} ${format(chunk.gzip).padStart(10)} ${format(
			chunk.brotli,
		).padStart(10)}`,
	);
}
console.log(
	`${"total".padEnd(18)} ${format(site.client.raw).padStart(9)} ${format(site.client.gzip).padStart(10)} ${format(
		site.client.brotli,
	).padStart(10)}`,
);
console.log(
	`\nServer bundle (serverEntry.js, not gated): ${format(site.server.raw)} raw, ` +
		`${format(site.server.gzip)} gzip`,
);
console.log(
	`\n@torpor/build package: ${format(pkg.packed)} packed, ${format(pkg.unpacked)} unpacked, ` +
		`${pkg.files} files`,
);

const current = {
	client: site.client,
	package: { packed: pkg.packed, unpacked: pkg.unpacked, files: pkg.files },
};

if (UPDATE) {
	fs.writeFileSync(
		BASELINE_FILE,
		`${JSON.stringify({ note: "Generated by size.mjs --update", ...current }, null, "\t")}\n`,
	);
	console.log(`\nBaseline updated: ${path.relative(REPO_ROOT, BASELINE_FILE)}`);
	process.exit(0);
}

const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, "utf8"));
const gates = [
	{ name: "client", label: "Client JS brotli", now: current.client.brotli, was: baseline.client.brotli },
	{
		name: "package",
		label: "Package unpacked",
		now: current.package.unpacked,
		was: baseline.package.unpacked,
	},
];

let failed = false;
console.log("");
for (const gate of gates) {
	const delta = gate.now - gate.was;
	const percent = (delta / gate.was) * 100;
	const limit = Math.max(ALLOWANCE[gate.name], Math.round(gate.was * MAX_GROWTH));
	console.log(
		`${gate.label}: ${format(gate.now)} (baseline ${format(gate.was)}, ` +
			`${delta >= 0 ? "+" : ""}${delta} B / ${percent >= 0 ? "+" : ""}${percent.toFixed(1)}%)`,
	);
	if (delta > limit) {
		console.error(
			`  Size regression: grew by ${delta} B (limit ${limit} B = ` +
				`max(${ALLOWANCE[gate.name]} B, ${MAX_GROWTH * 100}%))`,
		);
		failed = true;
	}
}

if (failed) {
	console.error("\nIf the growth is intentional, update the baseline with `pnpm size:update`.");
	process.exit(1);
}

console.log("Within budget.");
