<script lang="ts" module>
	const MIN = '2000-01-01';
	const MAX = '2100-12-31';
	const long = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

	/** "" when fine (or empty), otherwise why the date can't be saved. */
	export function dateError(value: string): string {
		if (!value) return '';
		if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) return 'Pick a valid date';
		if (value < MIN || value > MAX) return 'Pick a date between 2000 and 2100';
		return '';
	}

	/** Days from `today` (both "YYYY-MM-DD") to `value`. */
	const daysBetween = (today: string, value: string) =>
		Math.round((Date.parse(`${value}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

	/** "Thu, 30 Nov 2026 · Tomorrow". */
	export function describeDate(value: string, today: string): string {
		if (!value || dateError(value)) return '';
		const days = daysBetween(today, value);
		const when =
			days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : days > 0 ? `In ${days} days` : `${-days} days ago`;
		return `${long.format(new Date(`${value}T00:00:00Z`))} · ${when}`;
	}

	/** Today as "YYYY-MM-DD" in the browser's timezone. */
	export const localToday = () => {
		const d = new Date();
		return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
	};
</script>

<script lang="ts">
	import Input from './Input.svelte';

	// Calendar date picker (the browser's native one: works with touch, keyboard and screen readers).
	// Clicking anywhere in the field opens the calendar; the chosen date is spelled out underneath.
	interface Props {
		value?: string;
		label?: string;
		required?: boolean;
		disabled?: boolean;
		/** Overrides the built-in validation message. */
		error?: string;
		/** "YYYY-MM-DD" used for "Today / Tomorrow" (defaults to the browser's today). */
		today?: string;
		class?: string;
	}
	let { value = $bindable(''), label, required, disabled, error, today, class: className }: Props = $props();
	let ref = $state<HTMLInputElement | null>(null);

	const problem = $derived(error || dateError(value));
	const hint = $derived(value ? describeDate(value, today ?? localToday()) : 'No date set');

	function openPicker() {
		try {
			ref?.showPicker?.();
		} catch {
			/* not allowed (e.g. not a user gesture): the browser's own button still works */
		}
	}
</script>

<Input
	bind:value
	bind:ref
	type="date"
	{label}
	{required}
	{disabled}
	icon="calendar"
	min={MIN}
	max={MAX}
	error={problem || undefined}
	{hint}
	class={className}
	onclick={openPicker}
/>
