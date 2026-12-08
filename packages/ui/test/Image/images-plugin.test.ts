// @vitest-environment node
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { chooseWidths, default as images, imageModule } from "../../src/vite/images";

let dir = "";
let photo = "";
let cacheDir = "";

beforeAll(async () => {
	dir = await fs.mkdtemp(path.join(tmpdir(), "torpor-images-"));
	cacheDir = path.join(dir, "cache");
	photo = path.join(dir, "photo.jpg");
	await sharp({ create: { width: 1000, height: 500, channels: 3, background: "#3366cc" } })
		.jpeg()
		.toFile(photo);
	await fs.writeFile(
		path.join(dir, "logo.svg"),
		'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"></svg>',
	);
});

afterAll(async () => {
	if (dir) await fs.rm(dir, { recursive: true, force: true });
});

describe("chooseWidths", () => {
	it("keeps the widths that fit, and adds the image's own width", () => {
		expect(chooseWidths(1000, [640, 960, 1280])).toEqual([640, 960, 1000]);
		expect(chooseWidths(4000, [640, 1280])).toEqual([640, 1280]);
		expect(chooseWidths(300, [640, 1280])).toEqual([300]);
	});
});

describe("imageModule", () => {
	it("makes each width in each format, and exports the image data", async () => {
		const code = await imageModule(photo, { cacheDir, widths: [400, 1200], formats: ["webp"] });

		const files = (await fs.readdir(cacheDir)).sort();
		expect(files.filter((f) => f.endsWith(".webp"))).toHaveLength(2);
		expect(files.filter((f) => f.endsWith(".jpg"))).toHaveLength(2);
		const largest = files.find((f) => f.includes("-1000-") && f.endsWith(".webp"))!;
		expect((await sharp(path.join(cacheDir, largest)).metadata()).width).toBe(1000);

		expect(code).toContain("width: 1000, height: 500");
		expect(code).toContain('type: "image/jpeg"');
		expect(code).toContain('{ type: "image/webp", srcset: `${i0} 400w, ${i1} 1000w` }');
		expect(code).toContain("srcset: `${i2} 400w, ${i3} 1000w`");
		expect(code).toContain("src: i3,");
		expect(code).toContain(
			`import i0 from ${JSON.stringify(
				path.join(
					cacheDir,
					files.find((f) => f.includes("-400-") && f.endsWith(".webp"))!,
				) + "?no-inline",
			)}`,
		);
	});

	it("reuses cached files", async () => {
		const before = await fs.stat(path.join(cacheDir, (await fs.readdir(cacheDir))[0]));
		await imageModule(photo, { cacheDir, widths: [400, 1200], formats: ["webp"] });
		const after = await fs.stat(path.join(cacheDir, (await fs.readdir(cacheDir))[0]));
		expect(after.mtimeMs).toBe(before.mtimeMs);
	});

	it("uses vector images as they are", async () => {
		const svg = path.join(dir, "logo.svg");
		const code = await imageModule(svg, { cacheDir });
		expect(code).toContain(`import src from ${JSON.stringify(svg)}`);
		expect(code).toContain(
			'width: 120, height: 40, type: "image/svg+xml", srcset: "", sources: []',
		);
	});
});

describe("images plugin", () => {
	async function load(id: string): Promise<string | undefined> {
		const plugin = images({ cacheDir, widths: [400], formats: ["avif", "webp"] });
		const context = { addWatchFile: () => {} };
		return (await (plugin.load as any).call(context, id)) ?? undefined;
	}

	it("only handles ?image imports", async () => {
		expect(await load(photo)).toBeUndefined();
		expect(await load(`${photo}?url`)).toBeUndefined();
	});

	it("takes options from the import", async () => {
		const code = (await load(`${photo}?w=200;300&format=webp&quality=50&image`))!;
		expect(code).toContain("${i0} 200w, ${i1} 300w");
		expect(code).not.toContain("image/avif");
		expect(code).toContain("-q50.webp");
	});

	it("uses the plugin options otherwise", async () => {
		const code = (await load(`${photo}?image`))!;
		expect(code).toContain('{ type: "image/avif"');
		expect(code).toContain('{ type: "image/webp"');
	});
});
