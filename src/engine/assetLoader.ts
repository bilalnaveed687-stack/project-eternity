import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetUrl } from "../utils/assetUrl";

export type CharacterAnimState = "idle" | "walk" | "run" | "interact" | "jump";

export interface LoadedGlbAsset {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  actions: Map<string, THREE.AnimationAction>;
  setAnimState: (state: CharacterAnimState, speedScale?: number) => void;
  playOneShot: (state: "interact" | "jump") => void;
  update: (dt: number) => void;
}

let sharedGltfLoader: GLTFLoader | null = null;
const propTemplateCache = new Map<string, Promise<THREE.Group | null>>();

function getGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath(assetUrl("/draco/"));
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    sharedGltfLoader = loader;
  }
  return sharedGltfLoader;
}

function sanitizeGlbMaterials(root: THREE.Object3D, options?: { emissiveTint?: number; emissiveIntensity?: number }): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const rawMat of mats) {
      const mat = rawMat as THREE.MeshStandardMaterial;
      if (!mat || !("isMeshStandardMaterial" in mat)) continue;
      // Fix glTF default metallicFactor=1.0 without metalnessMap (which turns diffuse black!)
      if (!mat.metalnessMap && mat.metalness > 0.82) {
        mat.metalness = 0.06;
      }
      if (!mat.roughnessMap && mat.roughness > 0.92) {
        mat.roughness = 0.62;
      }
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.color.setHex(0xffffff);
      }
      // Alpha-cutout foliage (Golden Eternity leaves, Sakura blossoms, Cypress needles): crisp double-sided leaves!
      if (mat.alphaTest > 0 || mat.transparent) {
        mat.side = THREE.DoubleSide;
        if (mat.alphaTest > 0) {
          mat.alphaTest = Math.max(0.32, mat.alphaTest);
          mat.depthWrite = true;
        }
      }
      mat.envMapIntensity = 0.92;
      if (options?.emissiveTint !== undefined && options.emissiveIntensity) {
        mat.emissive = new THREE.Color(options.emissiveTint);
        mat.emissiveMap = mat.map ?? null;
        mat.emissiveIntensity = options.emissiveIntensity;
      }
      mat.needsUpdate = true;
    }
  });
}

function normalizeRootToHeight(
  root: THREE.Group,
  targetHeight?: number,
  matOptions?: { emissiveTint?: number; emissiveIntensity?: number },
): void {
  sanitizeGlbMaterials(root, matOptions);

  if (targetHeight && targetHeight > 0) {
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 0.001) {
      const scale = targetHeight / size.y;
      root.scale.setScalar(scale);
      const scaledBox = new THREE.Box3().setFromObject(root);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      root.position.x -= center.x;
      root.position.z -= center.z;
      root.position.y -= scaledBox.min.y;
    }
  }
}

function matchClip(clips: THREE.AnimationClip[], pattern: RegExp): THREE.AnimationClip | null {
  return clips.find((c) => pattern.test(c.name)) ?? null;
}

const ASSET_CACHE_BUST = "v10";

function withCacheBust(url: string): string {
  const resolved = assetUrl(url);
  return resolved.includes("?") ? `${resolved}&cb=${ASSET_CACHE_BUST}` : `${resolved}?cb=${ASSET_CACHE_BUST}`;
}

/**
 * Loads a rigged & animated character GLB (Tripo3D / Meshy / Blender / Mixamo) from /models/*.glb
 * and builds an MLBB-style crossfading Animation State Machine (Idle / Walk / Run / Interact / Jump).
 */
export async function tryLoadGlbModel(
  url: string,
  targetHeight?: number,
): Promise<LoadedGlbAsset | null> {
  try {
    const bustUrl = withCacheBust(url);
    const head = await fetch(bustUrl, { method: "HEAD", cache: "no-store" });
    if (!head.ok) return null;
    const contentType = head.headers.get("content-type") ?? "";
    if (contentType.includes("text/html")) return null;

    const loader = getGltfLoader();
    const gltf = await loader.loadAsync(bustUrl);
    const root = gltf.scene;
    normalizeRootToHeight(root, targetHeight);

    const clips = gltf.animations ?? [];
    const mixer = clips.length > 0 ? new THREE.AnimationMixer(root) : null;
    const actions = new Map<string, THREE.AnimationAction>();

    const stateActions = new Map<CharacterAnimState, THREE.AnimationAction>();
    if (mixer && clips.length > 0) {
      for (const clip of clips) {
        actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
      }
      const idleClip = matchClip(clips, /idle|stand|breath/i) ?? clips[0];
      const walkClip = matchClip(clips, /walk|move|locomotion/i) ?? idleClip;
      const runClip = matchClip(clips, /run|sprint|dash|jog/i) ?? walkClip;
      const interactClip = matchClip(clips, /wave|greet|interact|cast|magic|action/i);
      const jumpClip = matchClip(clips, /jump|hop|leap/i);

      stateActions.set("idle", mixer.clipAction(idleClip));
      stateActions.set("walk", mixer.clipAction(walkClip));
      stateActions.set("run", mixer.clipAction(runClip));
      if (interactClip) stateActions.set("interact", mixer.clipAction(interactClip));
      if (jumpClip) stateActions.set("jump", mixer.clipAction(jumpClip));

      stateActions.get("idle")?.play();
    }

    let currentState: CharacterAnimState = "idle";
    let oneShotTimer = 0;

    const transitionTo = (nextState: CharacterAnimState, fadeSec = 0.22, loopOnce = false) => {
      const nextAction = stateActions.get(nextState);
      if (!nextAction) return;
      const prevAction = stateActions.get(currentState);
      if (prevAction === nextAction && !loopOnce) return;

      nextAction.reset();
      nextAction.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
      nextAction.clampWhenFinished = loopOnce;
      nextAction.play();
      if (prevAction && prevAction !== nextAction) {
        prevAction.crossFadeTo(nextAction, fadeSec, false);
      }
      currentState = nextState;
    };

    return {
      scene: root,
      mixer,
      clips,
      actions,
      setAnimState: (state, speedScale = 1) => {
        if (!mixer || oneShotTimer > 0) return;
        const resolved = stateActions.has(state) ? state : "idle";
        transitionTo(resolved, 0.2);
        const act = stateActions.get(resolved);
        if (act) act.timeScale = THREE.MathUtils.clamp(speedScale, 0.55, 1.7);
      },
      playOneShot: (state) => {
        if (!mixer || !stateActions.has(state)) return;
        const act = stateActions.get(state)!;
        oneShotTimer = Math.max(0.6, act.getClip().duration * 0.9);
        transitionTo(state, 0.14, true);
      },
      update: (dt) => {
        if (!mixer) return;
        if (oneShotTimer > 0) {
          oneShotTimer = Math.max(0, oneShotTimer - dt);
        }
        mixer.update(dt);
      },
    };
  } catch {
    return null;
  }
}

/**
 * Cached loader for environment / realm hero props (/models/everlight.glb, /models/melodia_harp.glb, etc.).
 * Returns null cleanly if the model has not been generated yet.
 */
async function loadCachedPropTemplate(url: string): Promise<THREE.Group | null> {
  if (!propTemplateCache.has(url)) {
    const promise = (async () => {
      try {
        const bustUrl = withCacheBust(url);
        const head = await fetch(bustUrl, { method: "HEAD", cache: "no-store" });
        if (!head.ok) return null;
        const ct = head.headers.get("content-type") ?? "";
        if (ct.includes("text/html")) return null;
        const gltf = await getGltfLoader().loadAsync(bustUrl);
        return gltf.scene;
      } catch {
        return null;
      }
    })();
    propTemplateCache.set(url, promise);
  }
  return propTemplateCache.get(url) ?? null;
}

/**
 * Attempts to swap a procedural placeholder group with a real sculpted GLB prop in-place.
 * If the GLB exists in /models/, hides all placeholder children and mounts the normalized 3D mesh.
 */
export function tryMountGlbProp(
  placeholderGroup: THREE.Group,
  url: string,
  targetHeight: number,
  rotYOffset = 0,
  matOptions?: { emissiveTint?: number; emissiveIntensity?: number },
  onMounted?: (clone: THREE.Group) => void,
  autoBoxCollider?: { target: ExtractedBoxCollider[]; mode?: "full" | "trunk" },
): void {
  void loadCachedPropTemplate(url).then((template) => {
    if (!template) return;
    const clone = template.clone(true);
    // Clone materials per instance so per-prop emissive / day-night glow works cleanly
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.material) {
        m.material = Array.isArray(m.material)
          ? m.material.map((mm) => mm.clone())
          : m.material.clone();
      }
    });
    normalizeRootToHeight(clone, targetHeight, matOptions);
    clone.rotation.y += rotYOffset;
    for (const child of placeholderGroup.children) {
      child.visible = false;
    }
    placeholderGroup.add(clone);
    placeholderGroup.updateMatrixWorld(true);
    if (autoBoxCollider) {
      const box = new THREE.Box3().setFromObject(clone);
      if (autoBoxCollider.mode === "trunk") {
        // Use central trunk footprint (38% width) so player walks beneath leafy canopy but NEVER through trunk!
        const cx = (box.min.x + box.max.x) * 0.5;
        const cz = (box.min.z + box.max.z) * 0.5;
        const rx = Math.max(0.45, (box.max.x - box.min.x) * 0.19);
        const rz = Math.max(0.45, (box.max.z - box.min.z) * 0.19);
        autoBoxCollider.target.push({
          minX: cx - rx,
          maxX: cx + rx,
          minZ: cz - rz,
          maxZ: cz + rz,
          minY: box.min.y,
          maxY: box.max.y,
        });
      } else {
        autoBoxCollider.target.push({
          minX: box.min.x,
          maxX: box.max.x,
          minZ: box.min.z,
          maxZ: box.max.z,
          minY: box.min.y,
          maxY: box.max.y,
        });
      }
    }
    onMounted?.(clone);
  });
}

export interface ExtractedBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface WalkableSurfaceEntry {
  mesh: THREE.Mesh;
  box: THREE.Box3;
}

/**
 * Mounts a full 1:1 Blender-built 3D realm environment (.glb) directly at world origin (0,0,0)
 * without rescaling, hides fallback ground meshes, automatically extracts exact 3D AABB colliders
 * for every "SOLID_" mesh (with real maxY height so Angela can jump OVER low benches/planters!),
 * AND extracts all elevated "WALKABLE_" surfaces (bridges, stairs, sand dunes, terraces) so Angela
 * smoothly climbs bridges & walks ON TOP of dunes without ever clipping into sand or stone!
 */
export function tryMountWorldScene(
  worldHolder: THREE.Group,
  url: string,
  fallbackObjects: THREE.Object3D[] = [],
  onBoxCollidersExtracted?: (boxes: ExtractedBoxCollider[]) => void,
  onWalkableSurfacesExtracted?: (surfaces: WalkableSurfaceEntry[]) => void,
): void {
  void loadCachedPropTemplate(url).then((template) => {
    if (!template) return;
    const clone = template.clone(true);
    sanitizeGlbMaterials(clone);
    for (const fb of fallbackObjects) {
      fb.visible = false;
    }
    worldHolder.add(clone);
    worldHolder.updateMatrixWorld(true);

    const getTagPrefix = (node: THREE.Object3D | null): string => {
      let cur: THREE.Object3D | null = node;
      while (cur && cur !== clone) {
        const up = (cur.name || "").toUpperCase();
        if (up.startsWith("SOLID_")) return "SOLID_";
        if (up.startsWith("WALKABLE_")) return "WALKABLE_";
        cur = cur.parent;
      }
      return "";
    };

    const boxes: ExtractedBoxCollider[] = [];
    const walkables: WalkableSurfaceEntry[] = [];

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const prefix = getTagPrefix(mesh);
      if (prefix === "SOLID_" && onBoxCollidersExtracted) {
        const box = new THREE.Box3().setFromObject(mesh);
        // Register obstacles above ground (including tall walls & jumpable benches/planters!)
        if (box.max.y < 0.22 || box.min.y > 16.0) return;
        boxes.push({
          minX: box.min.x,
          maxX: box.max.x,
          minZ: box.min.z,
          maxZ: box.max.z,
          minY: box.min.y,
          maxY: box.max.y,
        });
      } else if (prefix === "WALKABLE_" && onWalkableSurfacesExtracted) {
        const nm = (mesh.name || mesh.parent?.name || "").toUpperCase();
        // Skip flat island floor / cliff underside — only raycast elevated dunes, bridges, stairs, mounds, terraces!
        if (nm.includes("ISLANDFLOOR") || nm.includes("CLIFFUNDERSIDE") || nm.includes("ISLANDRIM")) return;
        const box = new THREE.Box3().setFromObject(mesh);
        if (box.max.y > 0.04) {
          walkables.push({ mesh, box });
        }
      }
    });

    if (onBoxCollidersExtracted) onBoxCollidersExtracted(boxes);
    if (onWalkableSurfacesExtracted) onWalkableSurfacesExtracted(walkables);
  });
}
