import { browser } from '$app/env';
import { API_BASE_URL, API_MOCK } from '$app/env/public';
import { ENDPOINTS, LIVE_PREFIXES } from '#lib/constants/endpoints.ts';
import { ui } from '#lib/stores/ui.svelte.ts';

export class ApiError extends Error {
	constructor(
		message: string,
		public status: number,
		public body?: unknown
	) {
		super(message);
		this.name = 'ApiError';
	}
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
/** A list value repeats the parameter (`owner=me&owner=none`). */
export type Query = Record<string, string | number | boolean | undefined | null | readonly string[]>;

export interface RequestOptions {
	query?: Query;
	body?: unknown;
	signal?: AbortSignal;
}

export function buildUrl(path: string, query?: Query) {
	const base = API_BASE_URL.replace(/\/$/, '');
	const url = new URL(`${base}${path}`, typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
	for (const [k, v] of Object.entries(query ?? {})) {
		if (Array.isArray(v)) for (const item of v) url.searchParams.append(k, item);
		else if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
	}
	return url;
}

const isLive = (path: string) => LIVE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));

// One refresh at a time: parallel 401s all wait for the same POST /auth/refresh.
let refreshing: Promise<boolean> | null = null;
function refreshSession() {
	refreshing ??= fetch(buildUrl(ENDPOINTS.refresh), { method: 'POST', credentials: 'include' })
		.then((res) => res.ok)
		.catch(() => false)
		.finally(() => (refreshing = null));
	return refreshing;
}

function redirectToLogin() {
	if (!browser || window.location.pathname === '/login') return;
	const next = window.location.pathname + window.location.search;
	// A full page load also drops every cached query from the old session.
	window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}

/** fetch with the session cookie and the selected project; a 401 refreshes the session once and retries. */
async function fetchWithSession(method: Method, path: string, opts: RequestOptions): Promise<Response> {
	const headers: Record<string, string> = {};
	// FormData (file uploads) sets its own multipart Content-Type.
	const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
	if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
	// The whole app is one company. Only the Projects module reads the project picked in its dropdown.
	if (ui.projectId) headers['X-Project'] = ui.projectId;
	const send = () =>
		fetch(buildUrl(path, opts.query), {
			method,
			signal: opts.signal,
			credentials: 'include',
			headers,
			body: isForm ? (opts.body as FormData) : opts.body !== undefined ? JSON.stringify(opts.body) : undefined
		});

	let res = await send();
	if (res.status === 401 && !path.startsWith('/auth/')) {
		if (await refreshSession()) res = await send();
		if (res.status === 401) redirectToLogin();
	}
	return res;
}

/**
 * Single entry point for every API call. Services call this; components never do.
 * When API_MOCK=true (local development only) requests are answered by
 * src/lib/mocks, except paths in LIVE_PREFIXES — the mock module is dynamically
 * imported, so it is dropped from production bundles when the flag is off.
 *
 * Sessions live in httpOnly cookies. A 401 triggers one silent refresh and a retry;
 * if that fails too, the browser goes to /login.
 */
export async function request<T>(method: Method, path: string, opts: RequestOptions = {}): Promise<T> {
	if (API_MOCK && !isLive(path)) {
		const { handleMockRequest } = await import('#lib/mocks/router.ts');
		return handleMockRequest<T>(method, path, opts);
	}

	const res = await fetchWithSession(method, path, opts);
	const text = await res.text();
	const data = text ? JSON.parse(text) : undefined;
	if (!res.ok) {
		throw new ApiError((data as { message?: string })?.message ?? res.statusText, res.status, data);
	}
	return data as T;
}

/** Save a file the API sends (e.g. an Excel export), named as the API suggests or `fallbackName`. */
export async function download(path: string, query: Query | undefined, fallbackName: string): Promise<void> {
	const res = await fetchWithSession('GET', path, { query });
	if (!res.ok) {
		const data = await res.json().catch(() => undefined);
		throw new ApiError((data as { message?: string })?.message ?? res.statusText, res.status, data);
	}
	const disposition = res.headers.get('Content-Disposition') ?? '';
	const match = /filename\*=UTF-8''([^;]+)/i.exec(disposition) ?? /filename="?([^";]+)"?/i.exec(disposition);
	const url = URL.createObjectURL(await res.blob());
	const link = Object.assign(document.createElement('a'), { href: url, download: match ? decodeURIComponent(match[1]) : fallbackName });
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const http = {
	get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>('GET', path, { query, signal }),
	post: <T>(path: string, body?: unknown, query?: Query) => request<T>('POST', path, { body, query }),
	put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
	patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
	delete: <T>(path: string) => request<T>('DELETE', path),
	download
};
