import { ENDPOINTS } from '#lib/constants/endpoints.ts';
import type { FileEntity, ID, StoredFile, UploadTicket } from '#lib/types/index.ts';
import { buildUrl, http } from './http';

/** Accepted uploads, matching the API's list (it has the final say, and the size limit). */
export const FILE_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'zip'];
export const MAX_FILE_MB = 25;

export const fileService = {
	list: (entityType: FileEntity, entityId: ID, signal?: AbortSignal) =>
		http.get<StoredFile[]>(ENDPOINTS.files, { entityType, entityId }, signal),
	start: (entityType: FileEntity, entityId: ID, file: File) =>
		http.post<UploadTicket>(ENDPOINTS.files, { entityType, entityId, name: file.name, size: file.size }),
	complete: (id: ID) => http.post<StoredFile>(`${ENDPOINTS.files}/${id}/complete`),
	remove: (id: ID) => http.delete<void>(`${ENDPOINTS.files}/${id}`),
	/** A plain link: the API checks access, then redirects to a link valid for a few minutes. */
	downloadHref: (id: ID) => buildUrl(`${ENDPOINTS.files}/${id}/download`).toString()
};

/**
 * Send the file straight to the file store with the signed link (XHR, for progress).
 * Rejects with a readable message; `signal` cancels it.
 */
export function sendFile(ticket: UploadTicket, file: File, onprogress: (fraction: number) => void, signal?: AbortSignal) {
	return new Promise<void>((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		xhr.open('PUT', ticket.uploadUrl);
		for (const [k, v] of Object.entries(ticket.headers)) xhr.setRequestHeader(k, v);
		xhr.upload.onprogress = (e) => e.lengthComputable && onprogress(e.loaded / e.total);
		xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`The file store refused the upload (${xhr.status})`)));
		xhr.onerror = () => reject(new Error('Could not reach the file store. Check your connection and try again.'));
		xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
		signal?.addEventListener('abort', () => xhr.abort(), { once: true });
		xhr.send(file);
	});
}
