import type { RealmId } from "./realms";

export interface QuestStepDef {
  id: string;
  label: string;
  check: (ctx: QuestProgressContext) => boolean;
}

export interface QuestDef {
  id: string;
  chapter: string;
  title: string;
  realm: RealmId;
  giver: string;
  giverLine: string;
  steps: QuestStepDef[];
}

export interface QuestProgressContext {
  stars: Set<string>;
  words: Set<string>;
  creatures: Set<string>;
  crafted: Set<string>;
  photosCount: number;
  melodiesCount: number;
}

export const STORY_QUESTS: QuestDef[] = [
  {
    id: "q1-elysium",
    chapter: "Chapter I",
    title: "Awakening the Everlight",
    realm: "elysium",
    giver: "The Elder beneath the Everlight",
    giverLine:
      "Welcome home, Child of Light. Touch the First Dawn Spark and decipher the ancient stele to rekindle the pathways.",
    steps: [
      { id: "s1", label: "Awaken the First Dawn Spark on the Sanctuary Dais", check: (c) => c.stars.has("elysium-awakening-spark") },
      { id: "s2", label: "Decode the Elyrian word 'Aethera' at the Stone Stele", check: (c) => c.words.has("Aethera") },
      { id: "s3", label: "Gather the Lotus Reflection beside the glowing pool", check: (c) => c.stars.has("elysium-lotus-bridge") },
    ],
  },
  {
    id: "q2-animora",
    chapter: "Chapter II",
    title: "Whispers of Animora",
    realm: "animora",
    giver: "Grove Keeper's Note",
    giverLine:
      "In Animora, every small creature carries a piece of forgotten starlight. Greet the Lumins gently and capture a memory.",
    steps: [
      { id: "s1", label: "Discover & document Sylphix in Animora", check: (c) => c.creatures.has("lumin-sylphix") },
      { id: "s2", label: "Discover & document Dewpuff among the blooms", check: (c) => c.creatures.has("lumin-dewpuff") },
      { id: "s3", label: "Snap at least 1 photo in Photo Mode (P / Snap / Thumbs Up)", check: (c) => c.photosCount >= 1 },
    ],
  },
  {
    id: "q3-aurelith",
    chapter: "Chapter III",
    title: "The Celestial Atelier",
    realm: "aurelith",
    giver: "The Old Jeweler of Aurelith",
    giverLine:
      "Bring starlight into form, Angela. Forge the Everlight Pendant at the sapphire atelier and wear it beneath the stars.",
    steps: [
      { id: "s1", label: "Craft the Everlight Pendant in Aurelith Atelier", check: (c) => c.crafted.has("everlight-pendant") },
      { id: "s2", label: "Decode 'Aurelia' in the crystal caverns", check: (c) => c.words.has("Aurelia") },
    ],
  },
  {
    id: "q4-melodia-wanderia",
    chapter: "Chapter IV",
    title: "Songs & Distant Horizons",
    realm: "melodia",
    giver: "The Wind Conductor",
    giverLine:
      "Play your own melody on the Wind Harp of Melodia, then follow the Silver Compass across Wanderia's seasons.",
    steps: [
      { id: "s1", label: "Compose and save an original melody in Melodia", check: (c) => c.melodiesCount >= 1 },
      { id: "s2", label: "Claim the Silver Compass relic in Wanderia", check: (c) => c.stars.has("wanderia-compass-relic") },
    ],
  },
  {
    id: "q5-eternal-promise",
    chapter: "Chapter V",
    title: "The Eternal Promise",
    realm: "infinity",
    giver: "An Unseen Inscription",
    giverLine:
      "Beyond Memoria's starry archive lies the Everspring Clockwork Vault—waiting for the one person this universe was made for.",
    steps: [
      { id: "s1", label: "Honor the Living Exhibit in Memoria", check: (c) => c.stars.has("memoria-first-exhibit") },
      { id: "s2", label: "Unseal the Everspring Vault in Infinity", check: (c) => c.stars.has("infinity-eternal-promise") },
    ],
  },
];

export function getActiveQuest(ctx: QuestProgressContext): QuestDef {
  return (
    STORY_QUESTS.find((q) => q.steps.some((step) => !step.check(ctx))) ??
    STORY_QUESTS[STORY_QUESTS.length - 1]
  );
}
