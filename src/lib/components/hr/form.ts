import type { FormField } from '#lib/constants/forms.ts';

/** Form values for editing a record: every field as a string ("" when empty). */
export function initialValues(fields: FormField[], record: object): Record<string, string> {
	const source = record as Record<string, unknown>;
	return Object.fromEntries(fields.map((f) => [f.name, source[f.name] == null ? '' : String(source[f.name])]));
}

/** A PATCH body from the edit drawer: fields emptied by the user are cleared (null, or 0 for amounts). */
export function editPayload(fields: FormField[], initial: Record<string, string>, payload: Record<string, string | number>) {
	const body: Record<string, string | number | null> = { ...payload };
	for (const f of fields) if (initial[f.name] && !(f.name in payload)) body[f.name] = f.type === 'number' ? 0 : null;
	return body;
}

/** "2026-12" for a date, in the browser's calendar. */
export const monthOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const todayIso = (d = new Date()) => `${monthOf(d)}-${String(d.getDate()).padStart(2, '0')}`;

/** "December 2026" */
export const monthLabel = (month: string) =>
	new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const SALARY_REASONS = ['Annual increment', 'Promotion', 'Adjustment', 'Probation passed'];
export const PAYMENT_METHODS = ['KBZ Pay', 'Wave Pay', 'AYA Pay', 'Cash', 'Bank Transfer', 'Card'];
