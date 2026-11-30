import { SITE_TITLE, SITE_URL } from "./site";

// Link-preview cards rendered by scripts/og-images.ts.
export const DEFAULT_SHARE_IMAGE = `${SITE_URL}/og/default.png`;

export function chapterShareImage(chapterNumber: number) {
	return `${SITE_URL}/og/chapter-${chapterNumber}.png`;
}

export function pageHead({
	title,
	description,
	path,
	image = DEFAULT_SHARE_IMAGE,
}: {
	title: string;
	description: string;
	path: string;
	image?: string;
}) {
	const url = `${SITE_URL}${path}`;
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:type", content: "website" },
			{ property: "og:url", content: url },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:image", content: image },
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:title", content: title },
			{ name: "twitter:description", content: description },
			{ name: "twitter:image", content: image },
		],
		links: [{ rel: "canonical", href: url }],
	};
}

export const NOT_FOUND_HEAD = {
	meta: [
		{ title: `Page not found · ${SITE_TITLE}` },
		{ name: "robots", content: "noindex" },
	],
};
