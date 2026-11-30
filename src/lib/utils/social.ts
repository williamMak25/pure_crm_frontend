/**
 * Social media links on leads and pipeline cards.
 *
 * The saved URL is always kept as entered (after adding a missing "https://"). For Facebook and
 * Instagram pages we also offer Meta Business Suite: a plain profile URL cannot be turned into a
 * Business Suite deep link (that needs the page's asset id), so we open the Business Suite inbox,
 * where conversations with that page or person are handled. Links that already point at
 * business.facebook.com are Business Suite links and open as they are.
 */

/** Same rule as the API: http(s), a dotted host, no spaces. */
const URL_PATTERN = /^https?:\/\/[^\s/?#]+\.[^\s/?#]+[^\s]*$/i;
const MAX_LENGTH = 300;

export const META_BUSINESS_SUITE_INBOX = 'https://business.facebook.com/latest/inbox/all';

export type SocialPlatform = 'facebook' | 'instagram' | 'messenger' | 'whatsapp' | 'tiktok' | 'linkedin' | 'x' | 'youtube' | 'telegram' | 'other';

const HOSTS: [RegExp, SocialPlatform, string][] = [
	[/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'facebook', 'Facebook'],
	[/(^|\.)instagram\.com$/, 'instagram', 'Instagram'],
	[/(^|\.)(messenger\.com|m\.me)$/, 'messenger', 'Messenger'],
	[/(^|\.)(wa\.me|whatsapp\.com)$/, 'whatsapp', 'WhatsApp'],
	[/(^|\.)tiktok\.com$/, 'tiktok', 'TikTok'],
	[/(^|\.)linkedin\.com$/, 'linkedin', 'LinkedIn'],
	[/(^|\.)(x\.com|twitter\.com)$/, 'x', 'X'],
	[/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube', 'YouTube'],
	[/(^|\.)(t\.me|telegram\.me)$/, 'telegram', 'Telegram']
];

/** Trim and add "https://" when the scheme is missing ("facebook.com/page" → "https://facebook.com/page"). */
export function normalizeSocialLink(raw: string): string {
	const value = raw.trim();
	if (!value) return '';
	return /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value.replace(/^\/+/, '')}`;
}

/** Error message for a (normalised) link, or '' when it is fine or empty. */
export function socialLinkError(value: string): string {
	if (!value) return '';
	if (value.length > MAX_LENGTH) return `Keep the link under ${MAX_LENGTH} characters`;
	if (!URL_PATTERN.test(value)) return 'Enter a full link, e.g. https://www.facebook.com/page';
	try {
		new URL(value);
	} catch {
		return 'Enter a full link, e.g. https://www.facebook.com/page';
	}
	return '';
}

export interface SocialLinkInfo {
	href: string;
	platform: SocialPlatform;
	/** "Facebook", "Instagram"… or the host name. */
	label: string;
	/** Host and path without "https://www.", for display. */
	display: string;
	/** Where "Open in Meta Business Suite" goes, for Facebook / Instagram / Messenger links. */
	businessSuiteHref: string | null;
	isBusinessSuite: boolean;
}

/** Parse a saved link. Returns null for anything that is not a valid http(s) URL (never rendered as a link). */
export function socialLinkInfo(value: string | null | undefined): SocialLinkInfo | null {
	if (!value || socialLinkError(value)) return null;
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	const host = url.hostname.toLowerCase().replace(/^www\./, '');
	const isBusinessSuite = host === 'business.facebook.com';
	const match = HOSTS.find(([pattern]) => pattern.test(host));
	const platform = match?.[1] ?? 'other';
	const meta = platform === 'facebook' || platform === 'instagram' || platform === 'messenger';
	const path = `${url.pathname}${url.search}`.replace(/\/$/, '');
	return {
		href: url.href,
		platform,
		label: isBusinessSuite ? 'Meta Business Suite' : (match?.[2] ?? host),
		display: `${host}${path}`,
		businessSuiteHref: isBusinessSuite ? url.href : meta ? META_BUSINESS_SUITE_INBOX : null,
		isBusinessSuite
	};
}
