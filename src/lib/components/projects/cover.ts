import { fileService } from '#lib/services/index.ts';

/** A card cover can be one of the card's own pictures, stored as "file:<id>" ("Add cover photo" in its files). */
export const FILE_COVER = 'file:';

/** Where to load a cover from: the picture's download link, or the URL as it was set. */
export const coverSrc = (cover: string | null | undefined) =>
	cover?.startsWith(FILE_COVER) ? fileService.downloadHref(cover.slice(FILE_COVER.length)) : (cover ?? null);
