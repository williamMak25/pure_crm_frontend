/**
 * Card labels are strings: a colour ("green"), a colour with text ("green:Urgent") or just text ("Design").
 * Colour-only labels show as a coloured bar on the card, labels with text as a chip (text-only ones in grey).
 */
export const LABEL_COLORS = {
	green: { bar: 'bg-green-500', chip: 'bg-green-100 text-green-800', name: 'Green' },
	yellow: { bar: 'bg-yellow-400', chip: 'bg-yellow-100 text-yellow-800', name: 'Yellow' },
	orange: { bar: 'bg-orange-500', chip: 'bg-orange-100 text-orange-800', name: 'Orange' },
	red: { bar: 'bg-red-500', chip: 'bg-red-100 text-red-800', name: 'Red' },
	purple: { bar: 'bg-purple-500', chip: 'bg-purple-100 text-purple-800', name: 'Purple' },
	blue: { bar: 'bg-blue-500', chip: 'bg-blue-100 text-blue-800', name: 'Blue' },
	sky: { bar: 'bg-sky-400', chip: 'bg-sky-100 text-sky-800', name: 'Sky' },
	pink: { bar: 'bg-pink-500', chip: 'bg-pink-100 text-pink-800', name: 'Pink' }
} as const;
export type LabelColor = keyof typeof LABEL_COLORS;

const PLAIN = { bar: 'bg-neutral-400', chip: 'bg-neutral-200 text-neutral-800' };

export interface ParsedLabel {
	color: LabelColor | null;
	text: string;
	/** Tailwind classes for the bar (colour only) and the chip (with text). */
	bar: string;
	chip: string;
	/** For screen readers and tooltips: "Green: Urgent", "Green", "Design". */
	title: string;
}

const isColor = (value: string): value is LabelColor => value in LABEL_COLORS;

export function parseLabel(label: string): ParsedLabel {
	const [head, ...rest] = label.split(':');
	const color = isColor(head.toLowerCase()) ? (head.toLowerCase() as LabelColor) : null;
	const text = color ? rest.join(':').trim() : label;
	const tone = color ? LABEL_COLORS[color] : PLAIN;
	const title = color ? (text ? `${LABEL_COLORS[color].name}: ${text}` : LABEL_COLORS[color].name) : text;
	return { color, text, bar: tone.bar, chip: tone.chip, title };
}

/** The stored string for a colour and/or text (at least one). */
export const makeLabel = (color: LabelColor | null, text: string) => {
	const t = text.trim();
	return color ? (t ? `${color}:${t}` : color) : t;
};
