import { useEffect, useRef, type ChangeEvent } from "react";
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Circle,
  Download,
  Film,
  Gem,
  Home,
  Music,
  ScrollText,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { STORY_QUESTS, type QuestProgressContext } from "../data/quests";
import { SEVEN_REALMS, type RealmId } from "../data/realms";
import { assetUrl } from "../utils/assetUrl";
import type {
  ConstellationStarRecord,
  CraftedItemRecord,
  CreatureRecord,
  GameSettingsRecord,
  GraphicsQuality,
  LearnedWordRecord,
  MelodyRecord,
  PhotoRecord,
  PlatformProfile,
  SanctuaryDecorRecord,
} from "../db/eternityDb";
import type { ModalTab } from "./HudOverlay";
import { ElyrianDecoderView } from "./ElyrianDecoderView";
import {
  BestiaryAndPhotosView,
  ComposerView,
  ConstellationSkyView,
  CraftingAndWardrobeView,
  EternalPromiseView,
  SanctuaryDecorView,
} from "./InteractiveStudios";

interface SanctuaryModalsProps {
  activeTab: Exclude<ModalTab, null>;
  currentRealm: RealmId;
  settings: GameSettingsRecord;
  stars: ConstellationStarRecord[];
  words: LearnedWordRecord[];
  creatures: CreatureRecord[];
  craftedItems: CraftedItemRecord[];
  photos: PhotoRecord[];
  melodies: MelodyRecord[];
  decor: SanctuaryDecorRecord[];
  gemCounts: Record<string, number>;
  questCtx: QuestProgressContext;
  onClose: () => void;
  onSelectTab: (tab: Exclude<ModalTab, null>) => void;
  onTravelRealm: (realm: RealmId) => void;
  onDecodeWord: (word: string, glyph: string, meaning: string) => void;
  onUpdateSettings: (patch: Partial<GameSettingsRecord>) => void;
  onReplayIntro: () => void;
  onExportSave: () => void;
  onImportSave: (file: File) => void;
  onResetSave: () => void;
  onSelectCompanion: (id: string | null) => void;
  onRenameCreature: (id: string, name: string) => void;
  onDeletePhoto: (id: string) => void;
  onImportLocalPhoto: (file: File) => void;
  onCraftItem: (recipeId: string) => void;
  onToggleEquip: (itemId: string) => void;
  onSaveMelody: (title: string, grid: boolean[][], bpm: number) => void;
  onToggleDecor: (id: string) => void;
}

export function SanctuaryModals(props: SanctuaryModalsProps) {
  const { activeTab, currentRealm, settings, stars, words, onClose, onSelectTab } = props;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Smart TV D-pad & Escape Back button support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.key === "Back" || e.keyCode === 10009 || e.keyCode === 461) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      props.onImportSave(file);
      e.target.value = "";
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel">
        <header className="modal-header">
          <nav className="modal-tabs" aria-label="Sanctuary menu sections">
            <button type="button" className={`tab-btn ${activeTab === "pause" ? "active" : ""}`} onClick={() => onSelectTab("pause")}>
              Realms
            </button>
            <button type="button" className={`tab-btn ${activeTab === "quests" ? "active" : ""}`} onClick={() => onSelectTab("quests")}>
              <ScrollText size={14} /> Quests
            </button>
            <button type="button" className={`tab-btn ${activeTab === "constellations" ? "active" : ""}`} onClick={() => onSelectTab("constellations")}>
              <Sparkles size={14} /> Sky
            </button>
            <button type="button" className={`tab-btn ${activeTab === "bestiary" ? "active" : ""}`} onClick={() => onSelectTab("bestiary")}>
              <Camera size={14} /> Bestiary
            </button>
            <button type="button" className={`tab-btn ${activeTab === "crafting" ? "active" : ""}`} onClick={() => onSelectTab("crafting")}>
              <Gem size={14} /> Atelier
            </button>
            <button type="button" className={`tab-btn ${activeTab === "composer" ? "active" : ""}`} onClick={() => onSelectTab("composer")}>
              <Music size={14} /> Melodia
            </button>
            <button type="button" className={`tab-btn ${activeTab === "glossary" ? "active" : ""}`} onClick={() => onSelectTab("glossary")}>
              <BookOpen size={14} /> Elyrian
            </button>
            <button type="button" className={`tab-btn ${activeTab === "sanctuary" ? "active" : ""}`} onClick={() => onSelectTab("sanctuary")}>
              <Home size={14} /> Home
            </button>
            <button type="button" className={`tab-btn ${activeTab === "settings" ? "active" : ""}`} onClick={() => onSelectTab("settings")}>
              <Settings size={14} /> Settings
            </button>
          </nav>

          <button type="button" className="icon-pill" onClick={onClose} aria-label="Resume game">
            <X size={18} />
          </button>
        </header>

        <div className="modal-body">
          {activeTab === "pause" && (
            <div className="menu-stack">
              <p className="menu-lead">
                Travel directly to any unlocked realm or explore via Elysium&apos;s portals. Total Stars Awakened:{" "}
                <strong>{stars.length}</strong>.
              </p>

              <div className="realm-grid">
                {SEVEN_REALMS.map((realm) => {
                  const unlocked = stars.length >= realm.unlockRequirementStars;
                  const isCurrent = currentRealm === realm.id;
                  return (
                    <button
                      key={realm.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => props.onTravelRealm(realm.id)}
                      className={`realm-card ${unlocked ? "open" : "locked"} ${isCurrent ? "current" : ""}`}
                    >
                      <div className="realm-card-art">
                        <img src={assetUrl(realm.artUrl)} alt={realm.title} loading="lazy" />
                      </div>
                      <div className="realm-card-content">
                        <div className="realm-card-title">{realm.name}</div>
                        <div className="realm-card-sub">{realm.subtitle}</div>
                        <span className="realm-status">
                          {isCurrent
                            ? "Current Realm"
                            : unlocked
                              ? "Travel Now →"
                              : `Requires ${realm.unlockRequirementStars} Stars`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="menu-actions-row">
                <button type="button" className="btn-gold" onClick={onClose}>
                  Resume Exploration
                </button>
                <button type="button" className="btn-ghost" onClick={props.onReplayIntro}>
                  <Film size={16} /> Replay Opening Cinematic
                </button>
              </div>
            </div>
          )}

          {activeTab === "quests" && (
            <div className="menu-stack">
              <p className="menu-lead">
                Follow Angela&apos;s five-chapter journey across the Seven Realms to rekindle the Everlight and unseal the Eternal Promise.
              </p>
              <div className="quest-journal-list">
                {STORY_QUESTS.map((quest) => {
                  const completedAll = quest.steps.every((s) => s.check(props.questCtx));
                  const realmMeta = SEVEN_REALMS.find((r) => r.id === quest.realm);
                  const unlocked =
                    realmMeta ? stars.length >= realmMeta.unlockRequirementStars : true;
                  return (
                    <div
                      key={quest.id}
                      className={`quest-journal-card ${completedAll ? "completed" : ""}`}
                    >
                      <div className="quest-journal-head">
                        <div>
                          <span className="quest-chapter-tag">{quest.chapter}</span>
                          <h4>{quest.title}</h4>
                          <div className="quest-giver">{quest.giver}</div>
                        </div>
                        {realmMeta && (
                          <button
                            type="button"
                            className="btn-ghost"
                            disabled={!unlocked}
                            onClick={() => props.onTravelRealm(quest.realm)}
                          >
                            {unlocked
                              ? `Go to ${realmMeta.name}`
                              : `Unlock at ${realmMeta.unlockRequirementStars} ★`}
                          </button>
                        )}
                      </div>
                      <p className="quest-giver-quote">&ldquo;{quest.giverLine}&rdquo;</p>
                      <ul className="quest-step-list">
                        {quest.steps.map((step) => {
                          const done = step.check(props.questCtx);
                          return (
                            <li key={step.id} className={done ? "done" : ""}>
                              {done ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                              <span>{step.label}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "constellations" && <ConstellationSkyView stars={stars} />}

          {activeTab === "bestiary" && (
            <BestiaryAndPhotosView
              creatures={props.creatures}
              photos={props.photos}
              companionLuminId={settings.companionLuminId}
              onSelectCompanion={props.onSelectCompanion}
              onRenameCreature={props.onRenameCreature}
              onDeletePhoto={props.onDeletePhoto}
              onImportLocalPhoto={props.onImportLocalPhoto}
            />
          )}

          {activeTab === "crafting" && (
            <CraftingAndWardrobeView
              craftedItems={props.craftedItems}
              gemCounts={props.gemCounts}
              settings={settings}
              onCraftItem={props.onCraftItem}
              onToggleEquip={props.onToggleEquip}
              onSelectPalette={(paletteId) => props.onUpdateSettings({ outfitPaletteId: paletteId })}
            />
          )}

          {activeTab === "composer" && (
            <ComposerView melodies={props.melodies} onSaveMelody={props.onSaveMelody} />
          )}

          {activeTab === "glossary" && (
            <ElyrianDecoderView words={words} onDecodeWord={props.onDecodeWord} />
          )}

          {activeTab === "sanctuary" && (
            <SanctuaryDecorView decor={props.decor} onToggleDecor={props.onToggleDecor} />
          )}

          {activeTab === "promise" && <EternalPromiseView />}

          {activeTab === "settings" && (
            <div className="menu-stack">
              <div className="setting-row">
                <label htmlFor="master-vol">Master Volume ({Math.round(settings.masterVolume * 100)}%)</label>
                <input
                  id="master-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => props.onUpdateSettings({ masterVolume: Number(e.target.value) })}
                />
              </div>

              <div className="setting-row">
                <label htmlFor="music-vol">Music Volume ({Math.round(settings.musicVolume * 100)}%)</label>
                <input
                  id="music-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => props.onUpdateSettings({ musicVolume: Number(e.target.value) })}
                />
              </div>

              <div className="setting-row">
                <label htmlFor="sfx-vol">SFX Volume ({Math.round(settings.sfxVolume * 100)}%)</label>
                <input
                  id="sfx-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => props.onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                />
              </div>

              <div className="setting-row">
                <label htmlFor="gfx-quality">Graphics Quality</label>
                <select
                  id="gfx-quality"
                  value={settings.graphicsQuality}
                  onChange={(e) =>
                    props.onUpdateSettings({ graphicsQuality: e.target.value as GraphicsQuality })
                  }
                >
                  <option value="high">High (Bloom + Soft Shadows + 2x DPR)</option>
                  <option value="medium">Medium (Balanced Mobile / TV)</option>
                  <option value="low">Low (60 FPS Battery Saver)</option>
                </select>
              </div>

              <div className="setting-row">
                <label htmlFor="platform-mode">Device Layout Mode</label>
                <select
                  id="platform-mode"
                  value={settings.platformProfile}
                  onChange={(e) =>
                    props.onUpdateSettings({ platformProfile: e.target.value as PlatformProfile })
                  }
                >
                  <option value="auto">Auto-Detect (iPhone / Android / TV / Desktop)</option>
                  <option value="mobile">Mobile Touch (Virtual Stick)</option>
                  <option value="tv">Smart TV (10-ft UI + Remote / Gamepad)</option>
                  <option value="desktop">Desktop (Keyboard + Mouse)</option>
                </select>
              </div>

              <label className="check-row">
                <input
                  type="checkbox"
                  checked={settings.colorblindMode}
                  onChange={(e) => props.onUpdateSettings({ colorblindMode: e.target.checked })}
                />
                <span>Colorblind-Friendly UI Accents</span>
              </label>

              <label className="check-row">
                <input
                  type="checkbox"
                  checked={settings.showFps}
                  onChange={(e) => props.onUpdateSettings({ showFps: e.target.checked })}
                />
                <span>Show Live FPS Counter</span>
              </label>

              <div className="backup-box">
                <div className="backup-title">Save Backup &amp; Restore (IndexedDB)</div>
                <div className="menu-actions-row">
                  <button type="button" className="btn-ghost" onClick={props.onExportSave}>
                    <Download size={16} /> Export JSON
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => fileInputRef.current?.click()}>
                    <Upload size={16} /> Import JSON
                  </button>
                  <button type="button" className="btn-danger" onClick={props.onResetSave}>
                    <Trash2 size={16} /> Clear Data
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden-input"
                  onChange={handleFileChange}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
