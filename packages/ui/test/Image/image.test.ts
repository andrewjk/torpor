import "@testing-library/jest-dom/vitest";
import { mount } from "@torpor/view";
import { describe, expect, it } from "vite-plus/test";
import Image from "../../src/Image/Image.torp";
import type { ImageData } from "../../src/Image/ImageTypes";
import cloudflareLoader from "../../src/Image/cloudflareLoader";

const hero: ImageData = {
	src: "/assets/hero-1600.jpg",
	width: 1600,
	height: 900,
	type: "image/jpeg",
	srcset: "/assets/hero-640.jpg 640w, /assets/hero-1600.jpg 1600w",
	sources: [
		{ type: "image/avif", srcset: "/assets/hero-640.avif 640w, /assets/hero-1600.avif 1600w" },
		{ type: "image/webp", srcset: "/assets/hero-640.webp 640w, /assets/hero-1600.webp 1600w" },
	],
};

function mountImage(props: Record<string, any>) {
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, Image as any, props);
	return container;
}

describe("Image", () => {
	it("renders a picture with a source for each format", () => {
		const container = mountImage({ src: hero, alt: "A mountain", sizes: "50vw" });
		const sources = container.querySelectorAll("picture > source");
		expect(sources).toHaveLength(2);
		expect(sources[0]).toHaveAttribute("type", "image/avif");
		expect(sources[0]).toHaveAttribute("srcset", hero.sources[0].srcset);
		expect(sources[0]).toHaveAttribute("sizes", "50vw");
		expect(sources[1]).toHaveAttribute("type", "image/webp");

		const img = container.querySelector("picture > img")!;
		expect(img).toHaveAttribute("src", hero.src);
		expect(img).toHaveAttribute("srcset", hero.srcset);
		expect(img).toHaveAttribute("sizes", "50vw");
		expect(img).toHaveAttribute("alt", "A mountain");
		expect(img).toHaveAttribute("width", "1600");
		expect(img).toHaveAttribute("height", "900");
	});

	it("is lazy-loaded by default, with sizes of 100vw", () => {
		const img = mountImage({ src: hero, alt: "" }).querySelector("img")!;
		expect(img).toHaveAttribute("loading", "lazy");
		expect(img).toHaveAttribute("decoding", "async");
		expect(img).toHaveAttribute("sizes", "100vw");
		expect(img).not.toHaveAttribute("fetchpriority");
	});

	it("loads straight away with priority", () => {
		const img = mountImage({ src: hero, alt: "", priority: true }).querySelector("img")!;
		expect(img).toHaveAttribute("loading", "eager");
		expect(img).toHaveAttribute("fetchpriority", "high");
	});

	it("keeps the aspect ratio when given only a width or height", () => {
		const byWidth = mountImage({ src: hero, alt: "", width: 800 }).querySelector("img")!;
		expect(byWidth).toHaveAttribute("width", "800");
		expect(byWidth).toHaveAttribute("height", "450");

		const byHeight = mountImage({ src: hero, alt: "", height: 300 }).querySelector("img")!;
		expect(byHeight).toHaveAttribute("width", "533");
		expect(byHeight).toHaveAttribute("height", "300");
	});

	it("renders a plain img for a url", () => {
		const container = mountImage({ src: "/logo.png", alt: "Logo", width: 120, height: 40 });
		expect(container.querySelector("picture")).toBeNull();
		const img = container.querySelector("img")!;
		expect(img).toHaveAttribute("src", "/logo.png");
		expect(img).not.toHaveAttribute("srcset");
		expect(img).not.toHaveAttribute("sizes");
		expect(img).toHaveAttribute("width", "120");
		expect(img).toHaveAttribute("height", "40");
	});

	it("renders a plain img for an image with only one format", () => {
		const container = mountImage({ src: { ...hero, sources: [] }, alt: "", class: "photo" });
		expect(container.querySelector("picture")).toBeNull();
		expect(container.querySelector("img")).toHaveAttribute("srcset", hero.srcset);
		expect(container.querySelector("img")).toHaveClass("photo");
	});

	it("builds a srcset from a loader for a url", () => {
		const loader = (src: string, { width, quality }: { width: number; quality?: number }) =>
			`${src}?w=${width}${quality ? `&q=${quality}` : ""}`;
		const img = mountImage({
			src: "/uploads/cover.jpg",
			alt: "",
			loader,
			widths: [800, 400],
			quality: 60,
		}).querySelector("img")!;
		expect(img).toHaveAttribute("src", "/uploads/cover.jpg?w=800&q=60");
		expect(img).toHaveAttribute(
			"srcset",
			"/uploads/cover.jpg?w=400&q=60 400w, /uploads/cover.jpg?w=800&q=60 800w",
		);
		expect(img).toHaveAttribute("sizes", "100vw");
	});

	it("asks a loader for the width and twice the width when there's no sizes", () => {
		const img = mountImage({
			src: "/a.jpg",
			alt: "",
			width: 300,
			height: 200,
			loader: cloudflareLoader(),
		}).querySelector("img")!;
		expect(img).toHaveAttribute(
			"srcset",
			"/cdn-cgi/image/width=300,format=auto/a.jpg 300w, /cdn-cgi/image/width=600,format=auto/a.jpg 600w",
		);
		expect(img).toHaveAttribute("src", "/cdn-cgi/image/width=600,format=auto/a.jpg");
	});

	it("uses the default widths for a loader with sizes", () => {
		const img = mountImage({
			src: "/a.jpg",
			alt: "",
			sizes: "50vw",
			loader: cloudflareLoader(),
		}).querySelector("img")!;
		expect(img.getAttribute("srcset")!.split(", ")).toHaveLength(5);
		expect(img).toHaveAttribute("sizes", "50vw");
	});
});

describe("cloudflareLoader", () => {
	it("makes Cloudflare resizing urls", () => {
		expect(cloudflareLoader()("/uploads/a.jpg", { width: 640 })).toBe(
			"/cdn-cgi/image/width=640,format=auto/uploads/a.jpg",
		);
		expect(cloudflareLoader({ quality: 75 })("/a.jpg", { width: 640 })).toBe(
			"/cdn-cgi/image/width=640,quality=75,format=auto/a.jpg",
		);
		expect(cloudflareLoader()("/a.jpg", { width: 640, quality: 50 })).toBe(
			"/cdn-cgi/image/width=640,quality=50,format=auto/a.jpg",
		);
	});

	it("keeps full urls and resizes through another zone", () => {
		const loader = cloudflareLoader({ origin: "https://images.example.com/" });
		expect(loader("https://cms.example.com/a.jpg", { width: 320 })).toBe(
			"https://images.example.com/cdn-cgi/image/width=320,format=auto/https://cms.example.com/a.jpg",
		);
	});
});
