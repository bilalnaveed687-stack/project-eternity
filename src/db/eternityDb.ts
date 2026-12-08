import Dexie, { type Table } from "dexie";
import type { RealmId } from "../data/realms";

export interface CreatureRecord {
  id: string;
  name: string;
  elyrianName: string;
  realm: RealmId;
  customName?: string;
  discoveredAt: number;
}

export interface ConstellationStarRecord {
  starId: string;
  category: string;
  title: string;
  unlockedAt: number;
}

export interface CraftedItemRecord {
  id: string;
  name: string;
  kind: "necklace" | "bracelet" | "ring" | "crown";
  equipped: boolean;
  craftedAt: number;
}

export interface LearnedWordRecord {
  word: string;
  glyph: string;
  meaning: string;
  learnedAt: number;
}

export interface PhotoRecord {
  id: string;
  caption: string;
  realm: RealmId;
  blob: Blob;
  takenAt: number;
}

export interface MelodyRecord {
  id: string;
  title: string;
  grid: boolean[][]; // 5 pitch rows x 8 beat steps
  bpm: number;
  createdAt: number;
}

export interface SanctuaryDecorRecord {
  id: string;
  placed: boolean;
  updatedAt: number;
}

export interface WorldFlagRecord {
  key: string;
  value: boolean | number | string;
  updatedAt: number;
}

export type GraphicsQuality = "low" | "medium" | "high";
export type PlatformProfile = "auto" | "mobile" | "tv" | "desktop";

export interface GameSettingsRecord {
  id: "user";
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  colorblindMode: boolean;
  graphicsQuality: GraphicsQuality;
  platformProfile: PlatformProfile;
  showFps: boolean;
  introWatched: boolean;
  subtitlesEnabled: boolean;
  outfitPaletteId: string;
  companionLuminId: string | null;
  updatedAt: number;
}

export interface PlayerStateRecord {
  id: "angela";
  realm: RealmId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  cameraYaw: number;
  cameraPitch: number;
  updatedAt: number;
}

export function detectDefaultPlatform(): { quality: GraphicsQuality; isTouch: boolean; isTv: boolean } {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { quality: "high", isTouch: false, isTv: false };
  }
  const ua = navigator.userAgent;
  const isTv = /SmartTV|SMART-TV|Tizen|Web0S|webOS|BRAVIA|AppleTV|FireTV|Android TV|GoogleTV|Roku/i.test(ua);
  const isMobile = /iPhone|iPad|iPod|Android/i.test(ua) && !isTv;
  const isTouch = isMobile || ("ontouchstart" in window && navigator.maxTouchPoints > 0 && !isTv);
  // Keep mobile & smart TV WebGL memory safe while preserving crisp bloom on desktop.
  const quality: GraphicsQuality = isMobile || isTv ? "medium" : "high";
  return { quality, isTouch, isTv };
}

const detected = detectDefaultPlatform();

export const DEFAULT_SETTINGS: GameSettingsRecord = {
  id: "user",
  masterVolume: 0.82,
  musicVolume: 0.72,
  sfxVolume: 0.88,
  muted: false,
  colorblindMode: false,
  graphicsQuality: detected.quality,
  platformProfile: "auto",
  showFps: false,
  introWatched: false,
  subtitlesEnabled: true,
  outfitPaletteId: "classic-ivory",
  companionLuminId: null,
  updatedAt: Date.now(),
};

export const DEFAULT_PLAYER_STATE: PlayerStateRecord = {
  id: "angela",
  realm: "elysium",
  x: 0,
  y: 0,
  z: 12.8,
  yaw: Math.PI,
  cameraYaw: 0,
  cameraPitch: 0.04,
  updatedAt: Date.now(),
};

export class EternityDatabase extends Dexie {
  creaturesSeen!: Table<CreatureRecord, string>;
  constellationStars!: Table<ConstellationStarRecord, string>;
  craftedItems!: Table<CraftedItemRecord, string>;
  learnedWords!: Table<LearnedWordRecord, string>;
  photos!: Table<PhotoRecord, string>;
  melodies!: Table<MelodyRecord, string>;
  sanctuaryDecor!: Table<SanctuaryDecorRecord, string>;
  worldFlags!: Table<WorldFlagRecord, string>;
  settings!: Table<GameSettingsRecord, "user">;
  playerState!: Table<PlayerStateRecord, "angela">;

  constructor(name = "ProjectEternityDB") {
    super(name);
    this.version(2).stores({
      creaturesSeen: "id, realm, discoveredAt",
      constellationStars: "starId, category, unlockedAt",
      craftedItems: "id, kind, equipped, craftedAt",
      learnedWords: "word, learnedAt",
      photos: "id, realm, takenAt",
      melodies: "id, createdAt",
      sanctuaryDecor: "id, placed",
      worldFlags: "key, updatedAt",
      settings: "id",
      playerState: "id",
    });
  }
}

export const db = new EternityDatabase();

export async function ensureSeedState(database: EternityDatabase = db): Promise<{
  settings: GameSettingsRecord;
  playerState: PlayerStateRecord;
}> {
  const existingSettings = await database.settings.get("user");
  const settings: GameSettingsRecord = existingSettings
    ? { ...DEFAULT_SETTINGS, ...existingSettings }
    : { ...DEFAULT_SETTINGS, updatedAt: Date.now() };
  if (!existingSettings) {
    await database.settings.put(settings);
  }

  const existingPlayer = await database.playerState.get("angela");
  const playerState = existingPlayer ?? { ...DEFAULT_PLAYER_STATE, updatedAt: Date.now() };
  if (!existingPlayer) {
    await database.playerState.put(playerState);
  }

  const visited = await database.worldFlags.get("elysium_sanctuary_visited");
  if (!visited) {
    await database.worldFlags.put({
      key: "elysium_sanctuary_visited",
      value: true,
      updatedAt: Date.now(),
    });
  }

  // Seed starting gem inventory flags so Angela can experiment with crafting early
  const starterGems = await database.worldFlags.get("gem_amber-dawn");
  if (!starterGems) {
    await database.worldFlags.bulkPut([
      { key: "gem_amber-dawn", value: 2, updatedAt: Date.now() },
      { key: "gem_sapphire-star", value: 1, updatedAt: Date.now() },
      { key: "gem_amethyst-bloom", value: 1, updatedAt: Date.now() },
      { key: "gem_pearl-melody", value: 1, updatedAt: Date.now() },
    ]);
  }

  return { settings, playerState };
}

export async function setWorldFlag(
  key: string,
  value: boolean | number | string,
  database: EternityDatabase = db,
): Promise<void> {
  await database.worldFlags.put({ key, value, updatedAt: Date.now() });
}

export async function getWorldFlag(
  key: string,
  database: EternityDatabase = db,
): Promise<boolean | number | string | undefined> {
  return (await database.worldFlags.get(key))?.value;
}
