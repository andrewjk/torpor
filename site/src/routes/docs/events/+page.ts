import component from "@/views/docs/EventsPage.torp";
import { type PageEndPoint } from "@torpor/build";

export default {
	component,
	render: "server",
} satisfies PageEndPoint;
