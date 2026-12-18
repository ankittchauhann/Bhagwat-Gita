import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
	type ChapterInfo,
	type ChaptersIndex,
	DATA_VERSION,
	type LanguageChapterFile,
} from "../src/lib/gitaData";
import { TRANSLATION_LANGUAGES } from "../src/lib/languages";
import {
	gujaratiNumber,
	joinScanPages,
	languageChapterFile,
	parseAnasaktiyogaChapter,
	parseBharatiChapter,
	scanPageBody,
	validateLanguageFile,
} from "./translations";

const chapter = (number: number, versesCount: number): ChapterInfo => ({
	number,
	name: "",
	nameTransliterated: "",
	nameTranslation: "",
	nameMeaning: "",
	summary: "",
	summaryHindi: "",
	versesCount,
});

const page = (body: string) =>
	`<noinclude><pagequality level="3" user="x" /></noinclude>${body}<noinclude>{{સ-મ||૧|}}</noinclude>`;

describe("parseBharatiChapter", () => {
	const wikitext = `{{header
 | title = ஸ்ரீமத் பகவத் கீதை
 | previous = [[../முதல் அத்தியாயம் |முதல்]]
}}
<center>'''இரண்டாம் அத்தியாயம்'''</center>
கண்ணன் உரைக்கின்றான்.

1. முதல் சுலோகம்.

2. நீ *இருமைகளற்று (*நன்மை-தீமை) நில்.

3. கடைசிச் சுலோகம்.

இஃதென் மதம்.

ஸ்ரீமத் பகவத் கீதை நிறைவு பெற்றது.`;

	it("keeps Bharati's opening paragraph as the summary and numbers each verse", () => {
		const parsed = parseBharatiChapter(wikitext);
		expect(parsed.summary).toBe("கண்ணன் உரைக்கின்றான்.");
		expect([...parsed.passages.keys()]).toEqual([1, 2, 3]);
		expect(parsed.passages.get(1)?.text).toBe("முதல் சுலோகம்.");
	});

	it("drops the asterisks that mark a gloss but keeps the gloss", () => {
		expect(parseBharatiChapter(wikitext).passages.get(2)?.text).toBe(
			"நீ இருமைகளற்று (நன்மை-தீமை) நில்.",
		);
	});

	it("joins a paragraph that continues the last verse and leaves out the closing line", () => {
		const parsed = parseBharatiChapter(wikitext);
		expect(parsed.passages.get(3)?.text).toBe("கடைசிச் சுலோகம். இஃதென் மதம்.");
		expect(parsed.leftOut).toEqual(["ஸ்ரீமத் பகவத் கீதை நிறைவு பெற்றது."]);
	});
});

describe("scanPageBody and joinScanPages", () => {
	it("reads verse numbers written as a template, a plain number, a bracketed number or a run", () => {
		const body = scanPageBody(
			page(`પહેલો. {{float right|૧.}}
બીજો ૨.
ત્રીજો (૩)
ચોથો.૪-૫-૬.
સાતમો {{float right|{{float right| ૭.}}`),
		);
		expect(body.split("\n")).toEqual([
			"પહેલો. ⟦1-1⟧",
			"બીજો ⟦2-2⟧",
			"ત્રીજો ⟦3-3⟧",
			"ચોથો.⟦4-6⟧",
			"સાતમો ⟦7-7⟧",
		]);
	});

	it("treats a lone number with a full stop as a verse number and one without as a reading section", () => {
		expect(scanPageBody(page("મહારથી દ્રુપદરાજ,\n૪.\n૨૭")).split("\n")).toEqual([
			"મહારથી દ્રુપદરાજ,",
			"⟦4-4⟧",
		]);
	});

	it("does not read numbers at the end of a note as verse numbers", () => {
		expect(scanPageBody(page("'''નોંધ''': જુઓ ૩-૮."))).toBe("'''નોંધ''': જુઓ ૩-૮.");
	});

	it("continues a paragraph across pages unless the page ends a verse or ends in {{nop}}", () => {
		expect(joinScanPages(["એક વાક્ય", "ચાલુ ⟦1-1⟧", "નવું {{nop}}", "બીજું"])).toBe(
			"એક વાક્ય\nચાલુ ⟦1-1⟧\n\nનવું {{nop}}\n\nબીજું",
		);
	});
});

describe("parseAnasaktiyogaChapter", () => {
	const pages = [
		page(`{{center|<big>'''૨'''</big>}}
{{center|<big>'''સાંખ્યયોગ'''</big>}}

'''મોહને વશ થઈ મનુષ્ય અધર્મને માને છે.'''

<center>'''૩'''</center>

संजय बोल्या :

પહેલો શ્લોક. {{float right|૧.}}

'''નોંધ''': ગાંધીજીની નોંધ.

બીજો અને ત્રીજો શ્લોક. {{float right|૨-૩.}}

ભગવાન હવે બોધ કરે છે.

આરંભનો ભાગ.

બાકીનો ભાગ. {{float right|૪.}}
{{nop}}`),
		page(`બાકીનો ભાગ. {{float right|૪.}}

ક્રમ વિનાનો શ્લોક.`),
	];
	const fixes = [
		{ verse: 4, startsWith: "આરંભનો ભાગ", opening: true as const },
		{ verse: 5, startsWith: "ક્રમ વિનાનો" },
	];

	it("takes the bold paragraphs under the chapter title as the summary", () => {
		expect(parseAnasaktiyogaChapter(pages, fixes).summary).toBe(
			"મોહને વશ થઈ મનુષ્ય અધર્મને માને છે.",
		);
	});

	it("keeps verses, groups verses translated together, and leaves out notes, remarks and speaker lines", () => {
		const parsed = parseAnasaktiyogaChapter(pages, fixes);
		expect(parsed.passages.get(1)).toEqual({ text: "પહેલો શ્લોક." });
		expect(parsed.passages.get(2)).toEqual({
			text: "બીજો અને ત્રીજો શ્લોક.",
			group: [2, 3],
		});
		expect(parsed.leftOut).toContain("નોંધ: ગાંધીજીની નોંધ.");
		expect(parsed.leftOut).toContain("ભગવાન હવે બોધ કરે છે.");
		expect(parsed.leftOut).toContain("संजय बोल्या :");
		expect(
			[...parsed.passages.values()].some((passage) =>
				/બોધ|बोल्या|નોંધ/.test(passage.text),
			),
		).toBe(false);
	});

	it("applies listed fixes: an opening paragraph and an unnumbered verse", () => {
		const parsed = parseAnasaktiyogaChapter(pages, fixes);
		expect(parsed.passages.get(4)?.text).toBe("આરંભનો ભાગ. બાકીનો ભાગ.");
		expect(parsed.passages.get(5)?.text).toBe("ક્રમ વિનાનો શ્લોક.");
	});

	it("skips a verse the transcription repeats at the top of the next page", () => {
		expect(parseAnasaktiyogaChapter(pages, fixes).errors).toEqual([]);
	});

	it("reports a second, different text under the same number", () => {
		const parsed = parseAnasaktiyogaChapter([
			page("એક. {{float right|૧.}}\n\nબીજું. {{float right|૧.}}"),
		]);
		expect(parsed.errors).toEqual(['verse 1 numbered twice: "બીજું.…"']);
	});

	it("splits a verse out of a note line only where a fix says it starts", () => {
		const notePage = page(
			"એક. {{float right|૧.}}\n\nનોંધઃ સમજૂતી. જ્ઞાન ત્રણ પ્રકારનું છે. {{float right|૨.}}",
		);
		expect(parseAnasaktiyogaChapter([notePage]).errors).toEqual([
			'a verse number inside a note: "નોંધઃ સમજૂતી. જ્ઞાન ત્રણ પ્રકારનું છે. ⟦…"',
		]);
		const fixed = parseAnasaktiyogaChapter(
			[notePage],
			[{ verse: 2, startsWith: "જ્ઞાન ત્રણ" }],
		);
		expect(fixed.passages.get(2)?.text).toBe("જ્ઞાન ત્રણ પ્રકારનું છે.");
	});
});

describe("languageChapterFile", () => {
	const passages = (entries: [number, string, [number, number]?][]) => ({
		summary: "",
		leftOut: [],
		errors: [],
		passages: new Map(
			entries.map(([first, text, group]) => [
				first,
				group ? { text, group } : { text },
			]),
		),
	});

	it("shifts the source numbering by an offset, as for Gandhi's chapter 13", () => {
		const { file, errors } = languageChapterFile(
			"gu",
			chapter(13, 3),
			passages([
				[1, "આ શરીર"],
				[2, "બીજો"],
			]),
			1,
		);
		expect(errors).toEqual([]);
		expect(file.verses).toEqual([null, { text: "આ શરીર" }, { text: "બીજો" }]);
	});

	it("merges a verse the translator split between two passages", () => {
		const { file, errors } = languageChapterFile(
			"gu",
			chapter(1, 4),
			passages([
				[1, "પહેલો ભાગ", [1, 3]],
				[3, "બીજો ભાગ", [3, 4]],
			]),
		);
		expect(errors).toEqual([]);
		expect(
			file.verses.every((verse) => verse?.text === "પહેલો ભાગ બીજો ભાગ"),
		).toBe(true);
		expect(file.verses[0]?.group).toEqual([1, 4]);
	});

	it("reports a verse that does not exist", () => {
		expect(
			languageChapterFile("ta", chapter(1, 1), passages([[2, "இல்லை"]])).errors,
		).toEqual(["ta 1.2: no such verse"]);
	});
});

describe("validateLanguageFile", () => {
	const file = (
		overrides: Partial<LanguageChapterFile>,
	): LanguageChapterFile => ({
		language: "ta",
		chapter: 1,
		translator: {
			name: "Subramania Bharati",
			nativeName: "சுப்பிரமணிய பாரதியார்",
		},
		summary: null,
		verses: [{ text: "தமிழ் உரை" }],
		...overrides,
	});

	it("accepts a complete file", () => {
		expect(validateLanguageFile(file({}), chapter(1, 1))).toEqual([]);
	});

	it("reports a missing verse, left-over markup and text in another script", () => {
		expect(
			validateLanguageFile(
				file({
					verses: [null, { text: "தமிழ் ''உரை''" }, { text: "English text" }],
				}),
				chapter(1, 3),
			),
		).toEqual([
			"ta 1.1: no translation",
			"ta 1: markup left in \"தமிழ் ''உரை''…\"",
			'ta 1: not in Tamil script "English text…"',
		]);
	});

	it("allows only the listed untranslated verses", () => {
		const verses = Array.from({ length: 3 }, () => ({ text: "ગુજરાતી" }));
		const gujarati = file({
			language: "gu",
			chapter: 13,
			translator: { name: "Mahatma Gandhi", nativeName: "મહાત્મા ગાંધી" },
			verses: [null, ...verses.slice(1)],
		});
		expect(validateLanguageFile(gujarati, chapter(13, 3))).toEqual([]);
	});
});

describe("gujaratiNumber", () => {
	it("reads Gujarati digits, and a Latin digit typed among them", () => {
		expect(gujaratiNumber("૪૭")).toBe(47);
		expect(gujaratiNumber("2૬")).toBe(26);
	});
});

describe("committed language files", () => {
	const dataDir = `public/data/${DATA_VERSION}`;
	const { chapters } = JSON.parse(
		readFileSync(`${dataDir}/chapters.json`, "utf8"),
	) as ChaptersIndex;

	it.each(TRANSLATION_LANGUAGES)(
		"%s covers every verse of every chapter",
		(language) => {
			let translated = 0;
			for (const info of chapters) {
				const committed = JSON.parse(
					readFileSync(
						`${dataDir}/lang/${language}/${info.number}.json`,
						"utf8",
					),
				) as LanguageChapterFile;
				expect(validateLanguageFile(committed, info)).toEqual([]);
				translated += committed.verses.filter(Boolean).length;
			}
			expect(translated).toBe(language === "gu" ? 700 : 701);
		},
	);

	it("has the translations of 2.47 that readers will recognise", () => {
		const verse = (language: string) =>
			(
				JSON.parse(
					readFileSync(`${dataDir}/lang/${language}/2.json`, "utf8"),
				) as LanguageChapterFile
			).verses[46]?.text;
		expect(verse("ta")).toMatch(/^தொழில் செய்யத்தான் உனக்கு அதிகாரமுண்டு/);
		expect(verse("gu")).toMatch(/^કર્મને વિશે જ તને અધિકાર/);
	});
});
