/**
 * In-app confirmation dialog, replacing the browser's `confirm()`:
 *
 *   if (await confirmAction({ title: 'Delete lead?', message: '…', confirmLabel: 'Delete' })) remove.mutate(id);
 *
 * Rendered once by <ConfirmDialog /> in the root layout. Resolves false when cancelled or dismissed.
 */
export interface ConfirmOptions {
	title: string;
	message: string;
	/** Button text, naming the action ("Delete card", "Remove"). */
	confirmLabel: string;
	/** Red button for destructive actions. Defaults to true. */
	danger?: boolean;
	/** A third button (e.g. "Open existing"): runs `onselect`, and the question resolves false. */
	alternative?: { label: string; onselect: () => void };
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let pending = $state<Pending | null>(null);

export const confirmState = {
	get current() {
		return pending;
	}
};

export function confirmAction(options: ConfirmOptions): Promise<boolean> {
	pending?.resolve(false); // a newer question replaces an unanswered one
	return new Promise((resolve) => (pending = { danger: true, ...options, resolve }));
}

export function settleConfirm(ok: boolean) {
	pending?.resolve(ok);
	pending = null;
}
