import {
  BookOpen,
  Camera,
  Compass,
  Map as MapIcon,
  Moon,
  Pause,
  ScrollText,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { QuestDef, QuestProgressContext } from "../data/quests";
import { assetUrl } from "../utils/assetUrl";

export type ModalTab =
  | "pause"
  | "quests"
  | "constellations"
  | "bestiary"
  | "crafting"
  | "composer"
  | "glossary"
  | "sanctuary"
  | "settings"
  | "promise"
  | null;

export interface NpcDialogueState {
  npcName: string;
  npcRole: string;
  lines: string[];
  index: number;
}

interface HudOverlayProps {
  realmTitle: string;
  starCount: number;
  wordsCount: number;
  photoCount: number;
  fps: number;
  showFps: boolean;
  muted: boolean;
  isNight: boolean;
  nearbyPrompt: string | null;
  toastMessage: string | null;
  activeQuest: QuestDef;
  questCtx: QuestProgressContext;
  activeDialogue: NpcDialogueState | null;
  onAdvanceDialogue: () => void;
  onCloseDialogue: () => void;
  onToggleDayNight: () => void;
  onToggleMute: () => void;
  onSnapPhoto: () => void;
  onOpenModal: (tab: Exclude<ModalTab, null>) => void;
  onInteract: () => void;
}

export function HudOverlay({
  realmTitle,
  starCount,
  wordsCount,
  photoCount,
  fps,
  showFps,
  muted,
  isNight,
  nearbyPrompt,
  toastMessage,
  activeQuest,
  questCtx,
  activeDialogue,
  onAdvanceDialogue,
  onCloseDialogue,
  onToggleDayNight,
  onToggleMute,
  onSnapPhoto,
  onOpenModal,
  onInteract,
}: HudOverlayProps) {
  const nextStep =
    activeQuest.steps.find((step) => !step.check(questCtx)) ??
    activeQuest.steps[activeQuest.steps.length - 1];
  const doneSteps = activeQuest.steps.filter((step) => step.check(questCtx)).length;

  return (
    <div className="hud-root">
      <div className="hud-top">
        <div className="hud-left-stack">
          <div className="realm-badge-ornate">
            <div className="angela-medallion" title="Angela — Explorer of the Seven Realms">
              <img src={assetUrl("/art/angela-portrait.jpg")} alt="Angela" />
            </div>
            <div className="realm-badge-text">
              <span className="realm-kicker">PROJECT ETERNITY</span>
              <span className="realm-title">{realmTitle}</span>
              <span className="realm-rule" />
            </div>
          </div>

          <button
            type="button"
            className="quest-tracker-card"
            onClick={() => onOpenModal("quests")}
            title="Open Story Quest Journal"
          >
            <div className="quest-tracker-head">
              <ScrollText size={14} />
              <span>
                {activeQuest.chapter}: {activeQuest.title}
              </span>
              <em className="quest-count">
                {doneSteps}/{activeQuest.steps.length}
              </em>
            </div>
            <div className="quest-tracker-step">{nextStep.label}</div>
          </button>
        </div>

        <div className="hud-actions">
          {showFps && <span className="fps-pill">{fps} FPS</span>}

          <button
            type="button"
            className="stat-pill"
            onClick={() => onOpenModal("pause")}
            aria-label="Open Realm Map"
          >
            <MapIcon size={16} />
            <span>Realms</span>
          </button>

          <button
            type="button"
            className="stat-pill"
            onClick={() => onOpenModal("quests")}
            aria-label="Open Story Quests"
          >
            <ScrollText size={16} />
            <span>Quests</span>
          </button>

          <button
            type="button"
            className="stat-pill"
            onClick={() => onOpenModal("constellations")}
            aria-label="Open Constellations"
          >
            <Sparkles size={16} />
            <span>{starCount}</span>
          </button>

          <button
            type="button"
            className="stat-pill"
            onClick={() => onOpenModal("bestiary")}
            aria-label="Open Bestiary and Photos"
          >
            <Camera size={16} />
            <span>{photoCount}</span>
          </button>

          <button
            type="button"
            className="stat-pill"
            onClick={() => onOpenModal("glossary")}
            aria-label="Open Elyrian Language & Decoder"
          >
            <BookOpen size={16} />
            <span>{wordsCount}</span>
          </button>

          <button
            type="button"
            className="stat-pill"
            onClick={onToggleDayNight}
            aria-label={isNight ? "Switch to Daytime Sky" : "Switch to Night Sky & Constellations"}
            title={isNight ? "Switch to Daytime Blue Sky" : "Switch to Night Sky, Moon & Constellations"}
          >
            {isNight ? <Moon size={16} /> : <Sun size={16} />}
            <span>{isNight ? "Night" : "Day"}</span>
          </button>

          <button
            type="button"
            className="icon-pill"
            onClick={onSnapPhoto}
            aria-label="Take Photo (P)"
            title="Take Photo (P)"
          >
            <Camera size={18} />
          </button>

          <button
            type="button"
            className="icon-pill"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          <button
            type="button"
            className="icon-pill"
            onClick={() => onOpenModal("pause")}
            aria-label="Open Sanctuary Menu"
          >
            <Pause size={18} />
          </button>
        </div>
      </div>

      {toastMessage && (
        <div className="hud-toast" role="status" aria-live="polite">
          <Compass size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {activeDialogue && (
        <div className="npc-dialogue-box" role="dialog" aria-label={activeDialogue.npcName}>
          <div className="npc-dialogue-head">
            <strong>{activeDialogue.npcName}</strong>
            <span>{activeDialogue.npcRole}</span>
          </div>
          <p className="npc-dialogue-line">{activeDialogue.lines[activeDialogue.index]}</p>
          <div className="npc-dialogue-actions">
            <button type="button" className="btn-ghost" onClick={onCloseDialogue}>
              Close
            </button>
            <button type="button" className="btn-gold" onClick={onAdvanceDialogue}>
              {activeDialogue.index + 1 < activeDialogue.lines.length ? "Continue →" : "Farewell"}
            </button>
          </div>
        </div>
      )}

      {!activeDialogue && nearbyPrompt && (
        <button type="button" className="interact-banner" onClick={onInteract}>
          <Sparkles size={16} />
          <span>{nearbyPrompt}</span>
          <kbd>E</kbd>
        </button>
      )}
    </div>
  );
}
