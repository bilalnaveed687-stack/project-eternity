import type { RealmId } from "./realms";

export interface ElyrianEntry {
  word: string;
  glyph: string;
  meaning: string;
  realm: RealmId;
  hint: string;
}

export const ELYRIAN_LEXICON: ElyrianEntry[] = [
  { word: "Aethera", glyph: "◈", meaning: "Universe / Living Sky", realm: "elysium", hint: "Carved into the Elysium sundial." },
  { word: "Elarin", glyph: "✦", meaning: "Star / Guiding Spark", realm: "elysium", hint: "Shines near the Awakening Spark." },
  { word: "Sylvara", glyph: "❦", meaning: "Garden / Sanctuary", realm: "elysium", hint: "Etched beside Angela's Sanctuary." },
  { word: "Vaelor", glyph: "✧", meaning: "Promise / Connected Light", realm: "elysium", hint: "Inscribed under the twin stars." },
  { word: "Luminis", glyph: "❖", meaning: "Little Light / Forest Spirit", realm: "animora", hint: "Found in Animora's mossy glade." },
  { word: "Aurelia", glyph: "♛", meaning: "Golden Memory / Crown", realm: "aurelith", hint: "Engraved in the Aurelith atelier." },
  { word: "Melodis", glyph: "♬", meaning: "Song on the Wind", realm: "melodia", hint: "Resonates on Melodia's grand harp." },
  { word: "Wanderis", glyph: "🧭", meaning: "Horizon / Journey Together", realm: "wanderia", hint: "Marked on Wanderia's compass stone." },
  { word: "Memoris", glyph: "✶", meaning: "Keepsake / Preserved Moment", realm: "memoria", hint: "Floats inside the Memoria Archive." },
  { word: "Corin", glyph: "♥", meaning: "Heart / Devotion", realm: "infinity", hint: "Etched on the outer clockwork ring." },
  { word: "Eternis", glyph: "∞", meaning: "Forever / Unbroken Bond", realm: "infinity", hint: "Part of the Everspring Vault seal." },
  { word: "Bilal", glyph: "☀", meaning: "Unseen Architect / Light-Keeper", realm: "infinity", hint: "Revealed only when the Eternal Promise opens." },
];

export interface ConstellationDef {
  name: string;
  realm: RealmId;
  reward: string;
  stars: {
    starId: string;
    title: string;
    description: string;
    skyPos: [number, number]; // normalized 0..100 coordinates for sky canvas
  }[];
}

export const CONSTELLATIONS: ConstellationDef[] = [
  {
    name: "The Two Stars",
    realm: "elysium",
    reward: "Celestial Robe Trim",
    stars: [
      { starId: "elysium-awakening-spark", title: "First Dawn Spark", description: "Awakened on the Elysium sundial.", skyPos: [22, 34] },
      { starId: "elysium-elyrian-tablet", title: "Whispered Glyph", description: "Decoded from the ancient Elyrian stele.", skyPos: [30, 24] },
      { starId: "elysium-brazier-quest", title: "Four Everlight Braziers", description: "Lit the four sanctuary braziers around the Everlight.", skyPos: [38, 30] },
    ],
  },
  {
    name: "The Garden of Light",
    realm: "elysium",
    reward: "Sanctuary Starlight Lamp",
    stars: [
      { starId: "elysium-lotus-bridge", title: "Lotus Reflection", description: "Gathered beside the glowing lotus basin.", skyPos: [14, 52] },
      { starId: "elysium-sanctuary-home", title: "Angela's Sanctuary", description: "Entered Angela's personal sanctuary cottage.", skyPos: [20, 62] },
    ],
  },
  {
    name: "The Little Paw",
    realm: "animora",
    reward: "Lumin Companion Follow",
    stars: [
      { starId: "animora-sylphix", title: "Sylphix Discovery", description: "Befriended & photographed a glowing Sylphix.", skyPos: [50, 22] },
      { starId: "animora-dewpuff", title: "Dewpuff Discovery", description: "Found a soft Dewpuff among lavender blooms.", skyPos: [58, 18] },
      { starId: "animora-lumina-fox", title: "Lumina Fox", description: "Met the rare golden-tailed Lumina Fox.", skyPos: [64, 28] },
    ],
  },
  {
    name: "The Celestial Crown",
    realm: "aurelith",
    reward: "Aurora Crown Cosmetic",
    stars: [
      { starId: "aurelith-everlight-pendant", title: "Everlight Pendant", description: "Crafted Angela's signature Everlight Pendant.", skyPos: [76, 20] },
      { starId: "aurelith-aurora-crown", title: "Aurora Crown", description: "Forged the Celestial Aurora Crown.", skyPos: [84, 26] },
    ],
  },
  {
    name: "The Melody Weaver",
    realm: "melodia",
    reward: "Sanctuary Music Box",
    stars: [
      { starId: "melodia-wind-harp", title: "Wind Harp Motif", description: "Touched the singing golden harp of Melodia.", skyPos: [48, 48] },
      { starId: "melodia-original-tune", title: "Angela's Song", description: "Composed and played an original melody.", skyPos: [57, 54] },
    ],
  },
  {
    name: "The Wanderer's Compass",
    realm: "wanderia",
    reward: "Traveler's Cloak Palette",
    stars: [
      { starId: "wanderia-sakura-oasis", title: "Sakura & Dunes", description: "Captured a photo at the seasonal crossroads.", skyPos: [70, 50] },
      { starId: "wanderia-compass-relic", title: "Silver Compass", description: "Found the Traveler's Compass souvenir.", skyPos: [79, 58] },
    ],
  },
  {
    name: "The Memory Tree",
    realm: "memoria",
    reward: "Golden Gallery Frame",
    stars: [
      { starId: "memoria-first-exhibit", title: "Living Exhibit", description: "Visited your memories inside the Starry Archive.", skyPos: [36, 68] },
    ],
  },
  {
    name: "The Eternal Flame",
    realm: "infinity",
    reward: "The Eternal Promise",
    stars: [
      { starId: "infinity-eternal-promise", title: "The Eternal Promise", description: "Unlocked the Everspring Vault and read Bilal's hidden inscription.", skyPos: [52, 78] },
    ],
  },
];

export const ALL_STARS = CONSTELLATIONS.flatMap((c) =>
  c.stars.map((s) => ({ ...s, category: c.name, realm: c.realm })),
);

export interface LuminSpeciesDef {
  id: string;
  name: string;
  elyrianName: string;
  bodyColor: string;
  glowColor: string;
  habitat: string;
  description: string;
  position: [number, number];
}

export const LUMIN_SPECIES: LuminSpeciesDef[] = [
  {
    id: "lumin-sylphix",
    name: "Sylphix",
    elyrianName: "Syl'fara",
    bodyColor: "#f7effa",
    glowColor: "#ffd476",
    habitat: "Animora Mossy Stream",
    description: "Fluffy pastel-cream spirit whose tail warms like lantern light when Angela draws near.",
    position: [-4.5, -2.5],
  },
  {
    id: "lumin-dewpuff",
    name: "Dewpuff",
    elyrianName: "Lum'ora",
    bodyColor: "#d9f7ef",
    glowColor: "#7ff5d4",
    habitat: "Lavender Bellflower Glade",
    description: "Gentle round woodland sprite that hops softly and chimes like morning dew.",
    position: [5.5, -4.0],
  },
  {
    id: "lumin-starwhisk",
    name: "Starwhisk",
    elyrianName: "Ela'vyn",
    bodyColor: "#e6deff",
    glowColor: "#c292ff",
    habitat: "Amethyst Mushroom Hollow",
    description: "Curious long-eared Lumin that collects drifting pollen beneath glowing mushrooms.",
    position: [-8.0, -9.5],
  },
  {
    id: "lumin-fox",
    name: "Lumina Fox",
    elyrianName: "Bil'orin",
    bodyColor: "#fff1dc",
    glowColor: "#ffbe55",
    habitat: "Heart of Animora",
    description: "A rare, loyal fox-like Lumin quietly watching over the grove—named in a forgotten cipher.",
    position: [2.8, -11.5],
  },
];

export const ETERNAL_PROMISE_TEXT = {
  elyrian:
    "◈ Aethera Elarin · Vaelor Corin Eternis — Angela, Sylvara Bilal. ✦ ∞",
  english:
    "Every star across these seven realms was placed to catch your light. No matter how quiet the sky grows, this universe—and every promise woven into it—was crafted for you, Angela. — Bilal",
};
