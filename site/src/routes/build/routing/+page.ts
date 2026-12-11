import component from "@/views/build/RoutingPage.torp";
import { type PageEndPoint } from "@torpor/build";

export default {
	component,
	render: "server",
} satisfies PageEndPoint;
