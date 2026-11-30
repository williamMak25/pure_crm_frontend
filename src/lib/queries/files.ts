import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { toast } from 'svelte-sonner';
import { fileService } from '#lib/services/index.ts';
import type { FileEntity, ID } from '#lib/types/index.ts';
import { queryKeys } from './keys';

export const createFilesQuery = (entity: () => { type: FileEntity; id: ID | null | undefined }) =>
	createQuery(() => {
		const { type, id } = entity();
		return {
			queryKey: queryKeys.files(type, id ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) => fileService.list(type, id!, signal),
			enabled: !!id
		};
	});

/** After a file is added or removed: the list, and the card counts on boards. */
export function useFilesRefresh() {
	const client = useQueryClient();
	return (type: FileEntity, id: ID) => {
		client.invalidateQueries({ queryKey: queryKeys.files(type, id) });
		if (type === 'task') client.invalidateQueries({ queryKey: queryKeys.boards.all });
	};
}

export function createDeleteFileMutation(type: () => FileEntity, id: () => ID) {
	const refresh = useFilesRefresh();
	return createMutation(() => ({
		mutationFn: (fileId: ID) => fileService.remove(fileId),
		onSuccess: () => {
			refresh(type(), id());
			toast.success('File deleted');
		},
		onError: (e: Error) => toast.error(e.message)
	}));
}
