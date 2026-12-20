import type { FormField } from '#lib/constants/forms.ts';
import { normalizeSocialLink, socialLinkError } from './social';
import { parseTime, TIME_HINT } from './time';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FormValues = Record<string, string>;
export type FormErrors = Record<string, string | undefined>;

/** Schema-driven validation for the generic form drawer. */
export function validate(fields: FormField[], values: FormValues): FormErrors {
	const errors: FormErrors = {};
	for (const f of fields) {
		// Number inputs bind numbers, so stringify before trimming.
		const v = String(values[f.name] ?? '').trim();
		if (f.required && !v) errors[f.name] = `${f.label} is required`;
		else if (v && f.type === 'email' && !EMAIL.test(v)) errors[f.name] = 'Enter a valid email address';
		else if (v && f.type === 'url' && socialLinkError(normalizeSocialLink(v))) errors[f.name] = socialLinkError(normalizeSocialLink(v));
		else if (v && f.type === 'time' && !parseTime(v)) errors[f.name] = TIME_HINT;
		else if (v && f.type === 'number' && (Number.isNaN(Number(v)) || Number(v) < 0)) errors[f.name] = 'Enter a positive number';
	}
	return errors;
}

/** Converts string form values into a typed payload (numbers stay numbers). */
export function toPayload(fields: FormField[], values: FormValues) {
	const out: Record<string, string | number> = {};
	for (const f of fields) {
		const v = values[f.name];
		if (v === undefined || v === null || String(v) === '') continue;
		out[f.name] = f.type === 'number' ? Number(v) : f.type === 'url' ? normalizeSocialLink(v) : f.type === 'time' ? (parseTime(v) ?? v) : v;
	}
	return out;
}
