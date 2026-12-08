import * as THREE from "three";
import { LUMIN_SPECIES } from "../data/lore";
import type { RealmId } from "../data/realms";
import {
  tryMountGlbProp,
  tryMountWorldScene,
  type ExtractedBoxCollider,
  type WalkableSurfaceEntry,
} from "./assetLoader";
import { createLuminCreature, type LuminCreatureRig } from "./lumins";
import { createReflectivePool } from "./skyAndWater";
import type { MaterialTextureSet } from "./textures";

export type InteractionKind =
  | "star"
  | "tablet"
  | "lumin"
  | "crafting"
  | "composer"
  | "sanctuary"
  | "portal"
  | "vault"
  | "gem"
  | "npc"
  | "photo_frame"
  | "carving";

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
  maxY: number;
  bridgeBypass?: boolean;
}

export interface InteractiveNode {
  id: string;
  kind: InteractionKind;
  title: string;
  promptLabel: string;
  position: THREE.Vector3;
  beacon?: THREE.Object3D;
  targetRealm?: RealmId;
  elyrianWord?: string;
  luminId?: string;
  gemId?: string;
  frameSlot?: number;
  npcName?: string;
  npcRole?: string;
  npcLines?: string[];
  completed: boolean;
}

export interface BuiltRealm {
  group: THREE.Group;
  interactables: InteractiveNode[];
  colliders: CircleCollider[];
  boxColliders: ExtractedBoxCollider[];
  lumins: LuminCreatureRig[];
  boundaryRadius: number;
  getTerrainHeight: (x: number, z: number) => number;
  setCompleted: (id: string, done: boolean) => void;
  setEverlightProgress: (ratio: number) => void;
  setNightFactor: (night: number) => void;
  setSanctuaryDecor: (placedIds: Set<string>) => void;
  updateFrameTexture: (slot: number, url: string) => void;
  update: (elapsedSec: number, dt: number) => void;
}

/**
 * True organic hand-carved bark etching reading "Bilal ♥ Angela" with delicate vine flourishes
 * directly on the Eternity Tree trunk — transparent outer alpha, ZERO rectangular banner or frame!
 */
function createBilalAngelaCarvingPlaque(): {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
} {
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = 512;
  colorCanvas.height = 256;
  const ctx = colorCanvas.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 256);

  // Subtle carved wooden vine flourishes framing the carving (NO rectangle / NO banner!)
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const drawCarvedFlourish = (y: number, flip: number) => {
    ctx.beginPath();
    ctx.moveTo(96, y);
    ctx.bezierCurveTo(165, y - 18 * flip, 215, y + 14 * flip, 256, y - 6 * flip);
    ctx.bezierCurveTo(297, y + 14 * flip, 347, y - 18 * flip, 416, y);
    // Dark recessed bark knife-cut shadow
    ctx.strokeStyle = "rgba(28, 16, 8, 0.92)";
    ctx.lineWidth = 7;
    ctx.stroke();
    // Inner warm carved wood sap groove
    ctx.strokeStyle = "#f2cf7e";
    ctx.lineWidth = 2.6;
    ctx.stroke();
  };
  drawCarvedFlourish(66, 1);
  drawCarvedFlourish(194, -1);

  // Hand-carved calligraphic heart at center
  const drawCarvedHeart = (cx: number, cy: number, s: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.72);
    ctx.bezierCurveTo(cx - s * 1.15, cy - s * 0.05, cx - s * 0.95, cy - s * 1.05, cx, cy - s * 0.36);
    ctx.bezierCurveTo(cx + s * 0.95, cy - s * 1.05, cx + s * 1.15, cy - s * 0.05, cx, cy + s * 0.72);
    ctx.closePath();
    ctx.fillStyle = "rgba(38, 20, 10, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(22, 11, 5, 0.95)";
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.strokeStyle = "#ffd980";
    ctx.lineWidth = 2.8;
    ctx.stroke();
  };
  drawCarvedHeart(256, 130, 26);

  // Deeply etched "Bilal" & "Angela" flanking the carved heart
  ctx.textBaseline = "middle";
  ctx.font = "italic bold 50px Georgia, Garamond, serif";

  const drawEtchedText = (text: string, x: number, align: CanvasTextAlign) => {
    ctx.textAlign = align;
    // Recessed dark knife-carved groove
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(24, 13, 6, 0.95)";
    ctx.strokeText(text, x, 130);
    // Warm inner carved wood & golden sap glow
    ctx.fillStyle = "#f8dca0";
    ctx.fillText(text, x, 130);
  };
  drawEtchedText("Bilal", 216, "right");
  drawEtchedText("Angela", 296, "left");
  ctx.restore();

  const tex = new THREE.CanvasTexture(colorCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(0xffc966),
    emissiveIntensity: 0.35,
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
    roughness: 0.78,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  // Curved flush along our sculpted Blender Golden Eternity Tree bark (zero box, zero banner!)
  const geo = new THREE.CylinderGeometry(2.36, 2.42, 0.98, 32, 1, true, -0.42, 0.84);
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, mat };
}

function createEmptyMemoryFrameTexture(slot: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, "#101b3a");
  grad.addColorStop(0.5, "#1d2c56");
  grad.addColorStop(1, "#0d1630");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  // Subtle starlight speckles
  for (let i = 0; i < 48; i += 1) {
    const sx = ((i * 97 + slot * 53) % 490) + 11;
    const sy = ((i * 67 + slot * 31) % 296) + 12;
    ctx.fillStyle = "rgba(255, 236, 178, 0.55)";
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) * 0.8 + 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate inner filigree border
  ctx.strokeStyle = "rgba(244, 207, 120, 0.65)";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 284);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe5a3";
  ctx.font = "italic 34px Georgia, serif";
  ctx.fillText(`✦ Memory Frame #${slot + 1} ✦`, 256, 134);
  ctx.fillStyle = "rgba(226, 236, 255, 0.88)";
  ctx.font = "19px Georgia, serif";
  ctx.fillText("Walk close & press E or Pinch", 256, 184);
  ctx.fillStyle = "#ffd980";
  ctx.font = "18px Georgia, serif";
  ctx.fillText("to display your own custom photo", 256, 218);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildRealmWorld(
  realmId: RealmId,
  tex: MaterialTextureSet,
  photoUrls: Record<number, string>,
): BuiltRealm {
  const group = new THREE.Group();
  const interactables: InteractiveNode[] = [];
  const colliders: CircleCollider[] = [];
  const boxColliders: ExtractedBoxCollider[] = [];
  const lumins: LuminCreatureRig[] = [];
  const animatedObjects: ((t: number, dt: number) => void)[] = [];
  const poolUpdaters: ((t: number, night: number) => void)[] = [];
  const frameMats = new Map<number, THREE.MeshBasicMaterial>();
  let currentNight = 0;

  const addCollider = (x: number, z: number, radius: number, maxY = 12.0, bridgeBypass = false) => {
    colliders.push({ x, z, radius, maxY, bridgeBypass });
  };

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.06,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: tex.marbleColor,
    roughness: 0.36,
    metalness: 0.10,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    map: tex.obsidianColor,
    roughness: 0.30,
    metalness: 0.32,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4cf78,
    roughness: 0.25,
    metalness: 0.65,
    emissive: 0x704b12,
    emissiveIntensity: 0.45,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: tex.grassColor,
    color: 0xd8f0c8,
    roughness: 0.88,
  });
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x3b4054, roughness: 0.92, side: THREE.DoubleSide });

  const islandRadius = 35;
  const walkableSurfaces: WalkableSurfaceEntry[] = [];
  const downRay = new THREE.Raycaster();
  const downOrigin = new THREE.Vector3();
  const downDir = new THREE.Vector3(0, -1, 0);

  // Exact 3D surface elevation: combines smooth analytical ground/bridge/dune heights with
  // sub-millimeter raycasting onto every mounted Blender WALKABLE_ mesh (stairs, bridges, sand dunes, terraces)!
  const getTerrainHeight = (x: number, z: number): number => {
    let h = 0.0;
    const r = Math.hypot(x, z);
    if (realmId === "elysium") {
      if (r < 9.6) h = 0.36;
      else if (r < 11.8) h = 0.28;
    } else if (realmId === "melodia" && r < 16.5) {
      h = 0.32;
    } else if (realmId === "wanderia") {
      if (r < 7.5) h = 0.20;
      // Analytical fallback matching Blender's 3 sculpted sand dunes (Blender y=-12,-6,-18 -> Three.js z=+12,+6,+18)
      const dunes: [number, number, number][] = [
        [15, 12, 7.2],
        [22, 6, 6.5],
        [10, 18, 6.0],
      ];
      for (const [dx, dz, dr] of dunes) {
        const nx = (x - dx) / (dr * 1.28);
        const nz = (z - dz) / (dr * 1.12);
        const q = nx * nx + nz * nz;
        if (q < 1.0) {
          const surfaceY = -1.65 + Math.sqrt(1.0 - q) * dr * 0.42;
          if (surfaceY > h) h = surfaceY;
        }
      }
    } else if (realmId === "animora") {
      // Smooth walkable arched timber footbridge spanning over the Animora pond (x=-8.5..+8.5, z=-5.0±1.55)
      if (Math.abs(z + 5.0) <= 1.55 && Math.abs(x) <= 8.5) {
        const t = THREE.MathUtils.clamp((x + 8.2) / 16.4, 0, 1);
        const deckY = 0.16 + Math.sin(t * Math.PI) * 1.38;
        if (deckY > h) h = deckY;
      }
    }

    // Refine with exact Blender WALKABLE_ geometry raycast (only tests 0..2 overlapping meshes -> <0.01ms!)
    if (walkableSurfaces.length > 0) {
      downOrigin.set(x, 22, z);
      downRay.set(downOrigin, downDir);
      for (const entry of walkableSurfaces) {
        if (x < entry.box.min.x || x > entry.box.max.x || z < entry.box.min.z || z > entry.box.max.z) {
          continue;
        }
        const hits = downRay.intersectObject(entry.mesh, false);
        if (hits.length > 0 && hits[0].point.y > h) {
          h = hits[0].point.y;
        }
      }
    }
    return h;
  };

  // Fallback base terrain (automatically hidden the instant Blender's world_<realm>.glb mounts!)
  const floorMat =
    realmId === "melodia"
      ? marbleMat
      : realmId === "memoria" || realmId === "infinity"
        ? obsidianMat
        : realmId === "aurelith"
          ? new THREE.MeshStandardMaterial({ color: 0x22325c, roughness: 0.45, metalness: 0.18 })
          : grassMat;

  const groundGeo = new THREE.CircleGeometry(islandRadius, 64);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(groundGeo, floorMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  const cliff = new THREE.Mesh(new THREE.ConeGeometry(islandRadius * 0.98, 17, 28, 1, true), cliffMat);
  cliff.rotation.x = Math.PI;
  cliff.position.y = -8.52;
  group.add(cliff);

  // Mount the complete PBR-textured Blender 4.2 sculpted 3D world & auto-extract EVERY SOLID_ collider + WALKABLE_ surface!
  const blenderWorldHolder = new THREE.Group();
  group.add(blenderWorldHolder);
  tryMountWorldScene(
    blenderWorldHolder,
    `/models/world_${realmId}.glb`,
    [groundMesh, cliff],
    (boxes) => {
      for (const b of boxes) boxColliders.push(b);
    },
    (surfaces) => {
      for (const s of surfaces) walkableSurfaces.push(s);
    },
  );

  // ==========================================================
  // BALANCED CINEMATIC PER-REALM LIGHTING (ZERO OVEREXPOSURE, BRIGHT JEWELRY ATELIER!)
  // ==========================================================
  const isJewelry = realmId === "aurelith";
  const hemi = new THREE.HemisphereLight(
    isJewelry ? 0xcce4ff : 0xd6ebff,
    isJewelry ? 0x3b588e : 0x3e5942,
    isJewelry ? 1.05 : 0.72,
  );
  const sun = new THREE.DirectionalLight(isJewelry ? 0xfff5e0 : 0xfff0d4, isJewelry ? 1.72 : 1.48);
  sun.position.set(18, 28, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -32;
  sun.shadow.camera.right = 32;
  sun.shadow.camera.top = 32;
  sun.shadow.camera.bottom = -32;
  sun.shadow.bias = -0.0005;

  const rimLight = new THREE.DirectionalLight(isJewelry ? 0x8ad2ff : 0x9ec8f5, isJewelry ? 0.85 : 0.36);
  rimLight.position.set(-18, 16, -22);

  const centerTreeGlow = new THREE.PointLight(
    isJewelry ? 0xffe6b0 : 0xffd275,
    isJewelry ? 2.6 : 0.55,
    34,
    1.4,
  );
  centerTreeGlow.position.set(0, 6.2, 0);

  group.add(hemi, sun, rimLight, centerTreeGlow);

  // Dedicated warm jeweler's chandelier lights in Aurelith so every gem & table shines brightly!
  if (isJewelry) {
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pl = new THREE.PointLight(0xffe9ba, 2.2, 24, 1.3);
      pl.position.set(Math.cos(a) * 10.5, 5.2, Math.sin(a) * 10.5);
      group.add(pl);
    }
    const gemCoreLight = new THREE.PointLight(0x66c4ff, 2.5, 22, 1.3);
    gemCoreLight.position.set(0, 3.2, -3.5);
    group.add(gemCoreLight);
  }

  // Floating celestial fireflies / golden motes
  const moteCount = 260;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.random() * 28;
    motePos[i * 3] = Math.cos(a) * rad;
    motePos[i * 3 + 1] = 0.6 + Math.random() * 9.5;
    motePos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const moteColor =
    realmId === "animora" ? 0xa6ffca : realmId === "aurelith" ? 0x8ad8ff : 0xffe08e;
  const moteMat = new THREE.PointsMaterial({
    size: 0.34,
    color: moteColor,
    map: tex.sparkSprite,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);
  animatedObjects.push((_t, dt) => {
    const attr = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < moteCount; i += 1) {
      let y = attr.getY(i) + dt * (0.28 + (i % 5) * 0.05);
      if (y > 10.2) y = 0.5;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  });

  // Shared helpers
  const addStarBeacon = (id: string, title: string, promptLabel: string, x: number, z: number) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.8, 16), marbleMat);
    ped.position.y = 0.4;
    ped.castShadow = true;
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.34, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffe49e,
        emissive: 0xffbf47,
        emissiveIntensity: 1.9,
        roughness: 0.15,
      }),
    );
    beacon.position.y = 1.48;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.024, 8, 28), goldMat);
    halo.position.y = 1.48;
    halo.rotation.x = Math.PI / 2.4;
    g.add(ped, beacon, halo);
    group.add(g);
    addCollider(x, z, 0.62, 0.85);

    const node: InteractiveNode = {
      id,
      kind: "star",
      title,
      promptLabel,
      position: new THREE.Vector3(x, y, z),
      beacon,
      completed: false,
    };
    interactables.push(node);
    animatedObjects.push((t, dt) => {
      beacon.rotation.y += dt * (node.completed ? 0.5 : 1.6);
      beacon.position.y = 1.48 + Math.sin(t * 2.4 + x) * 0.14;
    });
  };

  const addTablet = (id: string, word: string, x: number, z: number) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.0, 0.30), stoneMat);
    slab.position.y = 1.0;
    slab.castShadow = true;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: 0xaef3ff, emissive: 0x56c7ff, emissiveIntensity: 1.9 }),
    );
    orb.position.y = 2.3;
    g.add(slab, orb);
    group.add(g);
    addCollider(x, z, 0.65);

    interactables.push({
      id,
      kind: "tablet",
      title: `Elyrian Glyph: ${word}`,
      promptLabel: `Decode Elyrian Word (${word})`,
      position: new THREE.Vector3(x, y, z),
      beacon: orb,
      elyrianWord: word,
      completed: false,
    });
    animatedObjects.push((t, dt) => {
      orb.rotation.y += dt * 1.4;
      orb.position.y = 2.3 + Math.sin(t * 2.2) * 0.12;
    });
  };

  /**
   * Portals have physical stone side pillars with colliders, while the central
   * glowing portal opening has NO collider so Angela walks cleanly through portals!
   */
  const addPortal = (target: RealmId, label: string, x: number, z: number, rotY = 0) => {
    const y = getTerrainHeight(x, z);
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    pg.rotation.y = rotY;

    const archHolder = new THREE.Group();
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.22, 12, 32, Math.PI), stoneMat);
    arch.position.y = 2.1;
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.2, 12), stoneMat);
    pL.position.set(-2.1, 1.1, 0);
    const pR = pL.clone();
    pR.position.x = 2.1;
    archHolder.add(arch, pL, pR);
    tryMountGlbProp(archHolder, "/models/elysium_arch.glb", 4.6);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 32),
      new THREE.MeshBasicMaterial({
        color: target === "elysium" ? 0xffe4a0 : 0x76d6ff,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
      }),
    );
    disc.position.y = 2.0;
    pg.add(archHolder, disc);
    group.add(pg);

    // Side pillar colliders only (center stays walkable so player passes through portals!)
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    addCollider(x - 2.0 * cosR, z + 2.0 * sinR, 0.48);
    addCollider(x + 2.0 * cosR, z - 2.0 * sinR, 0.48);

    interactables.push({
      id: `portal-${target}`,
      kind: "portal",
      title: `Portal to ${label}`,
      promptLabel: `Enter ${label}`,
      position: new THREE.Vector3(x, y, z),
      targetRealm: target,
      completed: false,
    });
    animatedObjects.push((t) => {
      disc.material.opacity = 0.26 + Math.sin(t * 2.4 + x) * 0.10;
    });
  };

  /**
   * Real 3D Blender-sculpted Aetherian NPC guides (ZERO cone/sphere placeholders!).
   */
  const addNpcGuide = (
    id: string,
    npcName: string,
    npcRole: string,
    modelUrl: string,
    npcLines: string[],
    x: number,
    z: number,
    lookAtX = 0,
    lookAtZ = 10,
  ) => {
    const y = getTerrainHeight(x, z);
    const ng = new THREE.Group();
    ng.position.set(x, y, z);
    ng.lookAt(lookAtX, y, lookAtZ);

    const modelGroup = new THREE.Group();
    tryMountGlbProp(modelGroup, modelUrl, 1.82);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 10, 28), goldMat);
    halo.position.y = 2.05;
    halo.rotation.x = Math.PI / 2.6;
    ng.add(modelGroup, halo);
    group.add(ng);
    addCollider(x, z, 0.55);

    interactables.push({
      id,
      kind: "npc",
      title: npcName,
      promptLabel: `Speak with ${npcName} (${npcRole})`,
      position: new THREE.Vector3(x, y, z),
      beacon: halo,
      npcName,
      npcRole,
      npcLines,
      completed: false,
    });

    animatedObjects.push((t, dt) => {
      halo.rotation.z += dt * 0.85;
      modelGroup.position.y = Math.sin(t * 2.0 + x) * 0.025;
    });
  };

  /**
   * Interactive Floating Golden Picture Frame — players can upload their OWN custom photo
   * into any floating frame slot!
   */
  const addFloatingPhotoFrame = (slot: number, x: number, y: number, z: number, lookX = 0, lookZ = 0) => {
    const frameGroup = new THREE.Group();
    frameGroup.position.set(x, y, z);
    frameGroup.lookAt(lookX, y, lookZ);

    const border = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.54, 0.10), goldMat);
    const imgMat = new THREE.MeshBasicMaterial({ map: createEmptyMemoryFrameTexture(slot) });
    const existingUrl = photoUrls[slot];
    if (existingUrl) {
      const loaded = new THREE.TextureLoader().load(existingUrl);
      loaded.colorSpace = THREE.SRGBColorSpace;
      imgMat.map = loaded;
      imgMat.color.setHex(0xffffff);
      imgMat.needsUpdate = true;
    }
    frameMats.set(slot, imgMat);

    const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.32), imgMat);
    canvasMesh.position.z = 0.06;
    frameGroup.add(border, canvasMesh);
    group.add(frameGroup);
    addCollider(x, z, 1.15);

    interactables.push({
      id: `photo-frame-${slot}`,
      kind: "photo_frame",
      title: `Memory Frame #${slot + 1}`,
      promptLabel: existingUrl
        ? `View / Replace Picture in Frame #${slot + 1}`
        : `Add Your Own Picture to Frame #${slot + 1}`,
      position: new THREE.Vector3(x, getTerrainHeight(x, z), z),
      frameSlot: slot,
      completed: Boolean(existingUrl),
    });

    animatedObjects.push((t) => {
      frameGroup.position.y = y + Math.sin(t * 1.6 + slot) * 0.12;
    });
  };

  // Optional Eternity Tree night-glow & Sanctuary decor references
  const everlightGlbMats: { mat: THREE.MeshStandardMaterial; baseEmissive: number }[] = [];
  let carvingMatRef: THREE.MeshStandardMaterial | null = null;
  const sanctuaryDecorMeshes = new Map<string, THREE.Object3D>();

  // ==========================================================
  // REALM-SPECIFIC 3D WORLDS (MATCHING ALL 8 UPLOADED SCENES)
  // ==========================================================
  if (realmId === "elysium") {
    // ==========================================================
    // THE GOLDEN ETERNITY TREE RIGHT AT THE CENTER (0, 0.36, 0) — HEART OF ALL REALMS!
    // ==========================================================
    const treeGroup = new THREE.Group();
    treeGroup.position.set(0, 0.36, 0);
    tryMountGlbProp(
      treeGroup,
      "/models/everlight.glb",
      16.0,
      0,
      undefined,
      (clone) => {
        clone.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.material) {
            const arr = Array.isArray(m.material) ? m.material : [m.material];
            for (const mm of arr) {
              const std = mm as THREE.MeshStandardMaterial;
              if ("emissiveIntensity" in std) {
                everlightGlbMats.push({ mat: std, baseEmissive: Math.max(0.35, std.emissiveIntensity || 0.5) });
              }
            }
          }
        });
      },
    );
    group.add(treeGroup);
    // Exact solid trunk + gnarled root base collider (impossible to walk inside the Eternity Tree!)
    addCollider(0, 0, 2.55);

    // Carved "Bilal ♥ Angela" glowing bark etching flush on the front of the Golden Eternity Tree!
    const carving = createBilalAngelaCarvingPlaque();
    carving.mesh.position.set(0, 2.55, 0.0);
    carvingMatRef = carving.mat;
    group.add(carving.mesh);
    interactables.push({
      id: "eternity-tree-carving",
      kind: "carving",
      title: "Bilal ♥ Angela",
      promptLabel: "Read Eternity Tree Carving (Bilal ♥ Angela)",
      position: new THREE.Vector3(0, 0.36, 3.15),
      completed: false,
    });

    // Organized, Contained Marble-Rimmed Crystal Lotus Pool (West Garden — jumpable/flyable rim!)
    const pool = createReflectivePool(5.4);
    pool.mesh.position.set(-15.5, 0.02, 0.0);
    group.add(pool.mesh);
    addCollider(-15.5, 0.0, 5.8, 0.95);
    poolUpdaters.push((t, night) => pool.update(t, night));

    // Register physical colliders for the 4 Aetherian Spire Towers built into world_elysium.glb
    for (const [tx, tz] of [[-18, 15], [18, 15], [-19, -14], [19, -14]] as [number, number][]) {
      addCollider(tx, tz, 2.0);
    }

    // Additional Aetherian Guardians standing in Elysium's courtyard (matching Ref Image #2!)
    addNpcGuide(
      "npc-aetherian-keeper",
      "Aetherian Light-Weaver",
      "Citizen of Elysium",
      "/models/aetherian_conductor.glb",
      [
        "In the Golden Age before the Great Twilight, our spires carried light across every floating kingdom.",
        "Now the Eternity Tree keeps that warmth alive at the heart of Elysium — try toggling Night mode to watch the constellations shine above its canopy!",
      ],
      -5.8,
      7.6,
      0,
      12,
    );

    // Cherry Blossom Trees & Cypress Trees (Ref Image 4 — auto-solid trunk colliders!)
    for (const [bx, bz, bh] of [[-8.5, 11.5, 5.4], [9.5, 10.5, 5.8], [-11.0, -9.5, 5.2], [11.5, -10.0, 5.6]] as [number, number, number][]) {
      const by = getTerrainHeight(bx, bz);
      const cg = new THREE.Group();
      cg.position.set(bx, by, bz);
      tryMountGlbProp(cg, "/models/cherry_tree.glb", bh, bx, undefined, undefined, { target: boxColliders, mode: "trunk" });
      group.add(cg);
      addCollider(bx, bz, 0.85);
    }
    for (const [cx, cz] of [[-5.6, 14.2], [5.6, 14.2], [-15.2, -4.0], [15.2, -4.0]] as [number, number][]) {
      const cy = getTerrainHeight(cx, cz);
      const cyp = new THREE.Group();
      cyp.position.set(cx, cy, cz);
      tryMountGlbProp(cyp, "/models/cypress_tree.glb", 6.0, 0, undefined, undefined, { target: boxColliders, mode: "trunk" });
      group.add(cyp);
      addCollider(cx, cz, 0.65);
    }

    // Angela's Blender-Sculpted Classical Marble & Gold Sanctuary Pavilion (East Terrace)
    const cotY = getTerrainHeight(15.2, 1.5);
    const cottage = new THREE.Group();
    cottage.position.set(15.2, cotY, 1.5);
    cottage.rotation.y = -0.5;
    const pavHolder = new THREE.Group();
    tryMountGlbProp(pavHolder, "/models/elysium_pavilion.glb", 7.6);
    cottage.add(pavHolder);
    // Register all 6 marble pavilion columns as real solid colliders (interior remains open & walkable!)
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const rot = -0.5;
      const lx = Math.cos(a) * 3.25;
      const lz = Math.sin(a) * 3.25;
      addCollider(15.2 + lx * Math.cos(rot) + lz * Math.sin(rot), 1.5 - lx * Math.sin(rot) + lz * Math.cos(rot), 0.45);
    }

    // Customizable Sanctuary Items inside cottage
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xffdf9a, emissive: 0xffb946, emissiveIntensity: 1.6 }),
    );
    lantern.position.set(-1.3, 1.2, 0.8);
    lantern.visible = false;
    cottage.add(lantern);
    sanctuaryDecorMeshes.set("lotus-lantern", lantern);

    const vase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 0.65, 12),
      new THREE.MeshStandardMaterial({ color: 0x52a8ff, emissive: 0x2065c8, emissiveIntensity: 0.7 }),
    );
    vase.position.set(1.4, 0.65, 0.7);
    vase.visible = false;
    cottage.add(vase);
    sanctuaryDecorMeshes.set("crystal-vase", vase);

    const musicBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.42), goldMat);
    musicBox.position.set(0, 0.55, -1.2);
    musicBox.visible = false;
    cottage.add(musicBox);
    sanctuaryDecorMeshes.set("star-music-box", musicBox);

    const globe = new THREE.Mesh(new THREE.TorusKnotGeometry(0.32, 0.05, 48, 8), goldMat);
    globe.position.set(0, 1.35, 0);
    globe.visible = false;
    cottage.add(globe);
    sanctuaryDecorMeshes.set("constellation-globe", globe);
    animatedObjects.push((_t, dt) => {
      globe.rotation.y += dt * 0.9;
    });
    group.add(cottage);
    interactables.push({
      id: "elysium-sanctuary-home",
      kind: "sanctuary",
      title: "Angela's Sanctuary",
      promptLabel: "Enter Sanctuary Pavilion & Wardrobe",
      position: new THREE.Vector3(15.2, cotY, 1.5),
      completed: false,
    });

    // Two Floating Custom Picture Frames flanking the Eternity Tree where user can add their own pictures!
    addFloatingPhotoFrame(0, -6.6, 2.4, 3.8, 0, 11);
    addFloatingPhotoFrame(1, 6.6, 2.4, 3.8, 0, 11);

    // Discoveries & Real 3D Aetherian Elder NPC (clear central sightline from Angela to Bilal ♥ Angela!)
    addStarBeacon("elysium-awakening-spark", "First Dawn Spark", "Awaken First Dawn Spark", -3.4, 6.6);
    addStarBeacon("elysium-lotus-bridge", "Lotus Reflection Star", "Gather Lotus Reflection", -7.2, 1.2);
    addStarBeacon("elysium-brazier-quest", "Four Everlight Braziers", "Ignite Everlight Braziers", 0, -7.8);
    addTablet("elysium-elyrian-tablet", "Aethera", 7.2, -5.8);
    addNpcGuide(
      "npc-elder",
      "The Elder of Elysium",
      "Aetherian Keeper of the Eternity Tree",
      "/models/aetherian_elder.glb",
      [
        "Welcome home, Angela. After the Great Star gave its light, this Eternity Tree grew right here at the center of all seven realms.",
        "Look closely at its bark — the names Bilal ♥ Angela are carved in golden light, and at night the constellations overhead hold your memories.",
        "Click or pinch any constellation in the night sky to bring it down, or step through the 6 surrounding realm portals whenever you wish.",
      ],
      4.2,
      8.8,
      0,
      12,
    );

    // All 6 Realms arranged in a celestial ring around the central Eternity Tree (Ref Image 3!)
    const ringRealms: [RealmId, string][] = [
      ["animora", "Animora"],
      ["aurelith", "Aurelith"],
      ["melodia", "Melodia"],
      ["wanderia", "Wanderia"],
      ["memoria", "Memoria"],
      ["infinity", "Infinity"],
    ];
    ringRealms.forEach(([rid, rlabel], idx) => {
      const a = (idx / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.sin(a) * 24.5;
      const pz = Math.cos(a) * 24.5;
      addPortal(rid, rlabel, px, pz, a + Math.PI);
    });
  } else if (realmId === "animora") {
    // Contained crystal Animora forest basin + walkable arched bridge RIGHT OVER the pond!
    const stream = createReflectivePool(6.0);
    stream.mesh.position.set(0, 0.02, -5.0);
    group.add(stream.mesh);
    // bridgeBypass=true allows Angela to walk smoothly across the elevated arched bridge at z=-5.0!
    addCollider(0, -5.0, 6.1, 0.95, true);
    poolUpdaters.push((t, night) => stream.update(t, night));

    // Glowing purple fantasy mushrooms
    for (let i = 0; i < 14; i += 1) {
      const a = i * 0.45;
      const rad = 11.5 + (i % 4) * 4.2;
      const mx = Math.cos(a) * rad;
      const mz = Math.sin(a) * rad;
      const my = getTerrainHeight(mx, mz);
      const mush = new THREE.Group();
      mush.position.set(mx, my, mz);
      tryMountGlbProp(mush, "/models/animora_mushroom.glb", 2.2 + (i % 3) * 0.55, a);
      group.add(mush);
      addCollider(mx, mz, 0.75);
    }

    // Glowing lavender forest lilies (Ref Image 5!)
    for (let i = 0; i < 16; i += 1) {
      const a = i * 0.39 + 0.2;
      const rad = 7.8 + (i % 3) * 3.8;
      const lx = Math.cos(a) * rad;
      const lz = Math.sin(a) * rad - 2.0;
      const ly = getTerrainHeight(lx, lz);
      const lily = new THREE.Group();
      lily.position.set(lx, ly, lz);
      tryMountGlbProp(lily, "/models/glowing_lily.glb", 1.35 + (i % 2) * 0.35, a);
      group.add(lily);
    }

    // 4 Real 3D Lumins (with TRELLIS sculpted fluffy Lumin Foxes!)
    for (const sp of LUMIN_SPECIES) {
      const rig = createLuminCreature(sp);
      const ly = getTerrainHeight(sp.position[0], sp.position[1]);
      rig.root.position.set(sp.position[0], ly, sp.position[1]);
      tryMountGlbProp(rig.root, "/models/lumin_fox.glb", 1.1, 0, {
        emissiveTint: 0xffe0a8,
        emissiveIntensity: 0.16,
      });
      group.add(rig.root);
      lumins.push(rig);
      addCollider(sp.position[0], sp.position[1], 0.65);
      interactables.push({
        id: sp.id,
        kind: "lumin",
        title: sp.name,
        promptLabel: `Greet & Document ${sp.name}`,
        position: new THREE.Vector3(sp.position[0], ly, sp.position[1]),
        luminId: sp.id,
        completed: false,
      });
      animatedObjects.push((t, dt) => rig.update(t, dt));
    }

    addTablet("animora-tablet", "Luminis", -10.5, 4.5);
    addPortal("elysium", "Elysium", 0, 20.0, Math.PI);
  } else if (realmId === "aurelith") {
    // Aurelith Crystal Cavern Atelier: TRELLIS sapphire clusters + gilded arches + floating gems (Ref Image 6!)
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const rad = 14.5 + (i % 3) * 4.5;
      const cx = Math.cos(a) * rad;
      const cz = Math.sin(a) * rad;
      const cg = new THREE.Group();
      cg.position.set(cx, 0, cz);
      tryMountGlbProp(cg, "/models/aurelith_crystal.glb", 4.0 + (i % 3) * 1.2, a);
      group.add(cg);
      addCollider(cx, cz, 1.3);
    }

    // 4 Tall gilded crystal atelier arches around the central forge (Ref Image 6!)
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const ax = Math.cos(a) * 9.5;
      const az = Math.sin(a) * 9.5 - 2.0;
      const ag = new THREE.Group();
      ag.position.set(ax, 0, az);
      ag.lookAt(0, 0, -2.0);
      tryMountGlbProp(ag, "/models/aurelith_arch.glb", 6.2);
      group.add(ag);
      addCollider(ax, az, 1.1);
    }

    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.14, 12, 48), goldMat);
    crownRing.position.set(0, 7.8, -3.5);
    crownRing.rotation.x = Math.PI / 2.2;
    group.add(crownRing);
    animatedObjects.push((_t, dt) => {
      crownRing.rotation.z += dt * 0.35;
    });

    const forge = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 1.0, 24), marbleMat);
    forge.position.set(0, 0.5, -3.5);
    const hoverGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({ color: 0x52a8ff, emissive: 0x1d70ff, emissiveIntensity: 2.0, roughness: 0.1 }),
    );
    hoverGem.position.set(0, 1.9, -3.5);
    group.add(forge, hoverGem);
    addCollider(0, -3.5, 2.1);
    animatedObjects.push((t, dt) => {
      hoverGem.rotation.y += dt * 1.4;
      hoverGem.position.y = 1.9 + Math.sin(t * 2.5) * 0.16;
    });

    interactables.push({
      id: "aurelith-forge",
      kind: "crafting",
      title: "Aurelith Jewelry Atelier",
      promptLabel: "Open Jewelry & Fashion Studio",
      position: new THREE.Vector3(0, 0, -3.5),
      beacon: hoverGem,
      completed: false,
    });
    addTablet("aurelith-tablet", "Aurelia", 7.8, -4.5);
    addNpcGuide(
      "npc-jeweler",
      "The Old Jeweler",
      "Master of the Aurelith Atelier",
      "/models/aetherian_jeweler.glb",
      [
        "Every sapphire crystal in Aurelith holds starlight from the Great Twilight.",
        "Approach the central Star Forge to craft crowns, necklaces, and bracelets — anything you equip shines on Angela across every realm.",
      ],
      -5.4,
      -1.5,
      0,
      8,
    );
    addPortal("elysium", "Elysium", 0, 20.0, Math.PI);
  } else if (realmId === "melodia") {
    // Blender world_melodia.glb provides the tiered concert deck, columns, winged spires & glowing musical staff ribbons!
    const harpGroup = new THREE.Group();
    harpGroup.position.set(0, 0.32, -6.5);
    tryMountGlbProp(harpGroup, "/models/melodia_harp.glb", 7.0);
    group.add(harpGroup);
    addCollider(0, -6.5, 1.6);

    const pianoGroup = new THREE.Group();
    pianoGroup.position.set(-6.4, 0.32, -4.8);
    pianoGroup.rotation.y = 0.65;
    tryMountGlbProp(pianoGroup, "/models/melodia_piano.glb", 2.15);
    group.add(pianoGroup);
    addCollider(-6.4, -4.8, 1.7);

    interactables.push({
      id: "melodia-composer",
      kind: "composer",
      title: "Melodia Wind Harp",
      promptLabel: "Compose Music on the Wind Harp",
      position: new THREE.Vector3(0, 0, -6.5),
      completed: false,
    });
    addStarBeacon("melodia-wind-harp", "Wind Harp Motif", "Resonate Wind Harp Star", -7.8, 1.5);
    addTablet("melodia-tablet", "Melodis", 7.8, -3.5);
    addNpcGuide(
      "npc-conductor",
      "The Wind Conductor",
      "Archivist of Resonance",
      "/models/aetherian_conductor.glb",
      [
        "Welcome to Melodia's cloud terrace! Listen to the marble hall humming in harmonic resonance.",
        "Step up to the Golden Wind Harp to weave your own song — saving a tune lights the Melody Weaver constellation overhead.",
      ],
      5.4,
      0.5,
      0,
      8,
    );
    addPortal("elysium", "Elysium", 0, 20.0, Math.PI);
  } else if (realmId === "wanderia") {
    // Blender world_wanderia.glb provides snow peaks, pine forest, Torii gate, desert dunes & sandstone arch!
    addCollider(-18, -16, 6.2);
    for (const [sx, sz] of [[10, -8], [16, -4], [8, -15]] as [number, number][]) {
      const sg = new THREE.Group();
      sg.position.set(sx, 0, sz);
      tryMountGlbProp(sg, "/models/cherry_tree.glb", 6.2, sx);
      group.add(sg);
      addCollider(sx, sz, 0.9);
    }

    const oasis = createReflectivePool(4.6);
    oasis.mesh.position.set(-10.5, 0.02, 5.5);
    group.add(oasis.mesh);
    addCollider(-10.5, 5.5, 4.9, 0.95);
    poolUpdaters.push((t, night) => oasis.update(t, night));

    addStarBeacon("wanderia-compass-relic", "Silver Compass", "Collect Traveler's Compass", 0, -6.5);
    addStarBeacon("wanderia-sakura-oasis", "Sakura & Dunes", "Claim Seasonal Memory Star", 9.5, -4.5);
    addTablet("wanderia-tablet", "Wanderis", -8.0, -5.0);
    addNpcGuide(
      "npc-traveler",
      "The Wandering Cartographer",
      "Chronicle of Four Seasons",
      "/models/aetherian_traveler.glb",
      [
        "Snowy alpine peaks, blooming cherry blossoms, and warm golden dunes meet here in one endless horizon.",
        "Take a photo or add your favorite pictures to the floating frames in Memoria and Elysium to preserve every journey.",
      ],
      -4.8,
      2.4,
      0,
      10,
    );
    addPortal("elysium", "Elysium", 0, 20.0, Math.PI);
  } else if (realmId === "memoria") {
    // Blender world_memoria.glb provides the 12 towering bookshelves, colorful books, golden mezzanine & 24 flying winged books!
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.sin(a) < -0.82) continue;
      addCollider(Math.cos(a) * 18.5, -Math.sin(a) * 18.5, 2.2);
    }

    // 6 Interactive Floating Golden Photo Frames where user can add their OWN pictures!
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      addFloatingPhotoFrame(i, Math.cos(a) * 7.2, 2.3 + (i % 2) * 0.55, Math.sin(a) * 7.2 - 1.5, 0, 0);
    }

    const astrolabe = new THREE.Group();
    astrolabe.position.set(0, 0.8, -1.5);
    tryMountGlbProp(astrolabe, "/models/memoria_astrolabe.glb", 6.4);
    group.add(astrolabe);
    addCollider(0, -1.5, 2.0);
    animatedObjects.push((_t, dt) => {
      astrolabe.rotation.y += dt * 0.22;
    });

    addStarBeacon("memoria-first-exhibit", "Living Exhibit", "Honor Memory Archive Star", 0, 5.5);
    addTablet("memoria-tablet", "Memoris", -6.0, 5.5);
    addPortal("elysium", "Elysium", 0, 20.0, Math.PI);
  } else if (realmId === "infinity") {
    const vaultGroup = new THREE.Group();
    vaultGroup.position.set(0, 0, -10.0);
    tryMountGlbProp(vaultGroup, "/models/infinity_vault.glb", 12.0);
    group.add(vaultGroup);
    addCollider(0, -10.0, 3.2);
    animatedObjects.push((_t, dt) => {
      vaultGroup.rotation.y += dt * 0.14;
    });

    interactables.push({
      id: "infinity-vault",
      kind: "vault",
      title: "The Everspring Vault",
      promptLabel: "Unseal The Eternal Promise",
      position: new THREE.Vector3(0, 0, -6.2),
      completed: false,
    });
    addTablet("infinity-tablet", "Eternis", -6.5, -3.5);
    addPortal("elysium", "Elysium", 0, 20.0, Math.PI);
  }

  return {
    group,
    interactables,
    colliders,
    boxColliders,
    lumins,
    boundaryRadius: islandRadius - 2.6,
    getTerrainHeight,
    setCompleted: (id: string, done: boolean) => {
      const node = interactables.find((item) => item.id === id);
      if (!node) return;
      node.completed = done;
      if (node.beacon && (node.beacon as THREE.Mesh).material) {
        const mat = (node.beacon as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat.emissiveIntensity !== undefined) {
          mat.emissiveIntensity = done ? 0.65 : 1.9;
        }
      }
    },
    setEverlightProgress: (ratio: number) => {
      const mult = 0.92 + Math.min(1, ratio) * 0.35 + currentNight * 0.72;
      for (const item of everlightGlbMats) item.mat.emissiveIntensity = item.baseEmissive * mult;
    },
    setNightFactor: (night: number) => {
      currentNight = THREE.MathUtils.clamp(night, 0, 1);
      if (realmId === "aurelith") {
        // Keep Jewelry Atelier bright, warm, and sparkling regardless of sky mode!
        sun.color.set(0xfff5e0);
        sun.intensity = 1.72;
        hemi.color.set(0xcce4ff);
        hemi.groundColor.set(0x3b588e);
        hemi.intensity = 1.05;
        rimLight.intensity = 0.85;
        centerTreeGlow.intensity = 2.6;
        moteMat.opacity = 0.88;
        return;
      }
      // Natural balanced daylight -> magical moonlit night with radiant Golden Eternity Tree glow!
      sun.color.set(currentNight > 0.5 ? 0x82b2ff : 0xfff0d4);
      sun.intensity = THREE.MathUtils.lerp(1.48, 0.72, currentNight);
      hemi.color.set(currentNight > 0.5 ? 0x4b74be : 0xd6ebff);
      hemi.groundColor.set(currentNight > 0.5 ? 0x141d36 : 0x3e5942);
      hemi.intensity = THREE.MathUtils.lerp(0.76, 0.54, currentNight);
      rimLight.intensity = THREE.MathUtils.lerp(0.42, 0.92, currentNight);
      centerTreeGlow.intensity = THREE.MathUtils.lerp(0.75, 4.2, currentNight);
      moteMat.opacity = THREE.MathUtils.lerp(0.42, 0.95, currentNight);
      for (const item of everlightGlbMats) {
        item.mat.emissiveIntensity = item.baseEmissive * THREE.MathUtils.lerp(1.0, 1.75, currentNight);
      }
      if (carvingMatRef) {
        carvingMatRef.emissiveIntensity = THREE.MathUtils.lerp(0.40, 1.45, currentNight);
      }
    },
    setSanctuaryDecor: (placedIds: Set<string>) => {
      sanctuaryDecorMeshes.forEach((mesh, id) => {
        mesh.visible = placedIds.has(id);
      });
    },
    updateFrameTexture: (slot: number, url: string) => {
      const mat = frameMats.get(slot);
      if (!mat) return;
      const loaded = new THREE.TextureLoader().load(url);
      loaded.colorSpace = THREE.SRGBColorSpace;
      mat.map = loaded;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;
    },
    update: (elapsedSec: number, dt: number) => {
      for (const fn of animatedObjects) fn(elapsedSec, dt);
      for (const pfn of poolUpdaters) pfn(elapsedSec, currentNight);
    },
  };
}
