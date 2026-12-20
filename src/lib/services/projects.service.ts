import { ENDPOINTS } from '#lib/constants/endpoints.ts';
import type {
	ArchivedTask,
	Board,
	BoardColor,
	BoardAccess,
	BoardDetail,
	BoardMember,
	Business,
	Checklist,
	ChecklistItem,
	ID,
	Task,
	TaskComment,
	TaskDetail,
	TaskList,
	TaskUpdate,
	UserSummary
} from '#lib/types/index.ts';
import { http } from './http';
import { createResourceService } from './resource.service';

export const projectService = {
	/** Every project in the Projects dropdown (PURE Education, Anime House, GPM…). */
	list: (signal?: AbortSignal) => http.get<Business[]>(ENDPOINTS.projectSpaces, undefined, signal),
	create: (name: string) => http.post<Business>(ENDPOINTS.projectSpaces, { name })
};

export const boardService = {
	...createResourceService<Board, { title: string; color?: BoardColor | null }>(ENDPOINTS.boards),
	detail: (id: ID, signal?: AbortSignal) => http.get<BoardDetail>(`${ENDPOINTS.boards}/${id}`, undefined, signal),
	updateBoard: (id: ID, body: { title?: string; color?: BoardColor | null }) =>
		http.patch<BoardDetail>(`${ENDPOINTS.boards}/${id}`, body),

	/** Swap a label for another on every card of the board; returns how many cards changed. */
	changeLabel: (boardId: ID, label: string, to: string) => http.post<number>(`${ENDPOINTS.boards}/${boardId}/labels`, { label, to }),
	addList: (boardId: ID, title: string) => http.post<TaskList>(`${ENDPOINTS.boards}/${boardId}/lists`, { title }),
	renameList: (listId: ID, title: string) => http.patch<TaskList>(`${ENDPOINTS.taskLists}/${listId}`, { title }),
	deleteList: (listId: ID) => http.delete<void>(`${ENDPOINTS.taskLists}/${listId}`),

	addTask: (listId: ID, title: string) => http.post<Task>(`${ENDPOINTS.taskLists}/${listId}/tasks`, { title }),
	task: (taskId: ID, signal?: AbortSignal) => http.get<TaskDetail>(`${ENDPOINTS.tasks}/${taskId}`, undefined, signal),
	updateTask: (taskId: ID, body: TaskUpdate) => http.patch<TaskDetail>(`${ENDPOINTS.tasks}/${taskId}`, body),
	/** Another list on this board or on another board. */
	/** `position` is top / bottom, or the index to drop at (drag and drop). */
	moveTask: (taskId: ID, listId: ID, position: 'top' | 'bottom' | number = 'bottom') =>
		http.post<TaskDetail>(`${ENDPOINTS.tasks}/${taskId}/move`, { listId, position }),
	copyTask: (taskId: ID) => http.post<Task>(`${ENDPOINTS.tasks}/${taskId}/copy`),
	archiveTask: (taskId: ID) => http.post<void>(`${ENDPOINTS.tasks}/${taskId}/archive`),
	restoreTask: (taskId: ID) => http.post<void>(`${ENDPOINTS.tasks}/${taskId}/restore`),
	archived: (boardId: ID, signal?: AbortSignal) =>
		http.get<ArchivedTask[]>(`${ENDPOINTS.boards}/${boardId}/archived`, undefined, signal),
	/** For good, with its checklist, comments and attachments. */
	deleteTask: (taskId: ID) => http.delete<void>(`${ENDPOINTS.tasks}/${taskId}`),

	addChecklistItem: (taskId: ID, text: string, checklistId?: ID) =>
		http.post<ChecklistItem>(`${ENDPOINTS.tasks}/${taskId}/checklist`, { text, checklistId }),
	/** Another checklist on the card. */
	addChecklist: (taskId: ID, title: string) => http.post<Checklist>(`${ENDPOINTS.tasks}/${taskId}/checklists`, { title }),
	renameChecklist: (checklistId: ID, title: string) => http.patch<void>(`${ENDPOINTS.checklists}/${checklistId}`, { title }),
	/** With its items. */
	deleteChecklist: (checklistId: ID) => http.delete<void>(`${ENDPOINTS.checklists}/${checklistId}`),
	updateChecklistItem: (itemId: ID, body: { text?: string; done?: boolean }) =>
		http.patch<ChecklistItem>(`${ENDPOINTS.checklistItems}/${itemId}`, body),
	deleteChecklistItem: (itemId: ID) => http.delete<void>(`${ENDPOINTS.checklistItems}/${itemId}`),

	comments: (taskId: ID, signal?: AbortSignal) =>
		http.get<TaskComment[]>(`${ENDPOINTS.tasks}/${taskId}/comments`, undefined, signal),
	addComment: (taskId: ID, body: string) => http.post<TaskComment>(`${ENDPOINTS.tasks}/${taskId}/comments`, { body }),

	/** People who can still be added in "Share Board". */
	candidates: (boardId: ID, search?: string) =>
		http.get<UserSummary[]>(`${ENDPOINTS.boards}/${boardId}/candidates`, { search }),
	share: (boardId: ID, user: string, access: BoardAccess = 'Member') =>
		http.post<BoardMember>(`${ENDPOINTS.boards}/${boardId}/members`, { user, access }),
	updateMember: (memberId: ID, access: BoardAccess) =>
		http.patch<BoardMember>(`${ENDPOINTS.boardMembers}/${memberId}`, { access }),
	removeMember: (memberId: ID) => http.delete<void>(`${ENDPOINTS.boardMembers}/${memberId}`)
};
