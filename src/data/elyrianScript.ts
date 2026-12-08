/**
 * Elyrian Conlang — Project Eternity Production Bible Section 6.
 * 30 unique flowing calligraphic characters (26 base + 4 celestial ligatures: ae, el, sh, th)
 * inspired by Arabic & Elvish script, with vowel-rich phonology and SOV grammar.
 */

export interface ElyrianGlyphDef {
  token: string;
  ipa: string;
  name: string;
  path: string; // SVG path in 0 0 32 40 viewBox
  dot?: [number, number];
}

export const ELYRIAN_ALPHABET: ElyrianGlyphDef[] = [
  // 4 Sacred Celestial Ligatures (checked first during tokenization)
  { token: "ae", ipa: "/eɪ/", name: "Aeth", path: "M5 28 C10 10 22 8 27 20 C22 28 11 26 9 18 M16 6 L16 12", dot: [16, 4] },
  { token: "el", ipa: "/ɛl/", name: "Elar", path: "M8 32 C10 16 14 6 24 8 C19 16 15 24 25 28", dot: [24, 15] },
  { token: "th", ipa: "/θ/", name: "Thyr", path: "M6 22 C12 10 24 12 24 22 C24 30 12 32 10 24 M16 8 L16 34" },
  { token: "sh", ipa: "/ʃ/", name: "Shai", path: "M5 24 C10 14 14 28 19 18 C22 12 26 24 28 18", dot: [16, 9] },

  // 26 Flowing Calligraphic Characters
  { token: "a", ipa: "/a/", name: "Al", path: "M7 30 C11 14 18 10 24 28 M12 22 C16 20 20 20 23 22", dot: [16, 8] },
  { token: "b", ipa: "/b/", name: "Bel", path: "M9 8 L9 30 C18 30 25 24 23 18 C21 13 13 15 9 18", dot: [16, 35] },
  { token: "c", ipa: "/k/", name: "Cor", path: "M24 12 C14 10 8 18 10 26 C12 31 20 31 25 26" },
  { token: "d", ipa: "/d/", name: "Dal", path: "M10 12 C22 10 26 22 18 28 C14 31 9 28 9 22", dot: [24, 10] },
  { token: "e", ipa: "/ɛ/", name: "Eri", path: "M8 22 C16 18 24 14 22 10 C16 8 9 16 11 26 C13 31 22 30 26 26" },
  { token: "f", ipa: "/f/", name: "Fae", path: "M22 8 C14 8 12 16 12 32 M8 19 C14 18 20 18 24 17", dot: [22, 13] },
  { token: "g", ipa: "/ɡ/", name: "Gal", path: "M22 12 C12 10 8 19 14 24 C20 28 24 22 22 32 C20 36 12 36 9 33" },
  { token: "h", ipa: "/h/", name: "Hal", path: "M9 8 C9 18 9 26 9 32 M9 20 C16 14 23 16 23 28" },
  { token: "i", ipa: "/i/", name: "Ila", path: "M16 14 C14 20 15 27 18 32", dot: [16, 8] },
  { token: "j", ipa: "/ʒ/", name: "Jyn", path: "M18 12 C18 22 18 32 10 34", dot: [18, 6] },
  { token: "k", ipa: "/k/", name: "Kyr", path: "M9 8 L9 32 M23 12 C16 18 12 20 9 21 M14 19 C18 24 22 28 25 31" },
  { token: "l", ipa: "/l/", name: "Lum", path: "M12 7 C11 18 12 29 24 30" },
  { token: "m", ipa: "/m/", name: "Mel", path: "M6 28 C8 14 13 14 16 24 C19 14 24 14 26 28" },
  { token: "n", ipa: "/n/", name: "Nyr", path: "M8 28 C10 14 21 14 24 28", dot: [16, 10] },
  { token: "o", ipa: "/o/", name: "Ora", path: "M16 11 C8 13 7 26 16 29 C25 26 24 13 16 11 Z" },
  { token: "p", ipa: "/p/", name: "Pel", path: "M10 34 L10 12 C20 10 25 16 22 22 C19 26 13 25 10 23" },
  { token: "q", ipa: "/kw/", name: "Qel", path: "M22 34 L22 12 C12 10 7 16 10 22 C13 26 19 25 22 23", dot: [16, 7] },
  { token: "r", ipa: "/ɾ/", name: "Ryn", path: "M10 30 C11 18 15 11 24 13" },
  { token: "s", ipa: "/s/", name: "Syl", path: "M23 11 C13 10 9 16 16 20 C23 24 21 31 9 30" },
  { token: "t", ipa: "/t/", name: "Tal", path: "M16 8 C15 18 15 28 22 31 M8 15 C14 14 20 14 25 15" },
  { token: "u", ipa: "/u/", name: "Ula", path: "M8 14 C8 28 22 28 24 14" },
  { token: "v", ipa: "/v/", name: "Vae", path: "M7 12 C11 24 15 30 16 32 C18 26 22 18 26 12" },
  { token: "w", ipa: "/w/", name: "Wan", path: "M5 13 C8 28 12 28 16 18 C20 28 24 28 27 13" },
  { token: "x", ipa: "/ks/", name: "Xel", path: "M8 12 C14 18 18 24 24 30 M24 12 C18 18 14 24 8 30" },
  { token: "y", ipa: "/j/", name: "Yra", path: "M8 13 C12 22 18 22 23 13 C20 24 16 32 10 35" },
  { token: "z", ipa: "/z/", name: "Zel", path: "M8 13 L24 13 C18 20 14 24 8 30 L24 30", dot: [16, 8] },
];

const GLYPH_MAP = new Map(ELYRIAN_ALPHABET.map((g) => [g.token, g]));

export function tokenizeElyrian(text: string): (ElyrianGlyphDef | "space")[] {
  const clean = text.toLowerCase();
  const out: (ElyrianGlyphDef | "space")[] = [];
  let i = 0;
  while (i < clean.length) {
    if (clean[i] === " ") {
      out.push("space");
      i += 1;
      continue;
    }
    const pair = clean.slice(i, i + 2);
    const lig = GLYPH_MAP.get(pair);
    if (lig) {
      out.push(lig);
      i += 2;
      continue;
    }
    const single = GLYPH_MAP.get(clean[i]);
    if (single) out.push(single);
    i += 1;
  }
  return out;
}

export const ELYRIAN_GRAMMAR_NOTES = [
  "Phonology: Vowel-rich, lilting consonants; stress falls softly on the penultimate syllable.",
  "Syntax: Subject–Object–Verb (SOV) — e.g. 'Angela Elarin Vaelor' ('Angela the-Star awakens').",
  "Script: 30 flowing calligraphic characters written left-to-right with four sacred ligatures (ae, el, th, sh).",
];
