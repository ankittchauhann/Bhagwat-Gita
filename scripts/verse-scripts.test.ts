import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ChapterFile, ScriptChapterFile } from "../src/lib/gitaData";
import { scriptDigits } from "../src/lib/verseScripts";
import {
	scriptChapterFile,
	toScript,
	validateScriptFile,
} from "./verse-scripts";

const LINE = "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।";

describe("toScript", () => {
	it.each([
		["bengali", "কর্মণ্যেবাধিকারস্তে মা ফলেষু কদাচন।"],
		["assamese", "কৰ্মণ্যেৱাধিকাৰস্তে মা ফলেষু কদাচন।"],
		["gujarati", "કર્મણ્યેવાધિકારસ્તે મા ફલેષુ કદાચન।"],
		["kannada", "ಕರ್ಮಣ್ಯೇವಾಧಿಕಾರಸ್ತೇ ಮಾ ಫಲೇಷು ಕದಾಚನ।"],
		["malayalam", "കർമണ്യേവാധികാരസ്തേ മാ ഫലേഷു കദാചന।"],
		["odia", "କର୍ମଣ୍ୟେବାଧିକାରସ୍ତେ ମା ଫଲେଷୁ କଦାଚନ।"],
		["tamil", "கர்மண்யேவாதி⁴காரஸ்தே மா பலே²ஷு கதா³சந।"],
		["telugu", "కర్మణ్యేవాధికారస్తే మా ఫలేషు కదాచన।"],
	] as const)("writes 2.47 in %s", (script, expected) => {
		expect(toScript(LINE, script)).toBe(expected);
	});

	it("follows Odia printing: ୟ for ya, ୱ after a consonant, ବ elsewhere", () => {
		expect(toScript("दृष्ट्वा युयुत्सवः", "odia")).toBe("ଦୃଷ୍ଟ୍ୱା ୟୁୟୁତ୍ସବଃ");
	});

	it("follows modern Malayalam: chillu letters at word ends", () => {
		expect(toScript("भगवान् उवाच", "malayalam")).toBe("ഭഗവാൻ ഉവാച");
	});

	it("reads the source's ृ plus nukta as the long vowel ॄ", () => {
		expect(toScript("पितृ़न्", "bengali")).toBe("পিতৄন্");
	});

	it("keeps the danda in Tamil instead of a full stop", () => {
		expect(toScript("धर्मक्षेत्रे।", "tamil")).toMatch(/।$/);
	});
});

describe("scriptDigits", () => {
	it("writes a verse number in the script's own digits", () => {
		expect(scriptDigits(47, "bengali")).toBe("৪৭");
		expect(scriptDigits(18, "tamil")).toBe("௧௮");
	});
});

describe("validateScriptFile", () => {
	const source = JSON.parse(
		readFileSync("public/data/v2/chapter/2.json", "utf8"),
	) as ChapterFile;

	it("accepts a converted chapter", () => {
		expect(
			validateScriptFile(scriptChapterFile(source, "telugu"), source),
		).toEqual([]);
	});

	it("reports Devanagari the converter could not write and a lost line", () => {
		const file: ScriptChapterFile = scriptChapterFile(source, "telugu");
		file.verses[0] = { ...file.verses[0], lines: ["षष"] };
		expect(validateScriptFile(file, source)).toEqual([
			"telugu 2.1: line count differs from the Sanskrit",
			'telugu 2.1: Devanagari left in "षष"',
			'telugu 2.1: characters outside the script in "षष"',
		]);
	});
});
