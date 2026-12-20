import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { toast } from 'svelte-sonner';
import { boardService, projectService } from '#lib/services/index.ts';
import { ui } from '#lib/stores/ui.svelte.ts';
import type { BoardAccess, BoardColor, BoardDetail, ID, ListParams, TaskUpdate } from '#lib/types/index.ts';
import { queryKeys } from './keys';
import { createListQuery } from './resource';

export const BOARDS = 'boards';

/** Boards of the project picked in the dropdown (`project` keeps each project's pages apart in the cache). */
export const createBoardsQuery = (params: () => ListParams) =>
	createListQuery(() => ({ name: BOARDS, service: boardService, params: { ...params(), project: ui.projectId } }));

export const createProjectsQuery = () =>
	createQuery(() => ({
		queryKey: queryKeys.projects,
		queryFn: ({ signal }: { signal: AbortSignal }) => projectService.list(signal)
	}));

/** Super Admins: add a project to the dropdown and switch to it. */
export function createAddProjectMutation(onDone?: () => void) {
	const client = useQueryClient();
	return createMutation(() => ({
		mutationFn: (name: string) => projectService.create(name),
		onSuccess: async (created) => {
			await client.invalidateQueries({ queryKey: queryKeys.projects });
			ui.projectId = created.id;
			toast.success(`Project ${created.name} created`);
			onDone?.();
		},
		onError: (e: Error) => toast.error(e.message)
	}));
}

// Each options function reads its id once: queries sharing a key may run whichever observer's
// queryFn was set last, so the closure must not look the id up again at fetch time.
export const createBoardDetailQuery = (id: () => ID | null | undefined) =>
	createQuery(() => {
		const boardId = id();
		return {
			queryKey: queryKeys.boards.detail(boardId ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) => boardService.detail(boardId!, signal),
			enabled: !!boardId
		};
	});

export const createArchivedTasksQuery = (id: () => ID, enabled: () => boolean) =>
	createQuery(() => {
		const boardId = id();
		return {
			queryKey: queryKeys.boards.archived(boardId),
			queryFn: ({ signal }: { signal: AbortSignal }) => boardService.archived(boardId, signal),
			enabled: !!boardId && enabled()
		};
	});

export const createTaskQuery = (id: () => ID | null) =>
	createQuery(() => {
		const taskId = id();
		return {
			queryKey: queryKeys.boards.task(taskId ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) => boardService.task(taskId!, signal),
			enabled: !!taskId
		};
	});

export const createTaskCommentsQuery = (id: () => ID | null) =>
	createQuery(() => {
		const taskId = id();
		return {
			queryKey: queryKeys.boards.comments(taskId ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) => boardService.comments(taskId!, signal),
			enabled: !!taskId
		};
	});

export const createBoardCandidatesQuery = (id: () => ID, enabled: () => boolean) =>
	createQuery(() => {
		const boardId = id();
		return {
			queryKey: queryKeys.boards.candidates(boardId),
			queryFn: () => boardService.candidates(boardId),
			enabled: !!boardId && enabled()
		};
	});

export function createCreateBoardMutation(onDone?: () => void) {
	const client = useQueryClient();
	return createMutation(() => ({
		mutationFn: boardService.create,
		onSuccess: () => {
			client.invalidateQueries({ queryKey: queryKeys.resource.all(BOARDS) });
			toast.success('Board created');
			onDone?.();
		},
		onError: (e: Error) => toast.error(e.message)
	}));
}

/** Rename / delete a board, from the board list or the board itself. */
export function createBoardActions() {
	const client = useQueryClient();
	const refresh = () => {
		client.invalidateQueries({ queryKey: queryKeys.boards.all });
		client.invalidateQueries({ queryKey: queryKeys.resource.all(BOARDS) });
	};
	return {
		rename: createMutation(() => ({
			mutationFn: ({ id, title }: { id: ID; title: string }) => boardService.updateBoard(id, { title }),
			onSuccess: () => {
				refresh();
				toast.success('Board renamed');
			},
			onError: (e: Error) => toast.error(e.message)
		})),
		recolor: createMutation(() => ({
			mutationFn: ({ id, color }: { id: ID; color: BoardColor | null }) => boardService.updateBoard(id, { color }),
			onSuccess: () => {
				refresh();
				toast.success('Board colour updated');
			},
			onError: (e: Error) => toast.error(e.message)
		})),
		remove: createMutation(() => ({
			mutationFn: (id: ID) => boardService.remove(id),
			onSuccess: (_d, id) => {
				client.removeQueries({ queryKey: queryKeys.boards.detail(id) });
				client.invalidateQueries({ queryKey: queryKeys.resource.all(BOARDS) });
				toast.success('Board deleted');
			},
			onError: (e: Error) => toast.error(e.message)
		}))
	};
}

/**
 * Every board and card mutation. Each one refreshes the board(s), the open card and the board list
 * (task counts / status there come from the cards).
 */
export function createBoardMutations(boardId: () => ID) {
	const client = useQueryClient();
	const refresh = () => {
		client.invalidateQueries({ queryKey: queryKeys.boards.all });
		client.invalidateQueries({ queryKey: queryKeys.resource.all(BOARDS) });
	};
	function mutation<V, R>(fn: (v: V) => Promise<R>, success?: string) {
		return createMutation(() => ({
			mutationFn: fn,
			onSuccess: () => {
				refresh();
				if (success) toast.success(success);
			},
			onError: (e: Error) => toast.error(e.message)
		}));
	}

	return {
		addList: mutation((title: string) => boardService.addList(boardId(), title), 'Task list added'),
		renameList: mutation(({ listId, title }: { listId: ID; title: string }) => boardService.renameList(listId, title), 'List renamed'),
		deleteList: mutation((listId: ID) => boardService.deleteList(listId), 'List deleted'),
		addTask: mutation(({ listId, title }: { listId: ID; title: string }) => boardService.addTask(listId, title)),
		updateTask: mutation(({ taskId, body }: { taskId: ID; body: TaskUpdate }) => boardService.updateTask(taskId, body)),
		copyTask: mutation((taskId: ID) => boardService.copyTask(taskId), 'Card copied'),
		archiveTask: mutation((taskId: ID) => boardService.archiveTask(taskId), 'Card archived'),
		restoreTask: mutation((taskId: ID) => boardService.restoreTask(taskId), 'Card restored'),
		deleteTask: mutation((taskId: ID) => boardService.deleteTask(taskId), 'Card deleted'),
		moveTask: createMutation(() => ({
			mutationFn: ({ taskId, toListId, position }: { taskId: ID; toListId: ID; position?: 'top' | 'bottom' | number }) =>
				boardService.moveTask(taskId, toListId, position),
			// Optimistic move within this board so the card lands where it was dropped immediately.
			onMutate: async ({ taskId, toListId, position = 'bottom' }) => {
				const key = queryKeys.boards.detail(boardId());
				await client.cancelQueries({ queryKey: key });
				const prev = client.getQueryData<BoardDetail>(key);
				const task = prev?.lists.flatMap((l) => l.tasks).find((t) => t.id === taskId);
				if (prev && task) {
					client.setQueryData<BoardDetail>(key, {
						...prev,
						lists: prev.lists.map((l) => {
							const rest = l.tasks.filter((t) => t.id !== taskId);
							if (l.id !== toListId) return { ...l, tasks: rest };
							const at = position === 'top' ? 0 : position === 'bottom' ? rest.length : Math.min(position, rest.length);
							return { ...l, tasks: [...rest.slice(0, at), { ...task, listId: toListId }, ...rest.slice(at)] };
						})
					});
				}
				return { prev };
			},
			onError: (e: Error, _v, ctx) => {
				if (ctx?.prev) client.setQueryData(queryKeys.boards.detail(boardId()), ctx.prev);
				toast.error(e.message);
			},
			onSuccess: (_d, { position }) => {
				// Dropping a card is its own confirmation; menus get a toast.
				if (typeof position !== 'number') toast.success('Card moved');
			},
			onSettled: refresh
		})),
		addChecklistItem: mutation(({ taskId, text, checklistId }: { taskId: ID; text: string; checklistId?: ID }) =>
			boardService.addChecklistItem(taskId, text, checklistId)
		),
		addChecklist: mutation(({ taskId, title }: { taskId: ID; title: string }) => boardService.addChecklist(taskId, title)),
		renameChecklist: mutation(({ checklistId, title }: { checklistId: ID; title: string }) => boardService.renameChecklist(checklistId, title)),
		deleteChecklist: mutation((checklistId: ID) => boardService.deleteChecklist(checklistId), 'Checklist deleted'),
		toggleChecklistItem: mutation(({ itemId, done }: { itemId: ID; done: boolean }) => boardService.updateChecklistItem(itemId, { done })),
		deleteChecklistItem: mutation((itemId: ID) => boardService.deleteChecklistItem(itemId)),
		addComment: mutation(({ taskId, body }: { taskId: ID; body: string }) => boardService.addComment(taskId, body)),
		changeLabel: mutation(({ label, to }: { label: string; to: string }) => boardService.changeLabel(boardId(), label, to), 'Label updated'),
		share: mutation(({ user, access }: { user: string; access: BoardAccess }) => boardService.share(boardId(), user, access), 'Added to the board'),
		updateMember: mutation(({ memberId, access }: { memberId: ID; access: BoardAccess }) => boardService.updateMember(memberId, access), 'Access updated'),
		removeMember: mutation((memberId: ID) => boardService.removeMember(memberId), 'Removed from the board')
	};
}

export type BoardMutations = ReturnType<typeof createBoardMutations>;
