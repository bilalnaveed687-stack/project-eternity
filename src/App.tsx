import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { soundEngine } from "./audio/soundEngine";
import { HandGestureHud } from "./components/HandGestureHud";
import { HudOverlay, type ModalTab, type NpcDialogueState } from "./components/HudOverlay";
import { IntroPlayer } from "./components/IntroPlayer";
import { SanctuaryModals } from "./components/SanctuaryModals";
import { TouchControls } from "./components/TouchControls";
import { JEWELRY_RECIPES, OUTFIT_PALETTES, SANCTUARY_ITEMS } from "./data/crafting";
import { ALL_STARS, ELYRIAN_LEXICON, LUMIN_SPECIES } from "./data/lore";
import { getActiveQuest, type QuestProgressContext } from "./data/quests";
import { getRealmMeta, type RealmId } from "./data/realms";
import { exportBackupBlob, resetAllProgress, restoreBackupBlob } from "./db/backup";
import {
  DEFAULT_SETTINGS,
  db,
  detectDefaultPlatform,
  ensureSeedState,
  setWorldFlag,
  type ConstellationStarRecord,
  type CraftedItemRecord,
  type CreatureRecord,
  type GameSettingsRecord,
  type LearnedWordRecord,
  type MelodyRecord,
  type PhotoRecord,
  type PlayerStateRecord,
  type SanctuaryDecorRecord,
} from "./db/eternityDb";
import type { InteractiveNode } from "./engine/realmBuilders";
import { GameController } from "./engine/gameController";

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GameController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const detectedPlatform = useRef(detectDefaultPlatform());

  const [ready, setReady] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [settings, setSettings] = useState<GameSettingsRecord>(DEFAULT_SETTINGS);
  const [playerInit, setPlayerInit] = useState<PlayerStateRecord | null>(null);
  const [currentRealm, setCurrentRealm] = useState<RealmId>("elysium");

  const [stars, setStars] = useState<ConstellationStarRecord[]>([]);
  const [words, setWords] = useState<LearnedWordRecord[]>([]);
  const [creatures, setCreatures] = useState<CreatureRecord[]>([]);
  const [craftedItems, setCraftedItems] = useState<CraftedItemRecord[]>([]);
  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [melodies, setMelodies] = useState<MelodyRecord[]>([]);
  const [decor, setDecor] = useState<SanctuaryDecorRecord[]>([]);
  const [gemCounts, setGemCounts] = useState<Record<string, number>>({});

  const [nearby, setNearby] = useState<InteractiveNode | null>(null);
  const [modalTab, setModalTab] = useState<ModalTab>(null);
  const [activeDialogue, setActiveDialogue] = useState<NpcDialogueState | null>(null);
  const activeDialogueRef = useRef<NpcDialogueState | null>(null);
  activeDialogueRef.current = activeDialogue;
  const [handControlEnabled, setHandControlEnabled] = useState(false);
  const [isNight, setIsNight] = useState(false);
  const [activeMemoryTarget, setActiveMemoryTarget] = useState<{
    photoId: string;
    title: string;
    subtitle: string;
    constellationId?: string;
    frameSlot?: number;
  } | null>(null);
  const [memoryPreviewUrl, setMemoryPreviewUrl] = useState<string | null>(null);
  const memoryInputRef = useRef<HTMLInputElement | null>(null);
  const [fps, setFps] = useState(60);
  const [toast, setToast] = useState<string | null>(null);
  const [flashPhoto, setFlashPhoto] = useState(false);

  const questCtx = useMemo<QuestProgressContext>(
    () => ({
      stars: new Set(stars.map((s) => s.starId)),
      words: new Set(words.map((w) => w.word)),
      creatures: new Set(creatures.map((c) => c.id)),
      crafted: new Set(craftedItems.map((c) => c.id)),
      photosCount: photos.length,
      melodiesCount: melodies.length,
    }),
    [stars, words, creatures, craftedItems, photos.length, melodies.length],
  );

  const activeQuest = useMemo(() => getActiveQuest(questCtx), [questCtx]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const refreshProgression = useCallback(async () => {
    const [s, w, c, ci, ph, mel, dec, flags] = await Promise.all([
      db.constellationStars.toArray(),
      db.learnedWords.toArray(),
      db.creaturesSeen.toArray(),
      db.craftedItems.toArray(),
      db.photos.toArray(),
      db.melodies.toArray(),
      db.sanctuaryDecor.toArray(),
      db.worldFlags.toArray(),
    ]);
    setStars(s);
    setWords(w);
    setCreatures(c);
    setCraftedItems(ci);
    setPhotos(ph);
    setMelodies(mel);
    setDecor(dec);

    const gems: Record<string, number> = {};
    for (const f of flags) {
      if (f.key.startsWith("gem_")) {
        gems[f.key.replace("gem_", "")] = Number(f.value) || 0;
      }
    }
    setGemCounts(gems);

    const ctrl = controllerRef.current;
    if (ctrl) {
      const starSet = new Set(s.map((item) => item.starId));
      for (const st of ALL_STARS) {
        ctrl.setCompletedNode(st.starId, starSet.has(st.starId));
      }
      ctrl.setEverlightProgress(s.length / Math.max(1, ALL_STARS.length));
      ctrl.setEquippedJewelry(new Set(ci.filter((item) => item.equipped).map((item) => item.id)));
      ctrl.setSanctuaryDecor(new Set(dec.filter((d) => d.placed).map((d) => d.id)));
      const frameMap: Record<number, string> = {};
      const regularPhotos = ph.filter((p) => !p.id.startsWith("constellation-"));
      for (let slot = 0; slot < 6; slot += 1) {
        const slotPhoto = ph.find((p) => p.id === `frame-slot-${slot}`) ?? regularPhotos[slot];
        if (slotPhoto) {
          frameMap[slot] = URL.createObjectURL(slotPhoto.blob);
        }
      }
      ctrl.setFramePhotoUrls(frameMap);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const { settings: s, playerState } = await ensureSeedState();
      if (!active) return;
      const params = new URLSearchParams(window.location.search);
      const skipParam = params.get("skipIntro") === "1";
      const realmParam = params.get("realm") as RealmId | null;
      const validRealms: RealmId[] = ["elysium", "animora", "aurelith", "melodia", "wanderia", "memoria", "infinity"];
      const initialRealm: RealmId = realmParam && validRealms.includes(realmParam) ? realmParam : playerState.realm;
      const resolvedInit: PlayerStateRecord =
        realmParam && validRealms.includes(realmParam)
          ? { ...playerState, realm: initialRealm, x: getRealmMeta(initialRealm).spawn[0], y: getRealmMeta(initialRealm).spawn[1], z: getRealmMeta(initialRealm).spawn[2], yaw: Math.PI, cameraYaw: 0, cameraPitch: 0.04 }
          : playerState;
      setSettings(s);
      setPlayerInit(resolvedInit);
      setCurrentRealm(initialRealm);
      setShowIntro(!skipParam && !s.introWatched);
      if (params.get("night") === "1") setIsNight(true);
      await refreshProgression();
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [refreshProgression]);

  useEffect(() => {
    const isTv =
      settings.platformProfile === "tv" ||
      (settings.platformProfile === "auto" && detectedPlatform.current.isTv);
    document.documentElement.dataset.colorblind = settings.colorblindMode ? "true" : "false";
    document.documentElement.dataset.tv = isTv ? "true" : "false";

    soundEngine.updateMix({
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
      muted: settings.muted,
    });
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.applyQuality(settings.graphicsQuality);
      const pal =
        OUTFIT_PALETTES.find((p) => p.id === settings.outfitPaletteId) ?? OUTFIT_PALETTES[0];
      ctrl.setOutfitPalette(pal);
      ctrl.setCompanionLumin(settings.companionLuminId);
    }
  }, [settings]);

  const awardStar = useCallback(
    async (starId: string, label?: string) => {
      const exists = await db.constellationStars.get(starId);
      if (exists) return false;
      const def = ALL_STARS.find((s) => s.starId === starId);
      await db.constellationStars.put({
        starId,
        category: def?.category ?? "The Two Stars",
        title: def?.title ?? label ?? starId,
        unlockedAt: Date.now(),
      });
      await setWorldFlag(`star_${starId}`, true);
      soundEngine.playStarChime();
      showToast(`+1 Star lit in ${def?.category ?? "Sky"}: ${def?.title ?? label}`);
      return true;
    },
    [showToast],
  );

  const handleTravelRealm = useCallback(
    (realmId: RealmId) => {
      const meta = getRealmMeta(realmId);
      if (stars.length < meta.unlockRequirementStars) {
        showToast(`${meta.name} unlocks at ${meta.unlockRequirementStars} stars.`);
        return;
      }
      soundEngine.playPortalWhoosh();
      setCurrentRealm(realmId);
      setModalTab(null);
      controllerRef.current?.loadRealm(realmId, true);
      showToast(`Arrived in ${meta.title}`);
      void refreshProgression();
    },
    [stars.length, refreshProgression, showToast],
  );

  const handleSnapPhoto = useCallback(async () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    soundEngine.playShutter();
    setFlashPhoto(true);
    window.setTimeout(() => setFlashPhoto(false), 180);

    const blob = await ctrl.captureSnapshotBlob();
    if (!blob) return;
    const realmMeta = getRealmMeta(currentRealm);
    await db.photos.put({
      id: `photo-${Date.now()}`,
      caption: `${realmMeta.name} Snapshot`,
      realm: currentRealm,
      blob,
      takenAt: Date.now(),
    });
    if (currentRealm === "wanderia") {
      await awardStar("wanderia-sakura-oasis");
    }
    showToast(`Saved ${realmMeta.name} photo to Memoria!`);
    await refreshProgression();
  }, [awardStar, currentRealm, refreshProgression, showToast]);

  const handleInteract = useCallback(
    async (node: InteractiveNode) => {
      if (node.kind === "portal" && node.targetRealm) {
        handleTravelRealm(node.targetRealm);
        return;
      }
      if (node.kind === "crafting") {
        soundEngine.playUiClick();
        setModalTab("crafting");
        return;
      }
      if (node.kind === "composer") {
        soundEngine.playUiClick();
        setModalTab("composer");
        return;
      }
      if (node.kind === "sanctuary") {
        soundEngine.playUiClick();
        await awardStar("elysium-sanctuary-home");
        setModalTab("sanctuary");
        await refreshProgression();
        return;
      }
      if (node.kind === "vault") {
        await awardStar("infinity-eternal-promise");
        await db.learnedWords.put({
          word: "Bilal",
          glyph: "☀",
          meaning: "Unseen Architect / Light-Keeper",
          learnedAt: Date.now(),
        });
        soundEngine.playStarChime();
        setModalTab("promise");
        await refreshProgression();
        return;
      }
      if (node.kind === "lumin" && node.luminId) {
        const sp = LUMIN_SPECIES.find((s) => s.id === node.luminId);
        if (!sp) return;
        const existing = await db.creaturesSeen.get(sp.id);
        if (!existing) {
          await db.creaturesSeen.put({
            id: sp.id,
            name: sp.name,
            elyrianName: sp.elyrianName,
            realm: "animora",
            discoveredAt: Date.now(),
          });
          if (sp.id === "lumin-sylphix") await awardStar("animora-sylphix");
          if (sp.id === "lumin-dewpuff") await awardStar("animora-dewpuff");
          if (sp.id === "lumin-fox") await awardStar("animora-lumina-fox");
        }
        soundEngine.playLuminChirp();
        showToast(`Documented ${sp.name} (${sp.elyrianName}) in Bestiary!`);
        await refreshProgression();
        return;
      }
      if (node.kind === "star") {
        const added = await awardStar(node.id, node.title);
        if (!added) showToast(`${node.title} already shines in your sky.`);
        await refreshProgression();
        return;
      }
      if (node.kind === "carving") {
        soundEngine.playStarChime();
        setActiveDialogue({
          npcName: "The Eternity Tree",
          npcRole: "Heart of the Seven Realms",
          lines: [
            "Carved deeply into the radiant golden bark:  Bilal ♥ Angela",
            "After the Great Star gave its light, this tree grew at the center of all worlds so their story would shine forever — in daylight and beneath the night constellations.",
          ],
          index: 0,
        });
        return;
      }
      if (node.kind === "photo_frame" && node.frameSlot !== undefined) {
        soundEngine.playUiClick();
        const pid = `frame-slot-${node.frameSlot}`;
        const existing = await db.photos.get(pid);
        setMemoryPreviewUrl(existing ? URL.createObjectURL(existing.blob) : null);
        setActiveMemoryTarget({
          photoId: pid,
          title: `Floating Memory Frame #${node.frameSlot + 1}`,
          subtitle: "Upload any of your own pictures to display live in this 3D floating golden frame.",
          frameSlot: node.frameSlot,
        });
        return;
      }
      if (node.kind === "npc" && node.npcName && node.npcLines?.length) {
        soundEngine.playUiClick();
        setActiveDialogue({
          npcName: node.npcName,
          npcRole: node.npcRole ?? "Realm Guide",
          lines: node.npcLines,
          index: 0,
        });
        return;
      }
      if (node.kind === "tablet") {
        const targetWord =
          ELYRIAN_LEXICON.find((w) => w.word === node.elyrianWord) ?? ELYRIAN_LEXICON[0];
        await db.learnedWords.put({
          word: targetWord.word,
          glyph: targetWord.glyph,
          meaning: targetWord.meaning,
          learnedAt: Date.now(),
        });
        await setWorldFlag(`elyrian_${targetWord.word.toLowerCase()}`, true);
        if (currentRealm === "elysium") await awardStar("elysium-elyrian-tablet");
        soundEngine.playTabletChime();
        showToast(`Decoded ${targetWord.word} — "${targetWord.meaning}"`);
        await refreshProgression();
      }
    },
    [awardStar, currentRealm, handleTravelRealm, refreshProgression, showToast],
  );

  const handleBackRef = useRef<() => void>(() => {});
  handleBackRef.current = () => {
    setModalTab((prev) => (prev ? null : "pause"));
  };
  const handlePhotoRef = useRef<() => void>(() => {});
  handlePhotoRef.current = () => void handleSnapPhoto();
  const handleInteractRef = useRef<(n: InteractiveNode) => void>(() => {});
  handleInteractRef.current = (n) => void handleInteract(n);

  const handleConstellationClickRef = useRef<(id: string, name: string) => void>(() => {});
  handleConstellationClickRef.current = (id, name) => {
    soundEngine.playStarChime();
    const pid = `constellation-${id}`;
    void db.photos.get(pid).then((existing) => {
      setMemoryPreviewUrl(existing ? URL.createObjectURL(existing.blob) : null);
      setActiveMemoryTarget({
        photoId: pid,
        title: name,
        subtitle: "This constellation descended from the sky to hold your personal memory photo.",
        constellationId: id,
      });
    });
  };

  useEffect(() => {
    if (!ready || !playerInit || !mountRef.current) return;
    const ctrl = new GameController(
      mountRef.current,
      playerInit,
      settings.graphicsQuality,
      {
        onNearbyChange: (node) => setNearby(node),
        onInteract: (node) => handleInteractRef.current(node),
        onConstellationClick: (id, name) => handleConstellationClickRef.current(id, name),
        onFpsSample: (value) => setFps(value),
        onPlayerSave: (state) => {
          void db.playerState.put({ id: "angela", ...state, updatedAt: Date.now() });
        },
        onBackPressed: () => handleBackRef.current(),
        onPhotoShortcut: () => handlePhotoRef.current(),
      },
    );
    controllerRef.current = ctrl;
    (window as unknown as Record<string, unknown>).__eternityCtrl = ctrl;
    const pal =
      OUTFIT_PALETTES.find((p) => p.id === settings.outfitPaletteId) ?? OUTFIT_PALETTES[0];
    ctrl.setOutfitPalette(pal);
    ctrl.setCompanionLumin(settings.companionLuminId);
    if (new URLSearchParams(window.location.search).get("night") === "1") {
      ctrl.setDayNight(true);
    }
    void refreshProgression();

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    controllerRef.current?.setPaused(showIntro || modalTab !== null);
  }, [showIntro, modalTab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showIntro) return;
      if (e.code === "Escape") setModalTab((prev) => (prev ? null : "pause"));
      else if (e.code === "Tab") {
        e.preventDefault();
        setModalTab((prev) => (prev === "constellations" ? null : "constellations"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showIntro]);

  const updateSettings = useCallback(async (patch: Partial<GameSettingsRecord>) => {
    setSettings((prev) => {
      const next: GameSettingsRecord = { ...prev, ...patch, updatedAt: Date.now() };
      void db.settings.put(next);
      return next;
    });
  }, []);

  const showTouchUi =
    settings.platformProfile === "mobile" ||
    (settings.platformProfile === "auto" && detectedPlatform.current.isTouch);

  const realmMeta = getRealmMeta(currentRealm);

  return (
    <main className="game-shell">
      <div ref={mountRef} className="canvas-mount" />
      {flashPhoto && <div className="photo-flash" />}

      {ready && !showIntro && (
        <>
          <HudOverlay
            realmTitle={realmMeta.title}
            starCount={stars.length}
            wordsCount={words.length}
            photoCount={photos.length}
            fps={fps}
            showFps={settings.showFps}
            muted={settings.muted}
            isNight={isNight}
            nearbyPrompt={nearby ? nearby.promptLabel : null}
            toastMessage={toast}
            activeQuest={activeQuest}
            questCtx={questCtx}
            activeDialogue={activeDialogue}
            onAdvanceDialogue={() => {
              soundEngine.playUiClick();
              setActiveDialogue((prev) =>
                prev && prev.index + 1 < prev.lines.length
                  ? { ...prev, index: prev.index + 1 }
                  : null,
              );
            }}
            onCloseDialogue={() => setActiveDialogue(null)}
            onToggleDayNight={() => {
              soundEngine.playUiClick();
              setIsNight((prev) => {
                const next = !prev;
                controllerRef.current?.setDayNight(next);
                showToast(
                  next
                    ? "Night falls — click any glowing Constellation in the sky!"
                    : "Morning breaks — sunlit blue sky across the realms!",
                );
                return next;
              });
            }}
            onToggleMute={() => void updateSettings({ muted: !settings.muted })}
            onSnapPhoto={() => void handleSnapPhoto()}
            onOpenModal={(tab) => {
              soundEngine.playUiClick();
              setActiveDialogue(null);
              setModalTab(tab);
            }}
            onInteract={() => controllerRef.current?.triggerInteract()}
          />

          <HandGestureHud
            enabled={handControlEnabled}
            onToggle={() => {
              soundEngine.playUiClick();
              setHandControlEnabled((prev) => {
                const next = !prev;
                controllerRef.current?.setAutoFollowCamera(false);
                return next;
              });
            }}
            onMove={(x, y, sprint) => {
              controllerRef.current?.setVirtualStick(x, y);
              controllerRef.current?.setSprinting(sprint);
            }}
            onCameraDelta={(dx, dy) => controllerRef.current?.rotateCamera(dx, dy)}
            onZoomDelta={(d) => controllerRef.current?.adjustZoom(d)}
            onJump={() => controllerRef.current?.triggerJump()}
            onAscendChange={(asc) => controllerRef.current?.setAscending(asc)}
            onPinchClick={(nx, ny) => {
              // 1. Click UI element directly beneath the golden hand cursor if any
              const px = Math.round(nx * window.innerWidth);
              const py = Math.round(ny * window.innerHeight);
              const el = document.elementFromPoint(px, py) as HTMLElement | null;
              if (el && el.tagName !== "CANVAS") {
                const btn = el.closest("button, label, input, a") as HTMLElement | null;
                if (btn) {
                  btn.click();
                  return;
                }
              }
              // 2. Otherwise advance dialogue, pick a sky constellation, or interact nearby
              if (activeDialogueRef.current) {
                setActiveDialogue((prev) =>
                  prev && prev.index + 1 < prev.lines.length ? { ...prev, index: prev.index + 1 } : null,
                );
                return;
              }
              const picked = controllerRef.current?.tryPickSkyConstellation(nx, ny);
              if (!picked) {
                controllerRef.current?.triggerInteract();
              }
            }}
            onPhoto={() => void handleSnapPhoto()}
          />

          <TouchControls
            visible={showTouchUi}
            nearbyLabel={nearby ? nearby.promptLabel : null}
            onStickMove={(x, y) => controllerRef.current?.setVirtualStick(x, y)}
            onCameraDrag={(dx, dy) => controllerRef.current?.rotateCamera(dx, dy)}
            onSprintChange={(s) => controllerRef.current?.setSprinting(s)}
            onJump={() => controllerRef.current?.triggerJump()}
            onAscendChange={(asc) => controllerRef.current?.setAscending(asc)}
            onInteract={() => controllerRef.current?.triggerInteract()}
            onSnapPhoto={() => void handleSnapPhoto()}
          />
        </>
      )}

      {ready && activeMemoryTarget && !showIntro && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="memory-star-modal">
            <div className="memory-star-head">
              <div>
                <div className="intro-kicker">
                  {activeMemoryTarget.constellationId ? "DESCENDED CONSTELLATION MEMORY" : "CUSTOM 3D PICTURE FRAME"}
                </div>
                <h3>{activeMemoryTarget.title}</h3>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  controllerRef.current?.setActiveConstellation(null);
                  setActiveMemoryTarget(null);
                }}
              >
                Close
              </button>
            </div>
            <p className="menu-lead">{activeMemoryTarget.subtitle}</p>
            <div className="memory-star-frame">
              {memoryPreviewUrl ? (
                <img src={memoryPreviewUrl} alt={activeMemoryTarget.title} />
              ) : (
                <div className="memory-star-empty">
                  No picture stored here yet — add your own photo below!
                </div>
              )}
            </div>
            <div className="menu-actions-row">
              <button
                type="button"
                className="btn-gold"
                onClick={() => memoryInputRef.current?.click()}
              >
                {memoryPreviewUrl ? "Replace Picture" : "Upload Your Own Picture"}
              </button>
              <input
                ref={memoryInputRef}
                type="file"
                accept="image/*"
                className="hidden-input"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file || !activeMemoryTarget) return;
                  await db.photos.put({
                    id: activeMemoryTarget.photoId,
                    caption: activeMemoryTarget.title,
                    realm: currentRealm,
                    blob: file,
                    takenAt: Date.now(),
                  });
                  const url = URL.createObjectURL(file);
                  setMemoryPreviewUrl(url);
                  if (activeMemoryTarget.frameSlot !== undefined) {
                    controllerRef.current?.setFramePhotoUrls({ [activeMemoryTarget.frameSlot]: url });
                  }
                  soundEngine.playStarChime();
                  showToast(`Stored your picture inside ${activeMemoryTarget.title}!`);
                  await refreshProgression();
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        </div>
      )}

      {ready && modalTab && !showIntro && (
        <SanctuaryModals
          activeTab={modalTab}
          currentRealm={currentRealm}
          settings={settings}
          stars={stars}
          words={words}
          creatures={creatures}
          craftedItems={craftedItems}
          photos={photos}
          melodies={melodies}
          decor={decor}
          gemCounts={gemCounts}
          questCtx={questCtx}
          onClose={() => {
            soundEngine.playUiClick();
            setModalTab(null);
          }}
          onSelectTab={(tab) => {
            soundEngine.playUiClick();
            setModalTab(tab);
          }}
          onTravelRealm={handleTravelRealm}
          onDecodeWord={async (word, glyph, meaning) => {
            await db.learnedWords.put({
              word,
              glyph,
              meaning,
              learnedAt: Date.now(),
            });
            await setWorldFlag(`elyrian_${word.toLowerCase()}`, true);
            if (word === "Aethera") await awardStar("elysium-elyrian-tablet");
            soundEngine.playTabletChime();
            showToast(`Deciphered Elyrian word ${word} — "${meaning}"!`);
            await refreshProgression();
          }}
          onUpdateSettings={(patch) => void updateSettings(patch)}
          onReplayIntro={() => {
            setModalTab(null);
            setShowIntro(true);
          }}
          onExportSave={async () => {
            const blob = await exportBackupBlob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `project-eternity-save-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
            showToast("Save backup downloaded.");
          }}
          onImportSave={async (file) => {
            try {
              await restoreBackupBlob(file);
              const { settings: restored, playerState } = await ensureSeedState();
              setSettings(restored);
              setCurrentRealm(playerState.realm);
              controllerRef.current?.loadRealm(playerState.realm, true);
              await refreshProgression();
              showToast("Save restored successfully.");
            } catch {
              showToast("Could not restore that backup file.");
            }
          }}
          onResetSave={async () => {
            await resetAllProgress();
            const { settings: fresh } = await ensureSeedState();
            setSettings(fresh);
            setCurrentRealm("elysium");
            controllerRef.current?.loadRealm("elysium", true);
            await refreshProgression();
            showToast("Local progress reset.");
          }}
          onSelectCompanion={(id) => {
            void updateSettings({ companionLuminId: id });
            showToast(id ? "Lumin companion summoned!" : "Lumin resting in Animora.");
          }}
          onRenameCreature={async (id, customName) => {
            await db.creaturesSeen.update(id, { customName });
            await refreshProgression();
          }}
          onDeletePhoto={async (id) => {
            await db.photos.delete(id);
            await refreshProgression();
          }}
          onImportLocalPhoto={async (file) => {
            await db.photos.put({
              id: `import-${Date.now()}`,
              caption: file.name.replace(/\.[^.]+$/, ""),
              realm: "memoria",
              blob: file,
              takenAt: Date.now(),
            });
            await awardStar("memoria-first-exhibit");
            await refreshProgression();
            showToast("Photo added privately to Memoria!");
          }}
          onCraftItem={async (recipeId) => {
            const recipe = JEWELRY_RECIPES.find((r) => r.id === recipeId);
            if (!recipe) return;
            await db.craftedItems.put({
              id: recipe.id,
              name: recipe.name,
              kind: recipe.kind,
              equipped: true,
              craftedAt: Date.now(),
            });
            await awardStar(recipe.starId);
            soundEngine.playStarChime();
            showToast(`Crafted & equipped ${recipe.name}!`);
            await refreshProgression();
          }}
          onToggleEquip={async (itemId) => {
            const item = await db.craftedItems.get(itemId);
            if (!item) return;
            await db.craftedItems.update(itemId, { equipped: !item.equipped });
            await refreshProgression();
          }}
          onSaveMelody={async (title, grid, bpm) => {
            await db.melodies.put({
              id: `mel-${Date.now()}`,
              title,
              grid,
              bpm,
              createdAt: Date.now(),
            });
            await awardStar("melodia-original-tune");
            soundEngine.playMelodyGrid(grid, bpm);
            showToast(`Saved "${title}" to The Melody Weaver!`);
            await refreshProgression();
          }}
          onToggleDecor={async (id) => {
            const existing = await db.sanctuaryDecor.get(id);
            const itemDef = SANCTUARY_ITEMS.find((s) => s.id === id);
            await db.sanctuaryDecor.put({
              id,
              placed: !(existing?.placed ?? false),
              updatedAt: Date.now(),
            });
            showToast(`${existing?.placed ? "Stored" : "Placed"} ${itemDef?.name ?? id}`);
            await refreshProgression();
          }}
        />
      )}

      {ready && showIntro && (
        <IntroPlayer
          subtitlesEnabled={settings.subtitlesEnabled}
          onToggleSubtitles={() =>
            void updateSettings({ subtitlesEnabled: !settings.subtitlesEnabled })
          }
          onFinish={() => {
            setShowIntro(false);
            void updateSettings({ introWatched: true });
            soundEngine.startAmbient();
          }}
        />
      )}
    </main>
  );
}
