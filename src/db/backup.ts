import { exportDB, importInto } from "dexie-export-import";
import { db, ensureSeedState, type EternityDatabase } from "./eternityDb";

export async function exportBackupBlob(database: EternityDatabase = db): Promise<Blob> {
  return exportDB(database, { prettyJson: true });
}

export async function restoreBackupBlob(blob: Blob, database: EternityDatabase = db): Promise<void> {
  await importInto(database, blob, {
    clearTablesBeforeImport: true,
    acceptVersionDiff: true,
  });
  await ensureSeedState(database);
}

export async function resetAllProgress(database: EternityDatabase = db): Promise<void> {
  await database.transaction(
    "rw",
    [
      database.creaturesSeen,
      database.constellationStars,
      database.craftedItems,
      database.learnedWords,
      database.photos,
      database.melodies,
      database.sanctuaryDecor,
      database.worldFlags,
      database.settings,
      database.playerState,
    ],
    async () => {
      await Promise.all([
        database.creaturesSeen.clear(),
        database.constellationStars.clear(),
        database.craftedItems.clear(),
        database.learnedWords.clear(),
        database.photos.clear(),
        database.melodies.clear(),
        database.sanctuaryDecor.clear(),
        database.worldFlags.clear(),
        database.settings.clear(),
        database.playerState.clear(),
      ]);
    },
  );
  await ensureSeedState(database);
}
