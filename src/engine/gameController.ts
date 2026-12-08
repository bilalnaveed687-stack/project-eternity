import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { soundEngine } from "../audio/soundEngine";
import type { OutfitPaletteDef } from "../data/crafting";
import { LUMIN_SPECIES } from "../data/lore";
import { getRealmMeta, type RealmId } from "../data/realms";
import type { GraphicsQuality, PlayerStateRecord } from "../db/eternityDb";
import { createAngelaAvatar } from "./angelaAvatar";
import { tryLoadGlbModel, type LoadedGlbAsset } from "./assetLoader";
import { createLuminCreature, type LuminCreatureRig } from "./lumins";
import { buildRealmWorld, type BuiltRealm, type InteractiveNode } from "./realmBuilders";
import { createSkyRig } from "./skyAndWater";
import { createElysiumTextures } from "./textures";

export interface ControllerCallbacks {
  onNearbyChange: (node: InteractiveNode | null) => void;
  onInteract: (node: InteractiveNode) => void;
  onConstellationClick: (id: string, name: string) => void;
  onFpsSample: (fps: number) => void;
  onPlayerSave: (state: Omit<PlayerStateRecord, "id" | "updatedAt">) => void;
  onBackPressed: () => void;
  onPhotoShortcut: () => void;
}

export class GameController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private skyRig = createSkyRig();
  private textures = createElysiumTextures();
  private angela = createAngelaAvatar();
  private angelaGlb: LoadedGlbAsset | null = null;
  private heroFillLight = new THREE.PointLight(0xfff4e2, 1.15, 7.5, 1.6);
  private flightAuraRing: THREE.Mesh;

  private currentRealmId: RealmId;
  private activeWorld: BuiltRealm | null = null;
  private companionRig: LuminCreatureRig | null = null;
  private framePhotoUrls: Record<number, string> = {};
  private nightFactor = 0.0;

  private quality: GraphicsQuality = "high";
  private paused = false;
  private pausedFrames = 0;
  private autoFollowCamera = false;
  private recenterRequested = false;
  private rafId = 0;
  private lastFrameMs = performance.now();
  private elapsedSec = 0;

  private keys = new Set<string>();
  private stickVec = { x: 0, y: 0 };
  private sprinting = false;
  private draggingLook = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointer = { x: 0, y: 0 };
  private prevGamepadButtons: boolean[] = [];

  private playerPos = new THREE.Vector3(0, 0, 12.8);
  private playerVelX = 0;
  private playerVelZ = 0;
  private verticalVelY = 0;
  private ascending = false;
  private isGrounded = true;
  private playerYaw = Math.PI;
  private cameraYaw = 0;
  private cameraPitch = 0.04;
  private cameraDist = 7.8;
  private cameraFocus = new THREE.Vector3(0, 2.1, 12.8);
  private raycaster = new THREE.Raycaster();
  private nearbyId: string | null = null;

  private fpsAccum = 0;
  private fpsFrames = 0;
  private saveTimer = 0;
  private callbacks: ControllerCallbacks;

  constructor(
    container: HTMLElement,
    initialState: PlayerStateRecord,
    initialQuality: GraphicsQuality,
    callbacks: ControllerCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = initialQuality;
    this.currentRealmId = initialState.realm;

    this.playerPos.set(initialState.x, initialState.y, initialState.z);
    this.playerYaw = initialState.yaw;
    this.cameraYaw = initialState.cameraYaw;
    this.cameraPitch = THREE.MathUtils.clamp(initialState.cameraPitch, -0.25, 0.90);

    this.renderer = new THREE.WebGLRenderer({
      antialias: initialQuality !== "low",
      powerPreference: "high-performance",
      preserveDrawingBuffer: true, // Enables zero-glitch WebGL canvas Photo Mode snapshots on iOS/Android/Desktop
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.90;
    this.renderer.shadowMap.enabled = initialQuality !== "low";
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.1, 340);
    this.flightAuraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.032, 10, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.flightAuraRing.rotation.x = Math.PI / 2;
    this.scene.add(this.skyRig.skyMesh);
    this.scene.add(this.angela.root);
    this.scene.add(this.heroFillLight);
    this.scene.add(this.flightAuraRing);

    this.loadRealm(this.currentRealmId, false);
    this.applyQuality(initialQuality);
    this.handleResize();
    this.bindEvents();
    void this.tryUpgradeAngelaModel();
    this.loop();
  }

  private async tryUpgradeAngelaModel(): Promise<void> {
    const asset = await tryLoadGlbModel("/models/angela.glb", 1.72);
    if (!asset) return;
    // Hide procedural body children and attach the high-craft 3D GLB model cleanly
    for (const child of this.angela.root.children) {
      child.visible = false;
    }
    this.angela.root.add(asset.scene);
    this.angelaGlb = asset;
  }

  public loadRealm(realmId: RealmId, resetToSpawn = true): void {
    this.currentRealmId = realmId;
    if (this.activeWorld) {
      this.scene.remove(this.activeWorld.group);
    }
    const meta = getRealmMeta(realmId);
    this.skyRig.applyRealmSky(meta, this.renderer, this.scene);
    this.nightFactor = this.skyRig.getNightFactor();
    this.activeWorld = buildRealmWorld(realmId, this.textures, this.framePhotoUrls);
    this.activeWorld.setNightFactor(this.nightFactor);
    this.scene.add(this.activeWorld.group);

    if (resetToSpawn) {
      this.playerPos.set(meta.spawn[0], meta.spawn[1], meta.spawn[2]);
      this.playerYaw = Math.PI;
      this.cameraYaw = 0;
    }
    this.verticalVelY = 0;
    this.ascending = false;
    this.isGrounded = true;
    this.resolvePlayerCollisions();
    this.playerPos.y = this.activeWorld.getTerrainHeight(this.playerPos.x, this.playerPos.z);
    this.angela.root.position.copy(this.playerPos);
    this.angela.root.rotation.y = this.playerYaw;
    // Soft MLBB hero fill/rim light tracks behind-above Angela so her ivory silk & face stay luminous Day & Night!
    this.heroFillLight.position.set(
      this.playerPos.x + Math.sin(this.cameraYaw) * 1.9,
      this.playerPos.y + 2.15,
      this.playerPos.z + Math.cos(this.cameraYaw) * 1.9,
    );
    this.nearbyId = null;
    this.callbacks.onNearbyChange(null);
    soundEngine.setRealm(realmId);

    if (this.companionRig) {
      this.companionRig.root.position.set(this.playerPos.x + 1.4, this.playerPos.y, this.playerPos.z + 1.2);
    }
  }

  public setOutfitPalette(palette: OutfitPaletteDef): void {
    this.angela.setOutfitPalette(palette);
  }

  public setEquippedJewelry(equippedIds: Set<string>): void {
    this.angela.setEquippedJewelry(equippedIds);
  }

  public setCompanionLumin(luminId: string | null): void {
    if (this.companionRig) {
      this.scene.remove(this.companionRig.root);
      this.companionRig = null;
    }
    if (!luminId) return;
    const sp = LUMIN_SPECIES.find((item) => item.id === luminId);
    if (!sp) return;
    this.companionRig = createLuminCreature(sp);
    this.companionRig.root.position.set(this.playerPos.x + 1.5, this.playerPos.y, this.playerPos.z + 1.2);
    this.scene.add(this.companionRig.root);
  }

  public setFramePhotoUrls(map: Record<number, string>): void {
    this.framePhotoUrls = map;
    for (const [k, url] of Object.entries(map)) {
      this.activeWorld?.updateFrameTexture(Number(k), url);
    }
  }

  public setDayNight(isNight: boolean): void {
    this.nightFactor = isNight ? 1.0 : 0.0;
    this.skyRig.setNightFactor(this.nightFactor, this.renderer, this.scene);
    this.activeWorld?.setNightFactor(this.nightFactor);
  }

  public setActiveConstellation(id: string | null): void {
    this.skyRig.setActiveConstellation(id);
  }

  public adjustZoom(delta: number): void {
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + delta, 2.2, 15.0);
  }

  /** Jump cleanly over low obstacles (benches, garden planters, curbs, steps)! */
  public triggerJump(): void {
    if (this.paused) return;
    if (this.isGrounded) {
      this.verticalVelY = 7.4;
      this.isGrounded = false;
      this.angelaGlb?.playOneShot("jump");
    }
  }

  /** Ascend smoothly into the sky (3-finger hand gesture, Q key, or Touch Fly button)! */
  public setAscending(active: boolean): void {
    this.ascending = active;
  }

  /** Raycasts into the 3D sky from normalized screen coords [0..1] to click/pinch constellations. */
  public tryPickSkyConstellation(normX: number, normY: number): boolean {
    const ndc = new THREE.Vector2(normX * 2 - 1, -(normY * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.skyRig.constellations.map((c) => c.hitMesh),
      false,
    );
    if (hits.length > 0) {
      const data = hits[0].object.userData as { constellationId?: string; constellationName?: string };
      if (data.constellationId && data.constellationName) {
        this.skyRig.setActiveConstellation(data.constellationId);
        this.callbacks.onConstellationClick(data.constellationId, data.constellationName);
        return true;
      }
    }
    return false;
  }

  public setSanctuaryDecor(placedIds: Set<string>): void {
    this.activeWorld?.setSanctuaryDecor(placedIds);
  }

  public setEverlightProgress(ratio: number): void {
    this.activeWorld?.setEverlightProgress(ratio);
  }

  public setCompletedNode(id: string, done: boolean): void {
    this.activeWorld?.setCompleted(id, done);
  }

  public captureSnapshotBlob(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (this.composer && this.quality !== "low") {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      this.renderer.domElement.toBlob((blob) => resolve(blob), "image/jpeg", 0.9);
    });
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const dpr =
      quality === "low"
        ? 1.0
        : quality === "medium"
          ? Math.min(window.devicePixelRatio || 1, 1.4)
          : Math.min(window.devicePixelRatio || 1, 2.0);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = quality !== "low";

    if (quality === "low") {
      this.composer = null;
      return;
    }

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(
      new UnrealBloomPass(
        new THREE.Vector2(width, height),
        quality === "high" ? 0.22 : 0.14,
        0.48,
        0.90,
      ),
    );
    this.composer.addPass(new OutputPass());
    this.composer.setSize(width, height);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public setVirtualStick(x: number, y: number): void {
    this.stickVec.x = x;
    this.stickVec.y = y;
  }

  public setSprinting(sprinting: boolean): void {
    this.sprinting = sprinting;
  }

  public rotateCamera(deltaX: number, deltaY: number): void {
    this.cameraYaw -= deltaX * 0.0045;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + deltaY * 0.0038, -0.32, 0.92);
  }

  /** When enabled (hand-gesture mode) the camera smoothly swings behind Angela while she walks. */
  public setAutoFollowCamera(enabled: boolean): void {
    this.autoFollowCamera = enabled;
  }

  /** Snap target: put the camera directly behind Angela. */
  public recenterCamera(): void {
    this.recenterRequested = true;
  }

  public triggerInteract(): void {
    if (this.paused || !this.nearbyId || !this.activeWorld) return;
    const node = this.activeWorld.interactables.find((item) => item.id === this.nearbyId);
    if (node) {
      this.angelaGlb?.playOneShot("interact");
      this.callbacks.onInteract(node);
    }
  }

  public saveNow(): void {
    this.callbacks.onPlayerSave({
      realm: this.currentRealmId,
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.playerYaw,
      cameraYaw: this.cameraYaw,
      cameraPitch: this.cameraPitch,
    });
  }

  private handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (!this.paused && (e.code === "KeyE" || e.code === "KeyF")) {
      this.triggerInteract();
    } else if (!this.paused && e.code === "Space") {
      e.preventDefault();
      this.triggerJump();
    } else if (!this.paused && (e.code === "KeyQ" || e.code === "PageUp")) {
      e.preventDefault();
      this.ascending = true;
    } else if (!this.paused && e.code === "KeyP") {
      this.callbacks.onPhotoShortcut();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === "KeyQ" || e.code === "PageUp") {
      this.ascending = false;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.target !== this.renderer.domElement) return;
    this.draggingLook = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointer = { x: e.clientX, y: e.clientY };
    soundEngine.startAmbient();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.draggingLook) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.rotateCamera(dx, dy);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.draggingLook && !this.paused) {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved < 8) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
        this.tryPickSkyConstellation(nx, ny);
      }
    }
    this.draggingLook = false;
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.paused) return;
    this.adjustZoom(e.deltaY * 0.004);
  };

  private bindEvents(): void {
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.addEventListener("wheel", this.onWheel, { passive: true });
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
  }

  private pollGamepad(dt: number): { x: number; y: number; sprint: boolean } {
    if (typeof navigator === "undefined" || !navigator.getGamepads) {
      return { x: 0, y: 0, sprint: false };
    }
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp) return { x: 0, y: 0, sprint: false };

    const deadzone = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);
    const lx = deadzone(gp.axes[0] ?? 0);
    const ly = deadzone(gp.axes[1] ?? 0);
    const rx = deadzone(gp.axes[2] ?? 0);
    const ry = deadzone(gp.axes[3] ?? 0);

    if (!this.paused && (rx !== 0 || ry !== 0)) {
      this.rotateCamera(rx * dt * 260, ry * dt * 200);
    }

    const pressed = (idx: number) => Boolean(gp.buttons[idx]?.pressed);
    const edgeDown = (idx: number) => pressed(idx) && !this.prevGamepadButtons[idx];

    if (edgeDown(0)) this.triggerInteract(); // A / Cross
    if (edgeDown(1) || edgeDown(9)) this.callbacks.onBackPressed(); // B / Start
    if (edgeDown(3)) this.callbacks.onPhotoShortcut(); // Y / Triangle

    this.prevGamepadButtons = gp.buttons.map((b) => b.pressed);
    return { x: lx, y: ly, sprint: pressed(2) || pressed(7) };
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;

    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.callbacks.onFpsSample(Math.round(this.fpsFrames / this.fpsAccum));
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    const gpInput = this.pollGamepad(dt);

    // While the intro cinematic or a full-screen menu is open, skip GPU rendering entirely so
    // video decoding and UI stay perfectly smooth on integrated GPUs / phones / TVs.
    if (this.paused) {
      this.pausedFrames += 1;
      if (this.pausedFrames > 2) return;
    } else {
      this.pausedFrames = 0;
    }

    if (!this.paused && this.activeWorld) {
      this.elapsedSec += dt;
      this.updatePlayer(dt, gpInput);
      const camForward = new THREE.Vector3();
      this.camera.getWorldDirection(camForward);
      this.skyRig.update(this.elapsedSec, dt, this.playerPos, camForward);
      this.activeWorld.update(this.elapsedSec, dt);
      if (this.companionRig) {
        this.companionRig.update(this.elapsedSec, dt, this.playerPos);
      }

      this.saveTimer += dt;
      if (this.saveTimer >= 3.0) {
        this.saveTimer = 0;
        this.saveNow();
      }
    }

    if (this.composer && this.quality !== "low") {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private updatePlayer(dt: number, gp: { x: number; y: number; sprint: boolean }): void {
    if (!this.activeWorld) return;
    let inputX = this.stickVec.x + gp.x;
    let inputY = this.stickVec.y + gp.y;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) inputX -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) inputX += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) inputY -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) inputY += 1;

    const len = Math.hypot(inputX, inputY);
    const sprint = this.sprinting || gp.sprint || this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const maxSpeed = sprint ? 6.8 : 4.2;

    let targetVx = 0;
    let targetVz = 0;
    if (len > 0.06) {
      const nx = inputX / Math.max(1, len);
      const ny = inputY / Math.max(1, len);
      const spd = maxSpeed * Math.min(1, len);
      const sinY = Math.sin(this.cameraYaw);
      const cosY = Math.cos(this.cameraYaw);
      targetVx = (nx * cosY + ny * sinY) * spd;
      targetVz = (-nx * sinY + ny * cosY) * spd;
    }

    // Smooth MLBB-style acceleration & braking damping (zero sudden jerky snap!)
    const accel = len > 0.06 ? 11.5 : 14.0;
    const blend = Math.min(1, dt * accel);
    this.playerVelX += (targetVx - this.playerVelX) * blend;
    this.playerVelZ += (targetVz - this.playerVelZ) * blend;

    const currentSpeed = Math.hypot(this.playerVelX, this.playerVelZ);
    if (currentSpeed > 0.04) {
      this.playerPos.x += this.playerVelX * dt;
      this.playerPos.z += this.playerVelZ * dt;

      const targetYaw = Math.atan2(this.playerVelX, this.playerVelZ);
      let deltaYaw = targetYaw - this.playerYaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      this.playerYaw += deltaYaw * Math.min(1, dt * 11);

      if (this.isGrounded) {
        soundEngine.playFootstep(sprint);
      }
    }

    // Smooth vertical physics: Jump over benches/obstacles + 3-Finger / Key-Q Celestial Ascend (Flight)!
    const wantAscend = this.ascending || this.keys.has("KeyQ") || this.keys.has("PageUp");
    const terrainBaseY = this.activeWorld.getTerrainHeight(this.playerPos.x, this.playerPos.z);

    if (wantAscend) {
      this.isGrounded = false;
      this.verticalVelY += (4.8 - this.verticalVelY) * Math.min(1, dt * 8.0);
      this.playerPos.y = Math.min(terrainBaseY + 14.5, this.playerPos.y + this.verticalVelY * dt);
    } else if (!this.isGrounded || this.verticalVelY > 0) {
      const gravity = this.playerPos.y > terrainBaseY + 2.2 ? 9.5 : 18.0;
      this.verticalVelY = Math.max(-7.5, this.verticalVelY - gravity * dt);
      this.playerPos.y += this.verticalVelY * dt;
    }

    // Always enforce perimeter boundary & 3D height-aware solid collisions EVERY frame (zero clipping!)
    const r = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (r > this.activeWorld.boundaryRadius) {
      const s = this.activeWorld.boundaryRadius / r;
      this.playerPos.x *= s;
      this.playerPos.z *= s;
    }
    this.resolvePlayerCollisions();

    // Compute exact ground + standable obstacle top height (benches, bridges, dunes, dais steps!)
    const supportY = this.getSupportHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (!wantAscend) {
      if (this.playerPos.y <= supportY + 0.04 && this.verticalVelY <= 0) {
        this.playerPos.y = supportY;
        this.verticalVelY = 0;
        this.isGrounded = true;
      } else if (this.isGrounded && supportY < this.playerPos.y - 0.35) {
        // Walked off a bench or high ledge -> gently drop down with gravity!
        this.isGrounded = false;
      } else if (this.isGrounded) {
        // Smoothly step up/down bridge planks, stairs & sand dune slopes!
        this.playerPos.y += (supportY - this.playerPos.y) * Math.min(1, dt * 22);
      }
    }

    // Celestial golden ring glow beneath Angela while ascending/hovering in the air
    const airHeight = Math.max(0, this.playerPos.y - supportY);
    const auraMat = this.flightAuraRing.material as THREE.MeshBasicMaterial;
    const targetAura = wantAscend || airHeight > 0.8 ? 0.72 : 0.0;
    auraMat.opacity += (targetAura - auraMat.opacity) * Math.min(1, dt * 8);
    this.flightAuraRing.visible = auraMat.opacity > 0.02;
    this.flightAuraRing.position.set(this.playerPos.x, this.playerPos.y + 0.08, this.playerPos.z);
    this.flightAuraRing.rotation.z += dt * 2.2;

    // Camera follow-behind (hand-gesture mode) and recenter requests
    const behindYaw = this.playerYaw + Math.PI;
    let yawGap = behindYaw - this.cameraYaw;
    while (yawGap > Math.PI) yawGap -= Math.PI * 2;
    while (yawGap < -Math.PI) yawGap += Math.PI * 2;
    if (this.recenterRequested) {
      this.cameraYaw += yawGap * Math.min(1, dt * 6);
      if (Math.abs(yawGap) < 0.02) this.recenterRequested = false;
    } else if (this.autoFollowCamera && currentSpeed > 0.2) {
      this.cameraYaw += yawGap * Math.min(1, dt * 1.6);
    }

    this.angela.root.position.copy(this.playerPos);
    this.angela.root.rotation.y = this.playerYaw;
    // Soft MLBB hero fill/rim light tracks behind-above Angela so her ivory silk & face stay luminous Day & Night!
    this.heroFillLight.position.set(
      this.playerPos.x + Math.sin(this.cameraYaw) * 1.9,
      this.playerPos.y + 2.15,
      this.playerPos.z + Math.cos(this.cameraYaw) * 1.9,
    );
    if (this.angelaGlb?.mixer) {
      if (currentSpeed > 5.0) {
        this.angelaGlb.setAnimState("run", currentSpeed / 6.2);
      } else if (currentSpeed > 0.2) {
        this.angelaGlb.setAnimState("walk", currentSpeed / 3.8);
      } else {
        this.angelaGlb.setAnimState("idle", 1.0);
      }
      this.angelaGlb.update(dt);
    } else {
      this.angela.update(dt, currentSpeed, this.elapsedSec);
    }

    const camDist = this.cameraDist;
    const horizDist = camDist * Math.cos(this.cameraPitch);
    const camHeight = camDist * Math.sin(this.cameraPitch) + 1.55;
    const camX = this.playerPos.x + Math.sin(this.cameraYaw) * horizDist;
    const camZ = this.playerPos.z + Math.cos(this.cameraYaw) * horizDist;
    const targetCamPos = new THREE.Vector3(
      camX,
      Math.max(this.activeWorld.getTerrainHeight(camX, camZ) + 0.7, this.playerPos.y + camHeight),
      camZ,
    );

    this.camera.position.lerp(targetCamPos, Math.min(1, dt * 9));
    this.cameraFocus.lerp(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 2.15, this.playerPos.z),
      Math.min(1, dt * 12),
    );
    this.camera.lookAt(this.cameraFocus);

    let closest: InteractiveNode | null = null;
    let bestDist = 3.4;
    for (const node of this.activeWorld.interactables) {
      const d = this.playerPos.distanceTo(node.position);
      if (d < bestDist) {
        bestDist = d;
        closest = node;
      }
    }
    const nextId = closest?.id ?? null;
    if (nextId !== this.nearbyId) {
      this.nearbyId = nextId;
      this.callbacks.onNearbyChange(closest);
    }
  }

  /** Returns the highest standable surface (terrain, bridge, sand dune, or top of a jumped-onto bench/box). */
  private getSupportHeight(x: number, z: number, currentFeetY: number): number {
    if (!this.activeWorld) return 0;
    let bestY = this.activeWorld.getTerrainHeight(x, z);
    const pr = 0.42;
    for (const b of this.activeWorld.boxColliders) {
      if (
        x + pr >= b.minX &&
        x - pr <= b.maxX &&
        z + pr >= b.minZ &&
        z - pr <= b.maxZ &&
        b.maxY <= currentFeetY + 0.24 &&
        b.maxY > bestY
      ) {
        bestY = b.maxY;
      }
    }
    for (const col of this.activeWorld.colliders) {
      if (col.bridgeBypass && Math.abs(z + 5.0) <= 1.55 && Math.abs(x) <= 8.5) continue;
      const d = Math.hypot(x - col.x, z - col.z);
      if (d < col.radius + pr * 0.6 && col.maxY <= currentFeetY + 0.24 && col.maxY > bestY) {
        bestY = col.maxY;
      }
    }
    return bestY;
  }

  /**
   * Complete 3D Height-Aware Circle + AABB Box Collision Physics:
   * - Stops Angela from passing through ANY solid object at her elevation (portals stay open!).
   * - Allows jumping cleanly OVER low obstacles (benches, planters, rims) AND flying over tall ones!
   * - Allows walking cleanly across the elevated arched Animora pond bridge!
   */
  private resolvePlayerCollisions(): void {
    if (!this.activeWorld) return;
    const playerRadius = 0.50;
    const feetY = this.playerPos.y;
    const headY = feetY + 1.72;

    for (let pass = 0; pass < 3; pass += 1) {
      // 1. Circle colliders (Eternity tree, NPCs, pools, crystal clusters, arch pillars, tables)
      for (const col of this.activeWorld.colliders) {
        // Allow walking over the Animora arched bridge above the pond!
        if (col.bridgeBypass && Math.abs(this.playerPos.z + 5.0) <= 1.55 && Math.abs(this.playerPos.x) <= 8.5) {
          continue;
        }
        // Jumping / ascending cleanly clears obstacles whose top is below Angela's feet!
        if (feetY >= col.maxY - 0.14) continue;

        const dx = this.playerPos.x - col.x;
        const dz = this.playerPos.z - col.z;
        const minDist = col.radius + playerRadius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          const d = Math.sqrt(dSq) || 0.001;
          const push = minDist - d;
          this.playerPos.x += (dx / d) * push;
          this.playerPos.z += (dz / d) * push;
        }
      }

      // 2. Exact 3D AABB Box colliders auto-extracted from every SOLID_ mesh in Blender world_<realm>.glb
      for (const b of this.activeWorld.boxColliders) {
        // Skip obstacles completely below Angela's feet (she jumped/flew over them!) or above her head
        if (feetY >= b.maxY - 0.14 || headY <= b.minY + 0.05) continue;

        const closestX = THREE.MathUtils.clamp(this.playerPos.x, b.minX, b.maxX);
        const closestZ = THREE.MathUtils.clamp(this.playerPos.z, b.minZ, b.maxZ);
        const dx = this.playerPos.x - closestX;
        const dz = this.playerPos.z - closestZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < playerRadius * playerRadius) {
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const push = playerRadius - d;
            this.playerPos.x += (dx / d) * push;
            this.playerPos.z += (dz / d) * push;
          } else {
            const dl = Math.abs(this.playerPos.x - b.minX);
            const dr = Math.abs(b.maxX - this.playerPos.x);
            const dtz = Math.abs(this.playerPos.z - b.minZ);
            const dbz = Math.abs(b.maxZ - this.playerPos.z);
            const m = Math.min(dl, dr, dtz, dbz);
            if (m === dl) this.playerPos.x = b.minX - playerRadius;
            else if (m === dr) this.playerPos.x = b.maxX + playerRadius;
            else if (m === dtz) this.playerPos.z = b.minZ - playerRadius;
            else this.playerPos.z = b.maxZ + playerRadius;
          }
        }
      }
    }
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.saveNow();
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.skyRig.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
