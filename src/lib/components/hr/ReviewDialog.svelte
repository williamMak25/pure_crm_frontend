<script lang="ts">
	import { untrack } from 'svelte';
	import { createHrMutation, createReviewQuery } from '#lib/queries/hr.ts';
	import { performanceService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import type { EmployeeRef } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import Button from '../ui/button/Button.svelte';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import ScoreBar from './ScoreBar.svelte';
	import { monthLabel, quarterLabel } from './form';

	// A quarterly review: the quarter's KPI score (from the monthly scorecards) and the manager's competency
	// ratings (1–5) and comments. Final = 70% KPI + 30% ratings. Submitting locks it and shows it to the employee.
	// The page re-mounts this dialog per employee and quarter.
	interface Props {
		employee: EmployeeRef;
		quarter: string;
		/** Approvers may rate and submit; everyone else reads. */
		editable: boolean;
		onclose: () => void;
	}
	let { employee, quarter, editable, onclose }: Props = $props();
	const { id, name } = untrack(() => employee);

	const review = createReviewQuery(() => id, () => quarter);
	let ratings = $state<Record<string, number> | null>(null);
	let comments = $state('');
	$effect(() => {
		if (ratings === null && review.data) {
			ratings = { ...review.data.ratings };
			comments = review.data.comments ?? '';
		}
	});
	const LABELS = ['Poor', 'Needs work', 'Good', 'Very good', 'Excellent'];

	const locked = $derived(!editable || review.data?.status === 'Submitted');
	const rated = $derived(review.data ? review.data.competencies.filter((c) => ratings?.[c]).length : 0);
	const manager = $derived(
		review.data && rated ? Math.round((Object.values(ratings ?? {}).reduce((a, b) => a + b, 0) / rated / 5) * 1000) / 10 : null
	);
	const final = $derived(
		manager === null ? null : review.data?.kpiScore == null ? manager : Math.round((review.data.kpiScore * review.data.kpiWeight + manager * (100 - review.data.kpiWeight)) / 10) / 10
	);

	const body = () => ({ ratings: { ...ratings! }, comments: comments.trim() || null });
	const save = createHrMutation(() => performanceService.saveReview(id, quarter, body()), { success: 'Draft saved' });
	const submit = createHrMutation(
		async () => {
			await performanceService.saveReview(id, quarter, body());
			return performanceService.submitReview(id, quarter);
		},
		{ success: `${name}'s review submitted`, onDone: () => onclose() }
	);
	async function confirmSubmit() {
		const ok = await confirmAction({
			title: 'Submit review?',
			message: `The review is locked with a final score of ${final}%, and ${name} can see it (and is notified if they have a login).`,
			confirmLabel: 'Submit review',
			danger: false
		});
		if (ok) submit.mutate(undefined);
	}
</script>

<Modal open title="Performance Review · {quarterLabel(quarter)}" width={720} {onclose}>
	{#if review.isPending || ratings === null}
		<p class="text-sm text-neutral-500">{review.isError ? review.error.message : 'Loading…'}</p>
	{:else if review.data}
		{@const r = review.data}
		<div class="flex flex-col gap-5">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex flex-col">
					<span class="text-lg font-medium text-neutral-900">{name}</span>
					<span class="text-sm text-neutral-500">
						{employee.employeeNo}{r.submittedAt ? ` · submitted ${formatDate(r.submittedAt)}${r.reviewer ? ` by ${r.reviewer}` : ''}` : ''}
					</span>
				</div>
				<StatusBadge status={r.status} />
			</div>

			<section class="flex flex-col gap-2" aria-labelledby="review-kpi">
				<h3 id="review-kpi" class="text-sm font-medium text-neutral-800">KPI score ({r.kpiWeight}% of the final score)</h3>
				<ul class="grid grid-cols-1 gap-2 sm:grid-cols-3">
					{#each r.months as mo (mo.month)}
						<li class="flex flex-col gap-1.5 rounded-lg border border-neutral-200 p-3">
							<span class="text-xs text-neutral-500">{monthLabel(mo.month)}</span>
							{#if mo.score === null}<span class="text-sm text-neutral-400">No targets</span>{:else}<ScoreBar score={mo.score} band={mo.band} />{/if}
						</li>
					{/each}
				</ul>
				<p class="text-sm text-neutral-700">
					Quarter: <span class="font-medium">{r.kpiScore === null ? 'no KPI targets (the final score is the ratings only)' : `${r.kpiScore}%`}</span>
				</p>
			</section>

			<section class="flex flex-col gap-2" aria-labelledby="review-ratings">
				<h3 id="review-ratings" class="text-sm font-medium text-neutral-800">Manager's rating ({100 - r.kpiWeight}% of the final score)</h3>
				<ul class="flex flex-col divide-y divide-neutral-100 rounded-lg border border-neutral-200">
					{#each r.competencies as competency (competency)}
						<li class="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
							<span class="text-sm text-neutral-800">{competency}</span>
							<div class="flex flex-wrap gap-1" role="radiogroup" aria-label={competency}>
								{#each LABELS as label, i (label)}
									<button
										type="button"
										role="radio"
										aria-checked={ratings[competency] === i + 1}
										title={label}
										disabled={locked}
										class={cn(
											'h-8 min-w-8 rounded-md border px-2 text-sm tabular-nums disabled:cursor-default',
											ratings[competency] === i + 1
												? 'border-brand-500 bg-brand-50 text-brand-600'
												: 'border-neutral-200 text-neutral-600 enabled:hover:bg-neutral-50'
										)}
										onclick={() => (ratings = { ...ratings, [competency]: i + 1 })}
									>
										{i + 1}
									</button>
								{/each}
							</div>
						</li>
					{/each}
				</ul>
				<p class="text-xs text-neutral-500">1 Poor · 2 Needs work · 3 Good · 4 Very good · 5 Excellent</p>
			</section>

			<label class="flex flex-col gap-1.5 text-sm text-neutral-800">
				Comments
				<textarea
					bind:value={comments}
					rows="4"
					maxlength="5000"
					readonly={locked}
					placeholder={locked ? '' : 'Strengths, what to improve, goals for next quarter'}
					class="rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-800 read-only:bg-neutral-50 focus:border-brand-500 focus:ring-2 focus:ring-brand-50"
				></textarea>
			</label>

			<div class="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-neutral-50 px-4 py-3">
				<span class="text-sm text-neutral-600">Manager rating <span class="font-medium text-neutral-900">{manager === null ? '—' : `${manager}%`}</span></span>
				<span class="text-sm text-neutral-600">Final score <span class="text-lg font-medium text-neutral-900">{final === null ? '—' : `${final}%`}</span></span>
				{#if r.status === 'Submitted' && r.band}<StatusBadge status={r.band} />{/if}
			</div>
		</div>
	{/if}
	{#snippet footer()}
		{#if locked}
			<Button size="lg" fullWidth onclick={onclose}>Close</Button>
		{:else}
			<Button variant="outline-brand" size="lg" fullWidth loading={save.isPending} disabled={!ratings || submit.isPending} onclick={() => save.mutate(undefined)}>
				Save Draft
			</Button>
			<Button
				size="lg"
				fullWidth
				loading={submit.isPending}
				disabled={!review.data || rated < review.data.competencies.length}
				title={review.data && rated < review.data.competencies.length ? 'Rate every competency to submit' : undefined}
				onclick={confirmSubmit}
			>
				Submit Review
			</Button>
		{/if}
	{/snippet}
</Modal>
