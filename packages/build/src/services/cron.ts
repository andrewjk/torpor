/**
 * Cron schedules: five fields (minute, hour, day of month, month, day of
 * week), in UTC, as Cloudflare's cron triggers read them. Fields can be `*`,
 * numbers, ranges (`1-5`), lists (`1,15`) and steps (`0-59/15`, `5/10`).
 * Months can be names (`JAN`); days of the week must be (`MON-FRI`), as
 * platforms number them differently.
 */
export interface Cron {
	minutes: Set<number>;
	hours: Set<number>;
	days: Set<number>;
	months: Set<number>;
	weekdays: Set<number>;
	/** Whether the day of month and day of week fields were both restricted */
	eitherDay: boolean;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** Reads a cron schedule, throwing if it isn't one. */
export function parseCron(schedule: string): Cron {
	const fields = schedule.trim().split(/\s+/);
	if (fields.length !== 5) {
		throw new Error(
			`"${schedule}" isn't a cron schedule: it needs five fields (minute, hour, day of month, month, day of week).`,
		);
	}
	const [minute, hour, day, month, weekday] = fields;
	if (/^[\d*/,-]*\d[\d*/,-]*$/.test(weekday) && weekday !== "*") {
		throw new Error(
			`"${schedule}": use names for the day of week (e.g. MON-FRI), as platforms number days differently.`,
		);
	}
	return {
		minutes: field(schedule, minute, 0, 59),
		hours: field(schedule, hour, 0, 23),
		days: field(schedule, day, 1, 31),
		months: field(schedule, month, 1, 12, MONTHS, 1),
		weekdays: field(schedule, weekday, 0, 6, WEEKDAYS, 0),
		eitherDay: day !== "*" && weekday !== "*",
	};
}

/** Whether a cron schedule is due at a time (to the minute, in UTC). */
export function cronMatches(cron: Cron, time: Date): boolean {
	if (!cron.minutes.has(time.getUTCMinutes())) return false;
	if (!cron.hours.has(time.getUTCHours())) return false;
	if (!cron.months.has(time.getUTCMonth() + 1)) return false;
	const day = cron.days.has(time.getUTCDate());
	const weekday = cron.weekdays.has(time.getUTCDay());
	// As in standard cron, a day that matches either restricted field will do
	return cron.eitherDay ? day || weekday : day && weekday;
}

function field(
	schedule: string,
	text: string,
	min: number,
	max: number,
	names?: string[],
	firstName = 0,
): Set<number> {
	const values = new Set<number>();
	const value = (part: string): number => {
		const index = names?.indexOf(part.toUpperCase()) ?? -1;
		const n = index >= 0 ? index + firstName : /^\d+$/.test(part) ? Number(part) : NaN;
		if (!(n >= min && n <= max)) {
			throw new Error(`"${schedule}": "${part}" isn't a valid value in "${text}".`);
		}
		return n;
	};
	for (const part of text.split(",")) {
		const [range, stepText] = part.split("/");
		const step = stepText === undefined ? 1 : Number(stepText);
		if (!Number.isInteger(step) || step < 1) {
			throw new Error(`"${schedule}": "${part}" has an invalid step.`);
		}
		let from: number;
		let to: number;
		if (range === "*") {
			from = min;
			to = max;
		} else if (range.includes("-")) {
			const [a, b] = range.split("-");
			from = value(a);
			to = value(b);
		} else {
			from = value(range);
			to = stepText === undefined ? from : max;
		}
		if (from > to) throw new Error(`"${schedule}": "${part}" is an empty range.`);
		for (let n = from; n <= to; n += step) values.add(n);
	}
	return values;
}
