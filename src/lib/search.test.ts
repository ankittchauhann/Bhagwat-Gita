import { readFileSync } from "node:fs";
import MiniSearch from "minisearch";
import { describe, expect, it } from "vitest";
import type { ChaptersIndex, SearchFile } from "./gitaData";
import {
	INDEX_OPTIONS,
	type SearchDocument,
	asciiDigits,
	highlight,
	normalizeTerm,
	parseReference,
	queryOptions,
	scriptOf,
	searchDocuments,
	toDevanagari,
	verseResult,
} from "./search";

const { chapters } = JSON.parse(
	readFileSync("public/data/v2/chapters.json", "utf8"),
) as ChaptersIndex;

function file(script: "latin" | "devanagari" | "tamil" | "gujarati") {
	return JSON.parse(
		readFileSync(`public/data/v2/search/${script}.json`, "utf8"),
	) as SearchFile;
}

function index(searchFile: SearchFile) {
	const miniSearch = new MiniSearch<SearchDocument>(INDEX_OPTIONS);
	miniSearch.addAll(searchDocuments(searchFile));
	return miniSearch;
}

describe("parseReference", () => {
	it.each([
		["2.47", { chapter: 2, verse: 47 }],
		["2:47", { chapter: 2, verse: 47 }],
		["2 47", { chapter: 2, verse: 47 }],
		["2,47", { chapter: 2, verse: 47 }],
		["ch 2 v 47", { chapter: 2, verse: 47 }],
		["Chapter 2 verse 47", { chapter: 2, verse: 47 }],
		["ch2v47", { chapter: 2, verse: 47 }],
		["BG 2.47", { chapter: 2, verse: 47 }],
		["Bhagavad Gita 18.66.", { chapter: 18, verse: 66 }],
		["२.४७", { chapter: 2, verse: 47 }],
		["chapter 13", { chapter: 13, verse: null }],
		["7", { chapter: 7, verse: null }],
	])("reads %s", (input, expected) => {
		expect(parseReference(input, chapters)).toEqual(expected);
	});

	it.each(["2.73", "19.1", "0", "2.0", "duty", "2.47 duty", "47"])(
		"rejects %s",
		(input) => {
			expect(parseReference(input, chapters)).toBeNull();
		},
	);
});

describe("text search", () => {
	const latin = file("latin");
	const english = index(latin);

	it("drops Latin diacritics but keeps Devanagari marks", () => {
		expect(normalizeTerm("Karmaṇy")).toBe("karmany");
		expect(normalizeTerm("कर्मण्येवाधिकारस्ते")).toBe("कर्मण्येवाधिकारस्ते");
		expect(scriptOf("duty")).toBe("latin");
		expect(scriptOf("कर्म")).toBe("devanagari");
	});

	it("puts verses with every word first", () => {
		const hits = english.search(
			"action without attachment",
			queryOptions("AND"),
		);
		expect(hits.length).toBeGreaterThan(5);
		expect(hits.slice(0, 5).map((hit) => hit.id)).toContain("3.19");
	});

	it("finds the transliteration without diacritics", () => {
		const hits = english.search("karmany evadhikaras", queryOptions("AND"));
		expect(hits[0]?.id).toBe("2.47");
	});

	it("matches the word still being typed as a prefix", () => {
		const hits = english.search("steady mi", queryOptions("AND"));
		expect(hits.length).toBeGreaterThan(0);
	});

	it("searches the Sanskrit and Hindi in Devanagari", () => {
		const devanagari = index(file("devanagari"));
		const hits = devanagari.search("कर्मण्येवाधिकारस्ते", queryOptions("AND"));
		expect(hits[0]?.id).toBe("2.47");
	});

	it("shows the translation that matches most, highlighting the matched words", () => {
		const [hit] = english.search("fruits inaction", queryOptions("AND"));
		const result = verseResult(
			latin,
			{ id: hit.id, terms: hit.terms },
			null,
			"Transliteration",
		);
		expect(result).toMatchObject({ chapter: 2, verse: 47, speaker: "krishna" });
		expect(
			result?.segments.filter((segment) => segment.match).map((s) => s.text),
		).toEqual(expect.arrayContaining(["fruits", "inaction"]));
	});

	it("prefers the reader's own translator when matches tie", () => {
		const author = latin.authors[2];
		const result = verseResult(
			latin,
			{ id: "2.47", terms: [] },
			author.id,
			"Transliteration",
		);
		expect(result?.source).toBe(author.name);
	});
});

describe("highlight", () => {
	it("marks whole words and keeps the rest of the text in runs", () => {
		expect(highlight("Act, without attachment.", new Set(["without"]))).toEqual(
			[
				{ text: "Act, ", match: false },
				{ text: "without", match: true },
				{ text: " attachment.", match: false },
			],
		);
		expect(
			highlight("saṅgo ’stvakarmaṇi", new Set(["sango"])).map((s) => s.match),
		).toEqual([true, false]);
	});
});

describe("searching in Indian scripts", () => {
	it("routes a query by its script", () => {
		expect(scriptOf("தொழில்")).toBe("tamil");
		expect(scriptOf("કર્મને")).toBe("gujarati");
		expect(scriptOf("কর্মণ্যেবাধিকারস্তে")).toBe("devanagari");
		expect(scriptOf("ಕರ್ಮಣ್ಯೇವಾಧಿಕಾರಸ್ತೇ")).toBe("devanagari");
		expect(scriptOf("duty")).toBe("latin");
	});

	it.each([
		["Kannada", "ಕರ್ಮಣ್ಯೇವಾಧಿಕಾರಸ್ತೇ"],
		["Telugu", "కర్మణ్యేవాధికారస్తే"],
		["Odia", "କର୍ମଣ୍ୟେବାଧିକାରସ୍ତେ"],
		["Bengali", "কর্মণ্যেবাধিকারস্তে"],
	])("reads Sanskrit typed in %s as Devanagari", (_script, query) => {
		const converted = toDevanagari(query);
		expect(converted.replace("ब", "व")).toBe("कर्मण्येवाधिकारस्ते");
		const hits = index(file("devanagari")).search(
			converted,
			queryOptions("AND"),
		);
		expect(hits.map((hit) => hit.id)).toContain("2.47");
	});

	it("reads verse numbers in every script's digits", () => {
		expect(asciiDigits("௨.௪௭ ૨.૪૭ ২.৪৭ ౨.౪౭ २.४७")).toBe(
			"2.47 2.47 2.47 2.47 2.47",
		);
		expect(parseReference("૧૮.૬૬", chapters)).toEqual({
			chapter: 18,
			verse: 66,
		});
		expect(parseReference("௨ ௪௭", chapters)).toEqual({ chapter: 2, verse: 47 });
	});

	it("finds Bharati's Tamil and Gandhi's Gujarati", () => {
		const tamil = index(file("tamil")).search(
			"தொழில் செய்யத்தான்",
			queryOptions("AND"),
		);
		expect(tamil.map((hit) => hit.id)).toContain("2.47");
		const gujarati = index(file("gujarati")).search(
			"કર્મને વિશે જ તને અધિકાર",
			queryOptions("AND"),
		);
		expect(gujarati[0]?.id).toBe("2.47");
	});

	it("finds Sanskrit in Tamil script typed without the superscript marks", () => {
		expect(normalizeTerm("கர்மண்யேவாதி⁴காரஸ்தே")).toBe(
			normalizeTerm("கர்மண்யேவாதிகாரஸ்தே"),
		);
		const hits = index(file("tamil")).search("கர்மண்யேவாதிகாரஸ்தே", {
			...queryOptions("AND"),
		});
		expect(hits.map((hit) => hit.id)).toContain("2.47");
	});
});
