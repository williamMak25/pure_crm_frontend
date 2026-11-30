<script lang="ts">
	import { socialLinkInfo } from '#lib/utils/social.ts';
	import { cn } from '#lib/utils/cn.ts';
	import Icon from '../ui/icon/Icon.svelte';

	// A lead's social media link: opens the page in a new tab, plus "Business Suite" for Meta pages.
	interface Props {
		href: string | null | undefined;
		/** "inline" for table cells and the edit form, "compact" for pipeline cards. */
		variant?: 'inline' | 'compact';
		class?: string;
	}
	let { href, variant = 'inline', class: className }: Props = $props();
	const info = $derived(socialLinkInfo(href));
</script>

{#if info}
	<span class={cn('inline-flex min-w-0 items-center gap-2', className)}>
		<a
			href={info.href}
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex min-w-0 items-center gap-1 text-brand-600 hover:underline"
			title="Open {info.href}"
			onclick={(e) => e.stopPropagation()}
		>
			<Icon name="link" size={variant === 'compact' ? 14 : 16} class="shrink-0" />
			<!-- A Business Suite conversation link reads better by name than as its long URL. -->
			<span class="truncate">{variant === 'compact' || info.isBusinessSuite ? info.label : info.display}</span>
		</a>
		{#if info.businessSuiteHref && !info.isBusinessSuite}
			<a
				href={info.businessSuiteHref}
				target="_blank"
				rel="noopener noreferrer"
				class="shrink-0 rounded border border-neutral-200 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-neutral-600 hover:border-brand-300 hover:text-brand-600"
				title="Open the Meta Business Suite inbox (the saved link stays unchanged)"
				onclick={(e) => e.stopPropagation()}
			>
				Business Suite
			</a>
		{/if}
	</span>
{:else if href}
	<!-- Old records may hold text that is not a valid link: show it, but never as a link. -->
	<span class={cn('truncate text-neutral-500', className)} title="Not a valid link">{href}</span>
{/if}
