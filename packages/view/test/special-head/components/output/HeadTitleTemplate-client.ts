import $run from "../../../../src/watch/$run";
import t_fmt from "../../../../src/render/formatText";
import type SlotRender from "../../../../src/types/SlotRender";

export default function HeadTitleTemplate(
	$props: { section: string, name?: string, site: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	_$parent?: ParentNode,
	_$anchor?: Node | null,
): void {

	/* Head */
	$run(() => {
		const t_old_title = document.title;
		document.title = `Say "hi" \`now\` ${t_fmt(`${$props.section} · ${$props.name ?? ""}`)} | ${t_fmt($props.site)}`;
		return () => document.title = t_old_title;
	});

}
