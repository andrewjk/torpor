import { setDevMode } from "@torpor/view/dev";

setDevMode();

// When an update can't be applied in place (e.g. a layout was edited), Vite
// reloads the page. The browser restores the scroll position only if the page
// is already as tall as it was when it loads, which client-rendered content
// isn't, so note where the user was for `clientEntry` to restore after the
// first render
if (import.meta.hot) {
	import.meta.hot.on("vite:beforeFullReload", () => {
		sessionStorage.setItem(
			"torp.devScroll",
			JSON.stringify({ url: document.location.href, x: window.scrollX, y: window.scrollY }),
		);
	});
}
