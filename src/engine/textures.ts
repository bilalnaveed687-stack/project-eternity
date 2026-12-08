import * as THREE from "three";

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable.");
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeat: number,
  srgb = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialTextureSet {
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  grassColor: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkEmissive: THREE.CanvasTexture;
  marbleColor: THREE.CanvasTexture;
  obsidianColor: THREE.CanvasTexture;
  sandColor: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
}

export function createElysiumTextures(): MaterialTextureSet {
  // 1. Carved sanctuary limestone + subtle moss + bump map
  const [stoneCanvas, sctx] = createCanvas(512);
  const [bumpCanvas, bctx] = createCanvas(512);
  sctx.fillStyle = "#b8b0a1";
  sctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1800; i += 1) {
    const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 78.233) * 19341.123) % 1) * 512;
    const r = 2 + (i % 7);
    sctx.fillStyle = i % 5 === 0 ? "rgba(92,118,90,0.12)" : "rgba(255,248,230,0.08)";
    sctx.beginPath();
    sctx.arc(px, py, r, 0, Math.PI * 2);
    sctx.fill();

    bctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.1)";
    bctx.beginPath();
    bctx.arc(px, py, r * 0.8, 0, Math.PI * 2);
    bctx.fill();
  }

  sctx.strokeStyle = "rgba(74, 68, 58, 0.35)";
  sctx.lineWidth = 3;
  bctx.strokeStyle = "#303030";
  bctx.lineWidth = 4;
  for (let g = 0; g <= 512; g += 128) {
    sctx.beginPath();
    sctx.moveTo(g, 0);
    sctx.lineTo(g, 512);
    sctx.moveTo(0, g);
    sctx.lineTo(512, g);
    sctx.stroke();

    bctx.beginPath();
    bctx.moveTo(g, 0);
    bctx.lineTo(g, 512);
    bctx.moveTo(0, g);
    bctx.lineTo(512, g);
    bctx.stroke();
  }

  // 2. Painterly emerald-teal Elysium grass
  const [grassCanvas, gctx] = createCanvas(512);
  const grad = gctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, "#2f5f4d");
  grad.addColorStop(0.5, "#3a7056");
  grad.addColorStop(1, "#2a5748");
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i += 1) {
    const px = Math.abs((Math.sin(i * 45.123) * 9812.31) % 1) * 512;
    const py = Math.abs((Math.sin(i * 91.771) * 4421.87) % 1) * 512;
    gctx.fillStyle =
      i % 40 === 0
        ? "rgba(245, 206, 138, 0.25)"
        : i % 2 === 0
          ? "rgba(104, 178, 128, 0.16)"
          : "rgba(22, 52, 42, 0.18)";
    gctx.fillRect(px, py, 3, 7);
  }

  // 3. Everlight braided bark + glowing golden veins
  const [barkCanvas, bkctx] = createCanvas(512);
  const [emissiveCanvas, ectx] = createCanvas(512);
  bkctx.fillStyle = "#3f3026";
  bkctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = "#000000";
  ectx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 28) {
    bkctx.strokeStyle = "rgba(24, 16, 12, 0.55)";
    bkctx.lineWidth = 8;
    bkctx.beginPath();
    bkctx.moveTo(x, 0);
    bkctx.bezierCurveTo(x + 22, 160, x - 22, 350, x, 512);
    bkctx.stroke();

    if (x % 56 === 0) {
      ectx.strokeStyle = "#f7cf73";
      ectx.lineWidth = 4;
      ectx.beginPath();
      ectx.moveTo(x + 4, 0);
      ectx.bezierCurveTo(x + 24, 160, x - 18, 350, x + 4, 512);
      ectx.stroke();
    }
  }

  // 4. Ivory-gold celestial marble (Melodia / Aurelith)
  const [marbleCanvas, mctx] = createCanvas(512);
  mctx.fillStyle = "#ebe6dc";
  mctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 18; i += 1) {
    mctx.strokeStyle = i % 3 === 0 ? "rgba(218, 178, 92, 0.22)" : "rgba(160, 168, 185, 0.18)";
    mctx.lineWidth = 1.5 + (i % 3);
    mctx.beginPath();
    mctx.moveTo(0, (i * 31) % 512);
    mctx.bezierCurveTo(170, (i * 53) % 512, 340, (i * 89) % 512, 512, (i * 41) % 512);
    mctx.stroke();
  }

  // 5. Midnight inlaid obsidian floor (Memoria / Infinity)
  const [obsCanvas, octx] = createCanvas(512);
  octx.fillStyle = "#10172b";
  octx.fillRect(0, 0, 512, 512);
  octx.strokeStyle = "rgba(232, 188, 96, 0.35)";
  octx.lineWidth = 2;
  octx.strokeRect(16, 16, 480, 480);
  octx.beginPath();
  octx.arc(256, 256, 180, 0, Math.PI * 2);
  octx.stroke();

  // 6. Desert ripple sand (Wanderia oasis)
  const [sandCanvas, sndctx] = createCanvas(512);
  sndctx.fillStyle = "#dfc397";
  sndctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 14) {
    sndctx.strokeStyle = y % 28 === 0 ? "rgba(255,244,218,0.22)" : "rgba(176,136,86,0.18)";
    sndctx.lineWidth = 4;
    sndctx.beginPath();
    sndctx.moveTo(0, y);
    sndctx.bezierCurveTo(170, y + 6, 340, y - 6, 512, y);
    sndctx.stroke();
  }

  // 7. Soft glowing particle sprite
  const [spriteCanvas, pctx] = createCanvas(128);
  const pgrad = pctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  pgrad.addColorStop(0, "rgba(255, 250, 226, 1)");
  pgrad.addColorStop(0.32, "rgba(248, 212, 124, 0.72)");
  pgrad.addColorStop(0.7, "rgba(235, 178, 86, 0.18)");
  pgrad.addColorStop(1, "rgba(235, 178, 86, 0)");
  pctx.fillStyle = pgrad;
  pctx.fillRect(0, 0, 128, 128);

  const sparkSprite = new THREE.CanvasTexture(spriteCanvas);
  sparkSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    stoneColor: finalizeTexture(stoneCanvas, 6, true),
    stoneBump: finalizeTexture(bumpCanvas, 6, false),
    grassColor: finalizeTexture(grassCanvas, 10, true),
    barkColor: finalizeTexture(barkCanvas, 2, true),
    barkEmissive: finalizeTexture(emissiveCanvas, 2, true),
    marbleColor: finalizeTexture(marbleCanvas, 4, true),
    obsidianColor: finalizeTexture(obsCanvas, 4, true),
    sandColor: finalizeTexture(sandCanvas, 5, true),
    sparkSprite,
  };
}
