import * as THREE from "three";
import type { RealmMetadata } from "../data/realms";

export interface SkyConstellationItem {
  id: string;
  name: string;
  homePos: THREE.Vector3;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  starSprites: THREE.Sprite[];
  beamMats: THREE.MeshBasicMaterial[];
  haloMat: THREE.SpriteMaterial;
  descendT: number;
}

export interface SkyAndWaterRig {
  skyMesh: THREE.Group;
  constellations: SkyConstellationItem[];
  applyRealmSky: (realm: RealmMetadata, renderer: THREE.WebGLRenderer, scene: THREE.Scene) => void;
  setNightFactor: (night: number, renderer?: THREE.WebGLRenderer, scene?: THREE.Scene) => void;
  getNightFactor: () => number;
  setActiveConstellation: (id: string | null) => void;
  update: (elapsedSec: number, dt: number, playerPos: THREE.Vector3, cameraDir: THREE.Vector3) => void;
  dispose: () => void;
}

/** Creates a luminous 4-point celestial star-flare sprite texture (no raw blocky octahedrons!). */
function createStarFlareTexture(innerHex: string, outerHex: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 128, 128);

  // Soft radial nebula glow
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.22, innerHex);
  g.addColorStop(0.55, outerHex);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  // Crisp 4-point celestial starlight diffraction spikes
  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 2; i += 1) {
    ctx.rotate((i * Math.PI) / 2);
    const sg = ctx.createLinearGradient(-56, 0, 56, 0);
    sg.addColorStop(0, "rgba(255,255,255,0)");
    sg.addColorStop(0.45, innerHex);
    sg.addColorStop(0.5, "#ffffff");
    sg.addColorStop(0.55, innerHex);
    sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle diagonal cross-glints
  ctx.rotate(Math.PI / 4);
  for (let i = 0; i < 2; i += 1) {
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillStyle = "rgba(255,244,210,0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 32, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNebulaHaloTexture(rgb: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, `rgba(${rgb}, 0.34)`);
  g.addColorStop(0.55, `rgba(${rgb}, 0.12)`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface ConstellationBlueprint {
  id: string;
  name: string;
  dir: [number, number, number];
  tint: string;
  haloRgb: string;
  stars: [number, number, number][]; // [x, y, magnitude 0.7..1.5]
  edges: [number, number][];
}

/** 7 Sculpted, Iconic Celestial Constellations with proper star magnitudes & connecting constellations! */
const SKY_CONSTELLATION_DEFS: ConstellationBlueprint[] = [
  {
    id: "const-two-stars",
    name: "The Two Stars (Bilal ♥ Angela)",
    dir: [0.0, 0.34, -0.94],
    tint: "#ffe596",
    haloRgb: "255, 214, 126",
    // Graceful celestial heart crowned by twin brilliant stars
    stars: [
      [0.0, -2.3, 1.3],
      [-1.7, -0.6, 1.0],
      [-2.3, 0.9, 1.15],
      [-1.1, 2.0, 1.45],
      [0.0, 0.9, 1.1],
      [1.1, 2.0, 1.45],
      [2.3, 0.9, 1.15],
      [1.7, -0.6, 1.0],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [3, 5]],
  },
  {
    id: "const-little-paw",
    name: "The Little Paw (Animora)",
    dir: [-0.46, 0.32, -0.83],
    tint: "#b8ffd8",
    haloRgb: "120, 240, 185",
    stars: [
      [0.0, -1.3, 1.4],
      [-1.3, -0.4, 1.05],
      [1.3, -0.4, 1.05],
      [0.0, 0.2, 1.1],
      [-2.0, 1.1, 1.15],
      [-0.7, 1.8, 1.25],
      [0.7, 1.8, 1.25],
      [2.0, 1.1, 1.15],
    ],
    edges: [[0, 1], [1, 3], [3, 2], [2, 0], [1, 4], [3, 5], [3, 6], [2, 7]],
  },
  {
    id: "const-celestial-crown",
    name: "The Celestial Crown (Aurelith)",
    dir: [0.46, 0.32, -0.83],
    tint: "#9ee2ff",
    haloRgb: "110, 195, 255",
    stars: [
      [-2.4, -1.0, 1.1],
      [-1.0, -1.2, 1.0],
      [1.0, -1.2, 1.0],
      [2.4, -1.0, 1.1],
      [-2.1, 1.2, 1.3],
      [-0.9, 0.3, 1.0],
      [0.0, 2.1, 1.5],
      [0.9, 0.3, 1.0],
      [2.1, 1.2, 1.3],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 3]],
  },
  {
    id: "const-melody-weaver",
    name: "The Melody Weaver (Melodia)",
    dir: [-0.80, 0.46, 0.38],
    tint: "#ffe9a8",
    haloRgb: "245, 205, 130",
    // Golden celestial lyre / harp silhouette
    stars: [
      [0.0, -2.1, 1.3],
      [-1.6, -1.1, 1.0],
      [-1.8, 1.4, 1.35],
      [-0.6, 1.9, 1.1],
      [0.7, 1.3, 1.1],
      [1.8, 1.7, 1.4],
      [1.5, -0.9, 1.0],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [3, 0], [4, 0]],
  },
  {
    id: "const-compass",
    name: "The Wanderer's Compass (Wanderia)",
    dir: [0.80, 0.46, 0.38],
    tint: "#ffd2eb",
    haloRgb: "245, 165, 210",
    stars: [
      [0.0, 0.0, 1.45],
      [0.0, 2.4, 1.35],
      [2.4, 0.0, 1.25],
      [0.0, -2.4, 1.25],
      [-2.4, 0.0, 1.25],
      [0.9, 0.9, 0.9],
      [0.9, -0.9, 0.9],
      [-0.9, -0.9, 0.9],
      [-0.9, 0.9, 0.9],
    ],
    edges: [[1, 5], [5, 2], [2, 6], [6, 3], [3, 7], [7, 4], [4, 8], [8, 1], [1, 3], [2, 4]],
  },
  {
    id: "const-memory-tree",
    name: "The Memory Tree (Memoria)",
    dir: [-0.36, 0.54, 0.76],
    tint: "#ffe49e",
    haloRgb: "240, 195, 110",
    stars: [
      [-1.4, -2.1, 1.0],
      [0.0, -1.8, 1.2],
      [1.4, -2.1, 1.0],
      [0.0, -0.1, 1.3],
      [-2.1, 0.9, 1.2],
      [-1.0, 2.0, 1.35],
      [0.0, 2.4, 1.5],
      [1.0, 2.0, 1.35],
      [2.1, 0.9, 1.2],
    ],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5], [3, 6], [3, 7], [3, 8], [4, 5], [5, 6], [6, 7], [7, 8]],
  },
  {
    id: "const-eternal-flame",
    name: "The Eternal Flame (Infinity)",
    dir: [0.36, 0.54, 0.76],
    tint: "#ffd47e",
    haloRgb: "255, 185, 95",
    stars: [
      [0.0, -2.2, 1.3],
      [-1.4, -0.6, 1.1],
      [-1.0, 1.0, 1.1],
      [0.0, 2.5, 1.55],
      [1.0, 1.0, 1.1],
      [1.4, -0.6, 1.1],
      [0.0, 0.2, 1.25],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [6, 3]],
  },
];

export function createSkyRig(): SkyAndWaterRig {
  const skyGeo = new THREE.SphereGeometry(240, 48, 32);
  const skyUniforms = {
    uTime: { value: 0 },
    uNight: { value: 0.0 },
    // Natural, rich sunlit sky (no blown-out white contrast!)
    uDayHorizon: { value: new THREE.Color("#9fd2f5") },
    uDayMid: { value: new THREE.Color("#448ee0") },
    uDayZenith: { value: new THREE.Color("#1a52ab") },
    uNightNadir: { value: new THREE.Color("#070d20") },
    uNightHorizon: { value: new THREE.Color("#1d2b5c") },
    uNightZenith: { value: new THREE.Color("#05091a") },
    uSunColor: { value: new THREE.Color("#ffebc2") },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      uniform vec3 uDayHorizon;
      uniform vec3 uDayMid;
      uniform vec3 uDayZenith;
      uniform vec3 uNightNadir;
      uniform vec3 uNightHorizon;
      uniform vec3 uNightZenith;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
        float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
        float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.2, 1.0);

        vec3 dayCol = mix(uDayHorizon, uDayMid, smoothstep(0.0, 0.38, h));
        dayCol = mix(dayCol, uDayZenith, smoothstep(0.32, 0.92, h));

        vec2 cloudUv = dir.xz / max(0.18, dir.y + 0.25) * 1.35 + vec2(uTime * 0.010, uTime * 0.005);
        float cMask = smoothstep(0.48, 0.80, fbm(cloudUv)) * smoothstep(0.03, 0.26, dir.y) * smoothstep(0.90, 0.42, dir.y);
        dayCol = mix(dayCol, vec3(0.95, 0.94, 0.92), cMask * 0.52);

        vec3 sunDir = normalize(vec3(0.42, 0.46, -0.78));
        float sunDisc = pow(max(dot(dir, sunDir), 0.0), 180.0);
        float sunHalo = pow(max(dot(dir, sunDir), 0.0), 9.0);
        dayCol += uSunColor * (sunDisc * 0.95 + sunHalo * 0.25);

        vec3 nightCol = mix(uNightNadir, uNightHorizon, smoothstep(-0.15, 0.16, h));
        nightCol = mix(nightCol, uNightZenith, smoothstep(0.14, 0.85, h));

        float ribbon = sin(dir.x * 5.2 + uTime * 0.16 + sin(dir.z * 3.8) * 1.3);
        float auroraMask = smoothstep(0.14, 0.62, dir.y) * smoothstep(0.95, 0.42, dir.y);
        nightCol += mix(vec3(0.24, 0.72, 0.76), vec3(0.76, 0.46, 0.96), 0.45)
                  * pow(max(ribbon * 0.5 + 0.5, 0.0), 3.0) * auroraMask * 0.26;

        vec3 starGrid = floor(dir * 250.0);
        float rnd = hash(starGrid);
        float starMask = smoothstep(-0.02, 0.22, dir.y);
        if (rnd > 0.985) {
          float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + rnd * 5.0) + rnd * 120.0);
          nightCol += vec3(1.0, 0.96, 0.88) * twinkle * starMask * 1.55;
        }

        vec3 moonDir = normalize(vec3(-0.34, 0.36, -0.87));
        float moonHalo = pow(max(dot(dir, moonDir), 0.0), 14.0);
        nightCol += vec3(0.76, 0.88, 1.0) * moonHalo * 0.65;

        vec3 col = mix(dayCol, nightCol, clamp(uNight, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  const skyMesh = new THREE.Group();
  skyMesh.add(skyDome);

  // Glowing 3D Celestial Moon visible prominently in the starry night sky!
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-48, 52, -124);
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 28, 20),
    new THREE.MeshBasicMaterial({ color: 0xf4f7ff, transparent: true, opacity: 0 }),
  );
  const moonAura = new THREE.Mesh(
    new THREE.SphereGeometry(15.0, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0x8cc2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  moonGroup.add(moonDisc, moonAura);
  skyMesh.add(moonGroup);

  // 7 Redesigned High-Craft Celestial 3D Constellations (glowing 4-point star sprites + luminous stardust beams!)
  const constellations: SkyConstellationItem[] = [];
  const beamGeo = new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8, 1, true);
  const hitGeo = new THREE.SphereGeometry(6.2, 12, 10);

  for (const def of SKY_CONSTELLATION_DEFS) {
    const dir = new THREE.Vector3(...def.dir).normalize();
    const homePos = dir.clone().multiplyScalar(56);
    const cg = new THREE.Group();
    cg.position.copy(homePos);
    cg.lookAt(0, 2, 0);

    const starTex = createStarFlareTexture(def.tint, `rgba(${def.haloRgb}, 0.55)`);
    const haloTex = createNebulaHaloTexture(def.haloRgb);

    // Soft glowing nebula backdrop behind the constellation
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(14.5, 14.5, 1);
    haloSprite.position.z = -0.2;
    cg.add(haloSprite);

    const starPositions = def.stars.map(([px, py]) => new THREE.Vector3(px * 1.65, py * 1.65, 0));
    const starSprites: THREE.Sprite[] = [];
    def.stars.forEach(([, , mag], idx) => {
      const spMat = new THREE.SpriteMaterial({
        map: starTex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(spMat);
      sp.position.copy(starPositions[idx]);
      const sz = 2.05 * mag;
      sp.scale.set(sz, sz, 1);
      sp.userData.baseScale = sz;
      cg.add(sp);
      starSprites.push(sp);
    });

    // Luminous tubular stardust beams connecting every constellation edge (instead of 1px hairline!)
    const beamMats: THREE.MeshBasicMaterial[] = [];
    const upAxis = new THREE.Vector3(0, 1, 0);
    for (const [ia, ib] of def.edges) {
      const a = starPositions[ia];
      const b = starPositions[ib];
      const diff = new THREE.Vector3().subVectors(b, a);
      const len = diff.length();
      const bm = new THREE.MeshBasicMaterial({
        color: new THREE.Color(def.tint),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      beamMats.push(bm);
      const beam = new THREE.Mesh(beamGeo, bm);
      beam.position.copy(a).addScaledVector(diff, 0.5);
      beam.scale.set(1, len, 1);
      beam.quaternion.setFromUnitVectors(upAxis, diff.clone().normalize());
      cg.add(beam);
    }

    const hitMesh = new THREE.Mesh(
      hitGeo,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    hitMesh.userData = { constellationId: def.id, constellationName: def.name };
    cg.add(hitMesh);

    skyMesh.add(cg);
    constellations.push({
      id: def.id,
      name: def.name,
      homePos,
      group: cg,
      hitMesh,
      starSprites,
      beamMats,
      haloMat,
      descendT: 0,
    });
  }

  let nightFactor = 0.0;
  let activeConstId: string | null = null;
  let currentRealm: RealmMetadata | null = null;
  let pmremTex: THREE.Texture | null = null;

  const bakePmrem = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => {
    const pmremGen = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const envSphere = new THREE.Mesh(new THREE.SphereGeometry(20, 20, 14), skyMat);
    envScene.add(envSphere);
    const nextPmrem = pmremGen.fromScene(envScene, 0.04).texture;
    pmremTex?.dispose();
    pmremTex = nextPmrem;
    scene.environment = pmremTex;
    // Balanced IBL intensity (prevents blown-out daytime contrast while keeping Aurelith sparkling!)
    scene.environmentIntensity =
      currentRealm?.id === "aurelith"
        ? 0.92
        : THREE.MathUtils.lerp(0.62, 0.58, nightFactor);
    envSphere.geometry.dispose();
    pmremGen.dispose();
  };

  const applyFog = (scene: THREE.Scene) => {
    if (!currentRealm) return;
    const dayFog = new THREE.Color("#a8d4f2");
    const nightFog = new THREE.Color(
      currentRealm.id === "aurelith" ? "#1c2f62" : "#0c1836",
    );
    const blended = dayFog.lerp(nightFog, nightFactor);
    const density =
      currentRealm.id === "aurelith"
        ? 0.0042
        : THREE.MathUtils.lerp(0.0034, 0.0045, nightFactor);
    scene.fog = new THREE.FogExp2(blended.getHex(), density);
  };

  const setNightFactor = (night: number, renderer?: THREE.WebGLRenderer, scene?: THREE.Scene) => {
    nightFactor = THREE.MathUtils.clamp(night, 0, 1);
    skyUniforms.uNight.value = nightFactor;
    (moonDisc.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.85);
    (moonAura.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.85) * 0.34;
    if (scene) applyFog(scene);
    if (renderer && scene) bakePmrem(renderer, scene);
  };

  const applyRealmSky = (
    realm: RealmMetadata,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
  ) => {
    currentRealm = realm;
    const realmDefaultNight =
      realm.id === "aurelith" || realm.id === "memoria" || realm.id === "infinity" ? 0.92 : nightFactor;
    // ALWAYS use true deep starry celestial midnight colors at night (NEVER warm daytime peach!)
    skyUniforms.uNightNadir.value.set("#05091a");
    skyUniforms.uNightHorizon.value.set(
      realm.id === "aurelith" ? "#1b3368" : realm.id === "animora" ? "#0d2638" : "#11224a",
    );
    skyUniforms.uNightZenith.value.set("#030716");
    skyUniforms.uSunColor.value.set(realm.skyColors.sunColor);
    setNightFactor(realmDefaultNight, renderer, scene);
  };

  return {
    skyMesh,
    constellations,
    applyRealmSky,
    setNightFactor,
    getNightFactor: () => nightFactor,
    setActiveConstellation: (id) => {
      activeConstId = id;
    },
    update: (elapsedSec, dt, playerPos, cameraDir) => {
      skyUniforms.uTime.value = elapsedSec;
      const starVis = THREE.MathUtils.lerp(0.35, 1.0, nightFactor);

      for (const c of constellations) {
        const targetT = c.id === activeConstId ? 1 : 0;
        c.descendT += (targetT - c.descendT) * Math.min(1, dt * 3.8);

        const descendTarget = playerPos
          .clone()
          .add(new THREE.Vector3(cameraDir.x * 5.6, 2.7, cameraDir.z * 5.6));
        c.group.position.lerpVectors(c.homePos, descendTarget, c.descendT);
        const s = THREE.MathUtils.lerp(1.0, 0.32, c.descendT);
        c.group.scale.setScalar(s);
        c.group.lookAt(playerPos.x, playerPos.y + 1.6, playerPos.z);

        const vis = Math.max(c.descendT, starVis);
        c.haloMat.opacity = vis * (0.48 + 0.14 * Math.sin(elapsedSec * 1.8 + c.homePos.x));
        c.starSprites.forEach((sp, i) => {
          const twinkle = 0.82 + 0.24 * Math.sin(elapsedSec * 2.8 + i * 1.4 + c.homePos.z);
          const bs = (sp.userData.baseScale as number) || 2.0;
          sp.scale.set(bs * twinkle, bs * twinkle, 1);
          (sp.material as THREE.SpriteMaterial).opacity = vis;
        });
        for (const bm of c.beamMats) {
          bm.opacity = vis * 0.62;
        }
      }
    },
    dispose: () => {
      pmremTex?.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      beamGeo.dispose();
      hitGeo.dispose();
    },
  };
}

/**
 * Organized, contained crystal-clear fountain pool with sculpted marble curbing,
 * dark azure basin floor, animated Fresnel water ripples, caustics, and floating lotus blossoms.
 */
export function createReflectivePool(radius = 5.4): {
  mesh: THREE.Group;
  update: (elapsedSec: number, nightFactor?: number) => void;
} {
  const poolGroup = new THREE.Group();

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xddd6c9,
    roughness: 0.52,
    metalness: 0.06,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    roughness: 0.30,
    metalness: 0.55,
  });
  const basinBedMat = new THREE.MeshStandardMaterial({
    color: 0x0b2d42,
    roughness: 0.85,
  });

  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.18, 0.36, 14, 56), rimMat);
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = 0.24;
  outerRim.receiveShadow = true;
  outerRim.castShadow = true;

  const goldBand = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.18, 0.06, 10, 56), goldTrimMat);
  goldBand.rotation.x = Math.PI / 2;
  goldBand.position.y = 0.56;

  const basinBed = new THREE.Mesh(new THREE.CircleGeometry(radius + 0.1, 48), basinBedMat);
  basinBed.rotation.x = -Math.PI / 2;
  basinBed.position.y = 0.02;

  const waterGeo = new THREE.CircleGeometry(radius, 64);
  waterGeo.rotateX(-Math.PI / 2);

  const waterUniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
  };
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 2.4 + uTime * 1.8) * 0.016 + cos(p.z * 2.8 - uTime * 1.5) * 0.014;
        vPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered) * 2.0;

        float caust1 = sin(vPos.x * 4.2 + uTime * 1.6) * cos(vPos.z * 4.6 - uTime * 1.3);
        float caust2 = sin((vPos.x - vPos.z) * 5.8 + uTime * 2.1);
        float caustic = pow(clamp((caust1 + caust2) * 0.35 + 0.5, 0.0, 1.0), 3.0);
        float ring = sin(dist * 24.0 - uTime * 2.2) * 0.5 + 0.5;

        vec3 dayDeep = vec3(0.06, 0.36, 0.52);
        vec3 dayShallow = vec3(0.24, 0.64, 0.76);
        vec3 nightDeep = vec3(0.04, 0.14, 0.30);
        vec3 nightShallow = vec3(0.14, 0.38, 0.58);

        vec3 deep = mix(dayDeep, nightDeep, uNight);
        vec3 shallow = mix(dayShallow, nightShallow, uNight);
        vec3 specCol = mix(vec3(0.96, 0.94, 0.84), vec3(0.76, 0.88, 1.0), uNight);

        vec3 col = mix(deep, shallow, smoothstep(0.15, 0.95, dist));
        col += specCol * (caustic * 0.32 + ring * 0.07);
        col += vec3(0.88, 0.95, 1.0) * smoothstep(0.90, 0.99, dist) * 0.36;

        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.30;

  const padMat = new THREE.MeshStandardMaterial({ color: 0x2c6e46, roughness: 0.68 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xf4c2da,
    emissive: 0xe688b4,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const lotuses: THREE.Group[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const rad = radius * (0.35 + (i % 3) * 0.16);
    const lg = new THREE.Group();
    lg.position.set(Math.cos(a) * rad, 0.32, Math.sin(a) * rad);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), padMat);
    const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.2, 7), petalMat);
    bloom.rotation.x = Math.PI;
    bloom.position.y = 0.1;
    lg.add(pad, bloom);
    poolGroup.add(lg);
    lotuses.push(lg);
  }

  poolGroup.add(basinBed, outerRim, goldBand, waterMesh);

  return {
    mesh: poolGroup,
    update: (elapsedSec: number, nightFactor = 0) => {
      waterUniforms.uTime.value = elapsedSec;
      waterUniforms.uNight.value = nightFactor;
      lotuses.forEach((l, idx) => {
        l.position.y = 0.32 + Math.sin(elapsedSec * 1.6 + idx) * 0.02;
        l.rotation.y = elapsedSec * 0.12 + idx;
      });
    },
  };
}
