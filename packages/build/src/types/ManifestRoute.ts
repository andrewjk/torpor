export default interface ManifestRoute {
	path: string;
	type: number;
	endPoint: () => Promise<any>;
	subFolder: string | undefined;
	/** Set for a page that renders on the server only (see `PageEndPoint.render`) */
	render?: "server";
}
