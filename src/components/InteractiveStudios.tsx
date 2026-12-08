import { useEffect, useState, type ChangeEvent } from "react";
import { Camera, Gem, Music, Play, Sparkles, Trash2, Upload } from "lucide-react";
import { COMPOSER_PENTATONIC, soundEngine } from "../audio/soundEngine";
import {
  GEM_MATERIALS,
  JEWELRY_RECIPES,
  OUTFIT_PALETTES,
  SANCTUARY_ITEMS,
} from "../data/crafting";
import {
  CONSTELLATIONS,
  ETERNAL_PROMISE_TEXT,
  LUMIN_SPECIES,
} from "../data/lore";
import { ElyrianWord } from "./ElyrianGlyph";
import type {
  ConstellationStarRecord,
  CraftedItemRecord,
  CreatureRecord,
  GameSettingsRecord,
  MelodyRecord,
  PhotoRecord,
  SanctuaryDecorRecord,
} from "../db/eternityDb";

export function ConstellationSkyView({ stars }: { stars: ConstellationStarRecord[] }) {
  const unlocked = new Set(stars.map((s) => s.starId));

  return (
    <div className="menu-stack">
      <p className="menu-lead">
        Each star you awaken illuminates Elysium&apos;s night sky ({stars.length} /{" "}
        {CONSTELLATIONS.reduce((acc, c) => acc + c.stars.length, 0)} stars lit).
      </p>

      <div className="sky-canvas-box">
        <svg viewBox="0 0 100 92" className="sky-svg" aria-label="Celestial Constellation Sky">
          <defs>
            <radialGradient id="skybg" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#1c2752" />
              <stop offset="100%" stopColor="#060916" />
            </radialGradient>
          </defs>
          <rect width="100" height="92" rx="4" fill="url(#skybg)" />
          {CONSTELLATIONS.map((c) => {
            const pts = c.stars;
            return (
              <g key={c.name}>
                {pts.map((s, idx) => {
                  if (idx === 0) return null;
                  const prev = pts[idx - 1];
                  const lit = unlocked.has(prev.starId) && unlocked.has(s.starId);
                  return (
                    <line
                      key={`${prev.starId}-${s.starId}`}
                      x1={prev.skyPos[0]}
                      y1={prev.skyPos[1]}
                      x2={s.skyPos[0]}
                      y2={s.skyPos[1]}
                      stroke={lit ? "#f6d482" : "rgba(255,255,255,0.14)"}
                      strokeWidth={lit ? 0.45 : 0.2}
                      strokeDasharray={lit ? undefined : "0.8 0.8"}
                    />
                  );
                })}
                {pts.map((s) => {
                  const lit = unlocked.has(s.starId);
                  return (
                    <g key={s.starId}>
                      <circle
                        cx={s.skyPos[0]}
                        cy={s.skyPos[1]}
                        r={lit ? 1.35 : 0.75}
                        fill={lit ? "#ffe7a3" : "rgba(210,224,255,0.32)"}
                      />
                      <title>{`${c.name}: ${s.title}`}</title>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="list-cards">
        {CONSTELLATIONS.map((c) => {
          const count = c.stars.filter((s) => unlocked.has(s.starId)).length;
          const complete = count === c.stars.length;
          return (
            <div key={c.name} className={`lore-card ${complete ? "unlocked" : ""}`}>
              <div className="lore-title-row">
                <Sparkles size={15} />
                <strong>{c.name}</strong>
                <span className="lore-badge">
                  {count}/{c.stars.length} · Reward: {c.reward}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BestiaryAndPhotosView({
  creatures,
  photos,
  companionLuminId,
  onSelectCompanion,
  onRenameCreature,
  onDeletePhoto,
  onImportLocalPhoto,
}: {
  creatures: CreatureRecord[];
  photos: PhotoRecord[];
  companionLuminId: string | null;
  onSelectCompanion: (id: string | null) => void;
  onRenameCreature: (id: string, name: string) => void;
  onDeletePhoto: (id: string) => void;
  onImportLocalPhoto: (file: File) => void;
}) {
  const seenMap = new Map(creatures.map((c) => [c.id, c]));
  const [photoUrls, setPhotoUrls] = useState<{ id: string; url: string; caption: string }[]>([]);

  useEffect(() => {
    const mapped = photos.map((p) => ({
      id: p.id,
      url: URL.createObjectURL(p.blob),
      caption: p.caption,
    }));
    setPhotoUrls(mapped);
    return () => mapped.forEach((m) => URL.revokeObjectURL(m.url));
  }, [photos]);

  return (
    <div className="menu-stack">
      <p className="menu-lead">
        Lumins Bestiary ({creatures.length}/{LUMIN_SPECIES.length} discovered). Adopt any discovered
        Lumin to travel alongside Angela.
      </p>

      <div className="list-cards">
        {LUMIN_SPECIES.map((sp) => {
          const rec = seenMap.get(sp.id);
          const isBuddy = companionLuminId === sp.id;
          return (
            <div key={sp.id} className={`lore-card ${rec ? "unlocked" : ""}`}>
              <div className="lore-title-row">
                <strong>{rec?.customName || sp.name}</strong>
                <span className="lore-badge">{sp.elyrianName} · {sp.habitat}</span>
              </div>
              <p>{rec ? sp.description : "Explore Animora to meet & document this Lumin."}</p>
              {rec && (
                <div className="menu-actions-row" style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className={isBuddy ? "btn-gold" : "btn-ghost compact"}
                    onClick={() => onSelectCompanion(isBuddy ? null : sp.id)}
                  >
                    {isBuddy ? "Following Angela ✓" : "Summon Companion"}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost compact"
                    onClick={() => {
                      const next = window.prompt(`Rename ${sp.name}:`, rec.customName ?? sp.name);
                      if (next?.trim()) onRenameCreature(sp.id, next.trim());
                    }}
                  >
                    Rename
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="backup-box">
        <div className="lore-title-row">
          <strong>Memoria &amp; Sanctuary Photo Gallery ({photos.length})</strong>
          <label className="btn-ghost compact" style={{ marginLeft: "auto" }}>
            <Upload size={14} /> Import Photo (Local Offline)
            <input
              type="file"
              accept="image/*"
              className="hidden-input"
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const file = e.target.files?.[0];
                if (file) onImportLocalPhoto(file);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        {photoUrls.length === 0 ? (
          <p className="menu-lead">
            Press <kbd>P</kbd> or tap <Camera size={13} /> anytime to capture photos for Memoria.
          </p>
        ) : (
          <div className="photo-grid">
            {photoUrls.map((p) => (
              <div key={p.id} className="photo-card">
                <img src={p.url} alt={p.caption} />
                <div className="photo-meta">
                  <span>{p.caption}</span>
                  <button
                    type="button"
                    className="icon-pill"
                    onClick={() => onDeletePhoto(p.id)}
                    aria-label="Delete photo"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function CraftingAndWardrobeView({
  craftedItems,
  gemCounts,
  settings,
  onCraftItem,
  onToggleEquip,
  onSelectPalette,
}: {
  craftedItems: CraftedItemRecord[];
  gemCounts: Record<string, number>;
  settings: GameSettingsRecord;
  onCraftItem: (recipeId: string) => void;
  onToggleEquip: (itemId: string) => void;
  onSelectPalette: (paletteId: string) => void;
}) {
  const craftedMap = new Map(craftedItems.map((c) => [c.id, c]));

  return (
    <div className="menu-stack">
      <div className="gem-strip">
        {GEM_MATERIALS.map((gem) => (
          <span key={gem.id} className="stat-pill">
            <Gem size={14} color={gem.color} />
            <span>{gem.name}: {gemCounts[gem.id] ?? 0}</span>
          </span>
        ))}
      </div>

      <div className="list-cards">
        {JEWELRY_RECIPES.map((rec) => {
          const item = craftedMap.get(rec.id);
          const canCraft = rec.materials.every((m) => (gemCounts[m] ?? 0) >= 1);
          return (
            <div key={rec.id} className={`lore-card ${item ? "unlocked" : ""}`}>
              <div className="lore-title-row">
                <strong>{rec.name}</strong>
                <span className="lore-badge">{rec.kind}</span>
              </div>
              <p>{rec.description} — {rec.lore}</p>
              <div className="menu-actions-row" style={{ marginTop: 10 }}>
                {item ? (
                  <button
                    type="button"
                    className={item.equipped ? "btn-gold" : "btn-ghost compact"}
                    onClick={() => onToggleEquip(item.id)}
                  >
                    {item.equipped ? "Equipped on Angela ✓" : "Equip"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={!canCraft}
                    onClick={() => onCraftItem(rec.id)}
                  >
                    {canCraft ? "Craft Jewelry" : "Need Matching Gems"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="backup-box">
        <strong>Sanctuary Mirror Wardrobe</strong>
        <div className="menu-actions-row">
          {OUTFIT_PALETTES.map((pal) => (
            <button
              key={pal.id}
              type="button"
              className={settings.outfitPaletteId === pal.id ? "btn-gold" : "btn-ghost compact"}
              onClick={() => onSelectPalette(pal.id)}
            >
              {pal.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ComposerView({
  melodies,
  onSaveMelody,
}: {
  melodies: MelodyRecord[];
  onSaveMelody: (title: string, grid: boolean[][], bpm: number) => void;
}) {
  const [grid, setGrid] = useState<boolean[][]>(() =>
    Array.from({ length: 5 }, (_, r) =>
      Array.from({ length: 8 }, (__, c) => (r === 2 && c === 0) || (r === 1 && c === 2) || (r === 0 && c === 4)),
    ),
  );
  const [bpm, setBpm] = useState(112);

  const toggleCell = (r: number, c: number) => {
    setGrid((prev) =>
      prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? !v : v)) : row)),
    );
  };

  return (
    <div className="menu-stack">
      <p className="menu-lead">
        Compose an original Melodia tune on the pentatonic wind-harp grid, play it live, and save it to The Melody Weaver.
      </p>

      <div className="composer-grid">
        {grid.map((row, r) => (
          <div key={r} className="composer-row">
            <span className="note-label">{Math.round(COMPOSER_PENTATONIC[r])}Hz</span>
            {row.map((on, c) => (
              <button
                key={c}
                type="button"
                className={`composer-cell ${on ? "on" : ""}`}
                onClick={() => toggleCell(r, c)}
                aria-label={`Row ${r + 1} Beat ${c + 1}`}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="menu-actions-row">
        <button
          type="button"
          className="btn-gold"
          onClick={() => soundEngine.playMelodyGrid(grid, bpm)}
        >
          <Play size={16} /> Play Melody
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => onSaveMelody(`Angela's Motif #${melodies.length + 1}`, grid, bpm)}
        >
          <Music size={16} /> Save to Sanctuary &amp; Sky
        </button>
      </div>

      <div className="setting-row">
        <label htmlFor="bpm-range">Tempo ({bpm} BPM)</label>
        <input
          id="bpm-range"
          type="range"
          min={72}
          max={160}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
        />
      </div>
    </div>
  );
}

export function SanctuaryDecorView({
  decor,
  onToggleDecor,
}: {
  decor: SanctuaryDecorRecord[];
  onToggleDecor: (id: string) => void;
}) {
  const placedMap = new Map(decor.map((d) => [d.id, d.placed]));
  return (
    <div className="menu-stack">
      <p className="menu-lead">
        Personalize Angela&apos;s open-air Sanctuary pavilion in Elysium. Changes appear immediately in 3D.
      </p>
      <div className="list-cards">
        {SANCTUARY_ITEMS.map((item) => {
          const placed = Boolean(placedMap.get(item.id));
          return (
            <div key={item.id} className={`lore-card ${placed ? "unlocked" : ""}`}>
              <div className="lore-title-row">
                <strong>{item.name}</strong>
                <button
                  type="button"
                  className={placed ? "btn-gold" : "btn-ghost compact"}
                  onClick={() => onToggleDecor(item.id)}
                  style={{ marginLeft: "auto" }}
                >
                  {placed ? "Placed ✓" : "Place in Sanctuary"}
                </button>
              </div>
              <p>{item.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EternalPromiseView() {
  return (
    <div className="menu-stack promise-plaque">
      <p className="intro-kicker">THE ETERNAL PROMISE · INFINITY VAULT</p>
      <div className="promise-glyph-stage">
        <ElyrianWord text="Aethera Angela Bilal Eternis" size={44} color="#f6d687" />
      </div>
      <blockquote className="promise-elyrian">{ETERNAL_PROMISE_TEXT.elyrian}</blockquote>
      <p className="promise-english">{ETERNAL_PROMISE_TEXT.english}</p>
    </div>
  );
}
