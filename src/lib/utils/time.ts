/**
 * A typed time as "HH:MM", or null when it isn't one. Typing is quicker than a picker's scroll wheels, so this
 * takes what people actually type: "9", "930", "0930", "9:30", "9.30", "17", "1730", "5pm", "9:30 am".
 */
export function parseTime(text: string): string | null {
	const match = text
		.trim()
		.toLowerCase()
		.match(/^(\d{1,2})(?:[:.\s]?(\d{2}))?\s*(am|pm|a|p)?$/);
	if (!match) return null;
	let hours = Number(match[1]);
	const minutes = Number(match[2] ?? 0);
	const half = match[3]?.[0];
	if (half && (hours < 1 || hours > 12)) return null;
	if (half === 'p' && hours < 12) hours += 12;
	if (half === 'a' && hours === 12) hours = 0;
	if (hours > 23 || minutes > 59) return null;
	return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export const TIME_HINT = 'Type a time, e.g. 9:30 or 5pm';
