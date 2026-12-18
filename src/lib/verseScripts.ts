export const VERSE_SCRIPTS = [
	"bengali",
	"assamese",
	"gujarati",
	"kannada",
	"malayalam",
	"odia",
	"tamil",
	"telugu",
] as const;
export type VerseScript = (typeof VERSE_SCRIPTS)[number];

export interface VerseScriptInfo {
	code: VerseScript;
	name: string;
	nativeName: string;
	// BCP 47 tag for Sanskrit written in this script, for the lang attribute.
	lang: string;
	zeroDigit: number;
}

export const SCRIPTS: Record<VerseScript, VerseScriptInfo> = {
	bengali: {
		code: "bengali",
		name: "Bengali",
		nativeName: "বাংলা",
		lang: "sa-Beng",
		zeroDigit: 0x09e6,
	},
	assamese: {
		code: "assamese",
		name: "Assamese",
		nativeName: "অসমীয়া",
		lang: "sa-Beng",
		zeroDigit: 0x09e6,
	},
	gujarati: {
		code: "gujarati",
		name: "Gujarati",
		nativeName: "ગુજરાતી",
		lang: "sa-Gujr",
		zeroDigit: 0x0ae6,
	},
	kannada: {
		code: "kannada",
		name: "Kannada",
		nativeName: "ಕನ್ನಡ",
		lang: "sa-Knda",
		zeroDigit: 0x0ce6,
	},
	malayalam: {
		code: "malayalam",
		name: "Malayalam",
		nativeName: "മലയാളം",
		lang: "sa-Mlym",
		zeroDigit: 0x0d66,
	},
	odia: {
		code: "odia",
		name: "Odia",
		nativeName: "ଓଡ଼ିଆ",
		lang: "sa-Orya",
		zeroDigit: 0x0b66,
	},
	tamil: {
		code: "tamil",
		name: "Tamil",
		nativeName: "தமிழ்",
		lang: "sa-Taml",
		zeroDigit: 0x0be6,
	},
	telugu: {
		code: "telugu",
		name: "Telugu",
		nativeName: "తెలుగు",
		lang: "sa-Telu",
		zeroDigit: 0x0c66,
	},
};

export function isVerseScript(value: unknown): value is VerseScript {
	return (VERSE_SCRIPTS as readonly unknown[]).includes(value);
}

export function scriptDigits(value: number, script: VerseScript) {
	const zero = SCRIPTS[script].zeroDigit;
	return String(value).replace(/\d/g, (digit) =>
		String.fromCodePoint(zero + Number(digit)),
	);
}
