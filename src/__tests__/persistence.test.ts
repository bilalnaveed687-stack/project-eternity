import Dexie from "dexie";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";
import { describe, expect, it } from "bun:test";

Dexie.dependencies.indexedDB = indexedDB;
Dexie.dependencies.IDBKeyRange = IDBKeyRange;

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class {
    result: string | ArrayBuffer | null = null;
    error: unknown = null;
    onload: ((ev: { target: unknown }) => void) | null = null;
    onerror: ((ev: { target: unknown }) => void) | null = null;
    readAsText(blob: Blob) {
      blob
        .text()
        .then((txt) => {
          this.result = txt;
          this.onload?.({ target: this });
        })
        .catch((err) => {
          this.error = err;
          this.onerror?.({ target: this });
        });
    }
    readAsArrayBuffer(blob: Blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          this.onload?.({ target: this });
        })
        .catch((err) => {
          this.error = err;
          this.onerror?.({ target: this });
        });
    }
  } as unknown as typeof FileReader;
}

import { JEWELRY_RECIPES } from "../data/crafting";
import { ELYRIAN_ALPHABET, tokenizeElyrian } from "../data/elyrianScript";
import { ALL_STARS, CONSTELLATIONS, ELYRIAN_LEXICON, LUMIN_SPECIES } from "../data/lore";
import { getActiveQuest, STORY_QUESTS } from "../data/quests";
import { SEVEN_REALMS } from "../data/realms";
import {
  countExtendedFingers,
  GESTURE_CONTROL_MAP,
  GestureStabilizer,
  palmToJoystick,
  type HandLandmarkPoint,
} from "../input/handGestureController";
import { exportBackupBlob, resetAllProgress, restoreBackupBlob } from "../db/backup";
import {
  EternityDatabase,
  ensureSeedState,
  getWorldFlag,
  setWorldFlag,
} from "../db/eternityDb";

describe("Project Eternity full persistence & world systems", () => {
  it("seeds all starter state, saves world flags, stars, creatures, jewelry, melodies, and player pos", async () => {
    const testDb = new EternityDatabase(`test-db-${Date.now()}`);
    const { playerState } = await ensureSeedState(testDb);

    expect(playerState.realm).toBe("elysium");
    expect(await getWorldFlag("elysium_sanctuary_visited", testDb)).toBe(true);
    expect(await getWorldFlag("gem_amber-dawn", testDb)).toBe(2);

    await setWorldFlag("first_star_lit", true, testDb);
    await testDb.constellationStars.put({
      starId: "elysium-awakening-spark",
      category: "The Two Stars",
      title: "First Dawn Spark",
      unlockedAt: 123456,
    });
    await testDb.creaturesSeen.put({
      id: "lumin-sylphix",
      name: "Sylphix",
      elyrianName: "Syl'fara",
      realm: "animora",
      customName: "Starlight",
      discoveredAt: 100,
    });
    await testDb.craftedItems.put({
      id: "everlight-pendant",
      name: "Everlight Pendant",
      kind: "necklace",
      equipped: true,
      craftedAt: 200,
    });
    await testDb.melodies.put({
      id: "mel-1",
      title: "Dawn Motif",
      grid: [[true, false]],
      bpm: 112,
      createdAt: 300,
    });

    expect((await testDb.creaturesSeen.get("lumin-sylphix"))?.customName).toBe("Starlight");
    expect((await testDb.craftedItems.get("everlight-pendant"))?.equipped).toBe(true);
    expect(await testDb.melodies.count()).toBe(1);

    await testDb.delete();
  });

  it("exports, clears, and restores full IndexedDB state including decor & learned Elyrian words", async () => {
    const testDb = new EternityDatabase(`backup-db-${Date.now()}`);
    await ensureSeedState(testDb);
    await setWorldFlag("infinity_vault_open", true, testDb);
    await testDb.learnedWords.put({
      word: "Elarin",
      glyph: "âœ¦",
      meaning: "Star / Guiding Spark",
      learnedAt: 42,
    });
    await testDb.sanctuaryDecor.put({ id: "lotus-lantern", placed: true, updatedAt: 55 });

    const backup = await exportBackupBlob(testDb);
    expect(backup.size).toBeGreaterThan(80);

    await resetAllProgress(testDb);
    expect(await getWorldFlag("infinity_vault_open", testDb)).toBeUndefined();
    expect(await testDb.learnedWords.count()).toBe(0);
    expect(await testDb.sanctuaryDecor.count()).toBe(0);

    await restoreBackupBlob(backup, testDb);
    expect(await getWorldFlag("infinity_vault_open", testDb)).toBe(true);
    expect((await testDb.learnedWords.get("Elarin"))?.meaning).toBe("Star / Guiding Spark");
    expect((await testDb.sanctuaryDecor.get("lotus-lantern"))?.placed).toBe(true);

    await testDb.delete();
  });

  it("validates canonical 7-realm, constellation, Lumin, and crafting data integrity", () => {
    expect(SEVEN_REALMS.length).toBe(7);
    expect(CONSTELLATIONS.length).toBe(8);
    expect(LUMIN_SPECIES.length).toBe(4);
    expect(ELYRIAN_LEXICON.length).toBe(12);

    const starIds = new Set(ALL_STARS.map((s) => s.starId));
    for (const recipe of JEWELRY_RECIPES) {
      expect(starIds.has(recipe.starId)).toBe(true);
    }
    for (const realm of SEVEN_REALMS) {
      expect(realm.artUrl.startsWith("/art/")).toBe(true);
    }
  });

  it("tokenizes Elyrian ligatures, advances 5-chapter quests, and classifies hand gestures", () => {
    expect(ELYRIAN_ALPHABET.length).toBe(30);
    const tokens = tokenizeElyrian("Aethera");
    const firstTok = tokens[0];
    const secondTok = tokens[1];
    expect(firstTok !== "space" ? firstTok.token : "").toBe("ae");
    expect(secondTok !== "space" ? secondTok.token : "").toBe("th");

    expect(STORY_QUESTS.length).toBe(5);
    const q1 = getActiveQuest({
      stars: new Set(),
      words: new Set(),
      creatures: new Set(),
      crafted: new Set(),
      photosCount: 0,
      melodiesCount: 0,
    });
    expect(q1.id).toBe("q1-elysium");

    const q2 = getActiveQuest({
      stars: new Set(["elysium-awakening-spark", "elysium-lotus-bridge"]),
      words: new Set(["Aethera"]),
      creatures: new Set(),
      crafted: new Set(),
      photosCount: 0,
      melodiesCount: 0,
    });
    expect(q2.id).toBe("q2-animora");


    // Palm-position joystick: centre box = stand still, hand up = forward, mirrored left/right
    const still = palmToJoystick(0.52, 0.49);
    expect(still.x).toBe(0);
    expect(still.y).toBe(0);
    const forward = palmToJoystick(0.5, 0.14);
    expect(forward.y).toBe(-1);
    const right = palmToJoystick(0.14, 0.5); // camera x small = user's right (mirrored)
    expect(right.x).toBe(1);

    // 3D Landmark Finger Counter: 0 (Fist) / 1 (Forward) / 2 (Jump) / 3 (Ascend)
    const makeHand = (idxUp: boolean, midUp: boolean, ringUp: boolean, pinkyUp: boolean): HandLandmarkPoint[] => {
      const lm: HandLandmarkPoint[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.8, z: 0 }));
      lm[0] = { x: 0.5, y: 0.85, z: 0 }; // wrist
      lm[6] = { x: 0.45, y: 0.60, z: 0 }; lm[8] = { x: 0.45, y: idxUp ? 0.35 : 0.72, z: 0 };
      lm[10] = { x: 0.50, y: 0.58, z: 0 }; lm[12] = { x: 0.50, y: midUp ? 0.32 : 0.72, z: 0 };
      lm[14] = { x: 0.55, y: 0.60, z: 0 }; lm[16] = { x: 0.55, y: ringUp ? 0.35 : 0.72, z: 0 };
      lm[18] = { x: 0.60, y: 0.64, z: 0 }; lm[20] = { x: 0.60, y: pinkyUp ? 0.42 : 0.74, z: 0 };
      return lm;
    };
    expect(countExtendedFingers(makeHand(false, false, false, false)).count).toBe(0);
    expect(countExtendedFingers(makeHand(true, false, false, false)).count).toBe(1);
    expect(countExtendedFingers(makeHand(true, true, false, false)).count).toBe(2);
    expect(countExtendedFingers(makeHand(true, true, true, false)).count).toBe(3);

    // Stabilizer ignores single-frame flicker and low-confidence results
    const stab = new GestureStabilizer(3, 0.6);
    for (let i = 0; i < 3; i += 1) stab.push("One_Finger_Forward", 0.9);
    expect(stab.current).toBe("One_Finger_Forward");
    stab.push("Closed_Fist", 0.9);
    stab.push("One_Finger_Forward", 0.9);
    expect(stab.current).toBe("One_Finger_Forward");
    for (let i = 0; i < 4; i += 1) stab.push("Two_Fingers_Jump", 0.3);
    expect(stab.current).toBe("One_Finger_Forward");
    for (let i = 0; i < 3; i += 1) stab.push("Two_Fingers_Jump", 0.85);
    expect(stab.current).toBe("Two_Fingers_Jump");
    expect(GESTURE_CONTROL_MAP.length).toBe(8);
  });
});

