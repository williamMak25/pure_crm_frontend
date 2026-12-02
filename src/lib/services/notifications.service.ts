import { ENDPOINTS } from '#lib/constants/endpoints.ts';
import type { ID, NotificationList } from '#lib/types/index.ts';
import { http } from './http';

/** The navbar bell, for the selected company (X-Company). */
export const notificationService = {
	list: (signal?: AbortSignal) => http.get<NotificationList>(ENDPOINTS.notifications, undefined, signal),
	read: (id: ID) => http.post<void>(`${ENDPOINTS.notifications}/${id}/read`, {}),
	readAll: () => http.post<void>(`${ENDPOINTS.notifications}/read-all`, {})
};
