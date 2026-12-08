// Declares `?image` imports for TypeScript, so that
// `import hero from "./hero.jpg?image"` is typed as ImageData. Reference it
// from a .d.ts file in your app:
//
// /// <reference types="@torpor/ui/image-env" />
declare module "*?image" {
	import type { ImageData } from "@torpor/ui/Image";
	const image: ImageData;
	export default image;
}

// With options before `image`, e.g. `./hero.jpg?w=400;800&image`
declare module "*&image" {
	import type { ImageData } from "@torpor/ui/Image";
	const image: ImageData;
	export default image;
}
