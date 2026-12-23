import { goto } from '$app/navigation';
import { pipelineService } from '#lib/services/index.ts';
import { confirmAction } from '#lib/stores/confirm.svelte.ts';
import type { SearchHit } from '#lib/types/index.ts';

const linkTo = (hit: SearchHit) => (hit.kind === 'deal' ? `/crm/pipeline?deal=${hit.dealId}` : `/crm/leads?q=${encodeURIComponent(hit.name)}`);

/**
 * Before adding a lead or pipeline card: if the name already exists (as a lead or a card), ask whether to open the
 * existing one or create a new one anyway. Creating anyway also tells the Super Admins (the API does that).
 * Resolves true to go ahead.
 */
export async function confirmNotDuplicate(name: string, onopen?: () => void): Promise<boolean> {
	const trimmed = name.trim();
	if (!trimmed) return true;
	const hits = await pipelineService.duplicates(trimmed).catch(() => [] as SearchHit[]);
	if (!hits.length) return true;
	const where = hits.slice(0, 3).map((h) => `${h.name} (${h.detail ?? (h.kind === 'deal' ? 'Pipeline' : 'Lead')})`).join(', ');
	const more = hits.length > 3 ? ` and ${hits.length - 3} more` : '';
	return confirmAction({
		title: 'This name already exists',
		message: `${where}${more} already ${hits.length === 1 ? 'exists' : 'exist'}. Open the existing one, or create a new one anyway (Super Admins will be told about the possible duplicate).`,
		confirmLabel: 'Create new anyway',
		danger: false,
		alternative: {
			label: 'Open existing',
			onselect: () => {
				onopen?.();
				goto(linkTo(hits[0]));
			}
		}
	});
}
