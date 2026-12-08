import * as THREE from "three";
import type { OutfitPaletteDef } from "../data/crafting";

export interface AngelaRig {
  root: THREE.Group;
  setOutfitPalette: (palette: OutfitPaletteDef) => void;
  setEquippedJewelry: (equippedIds: Set<string>) => void;
  update: (dt: number, moveSpeed: number, elapsedSec: number) => void;
}

/**
 * Articulated 3D explorer rig for Angela (no glasses, matching angela 2.jpg):
 * supports live outfit dye customization and 3D equippable crafted jewelry.
 */
export function createAngelaAvatar(): AngelaRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6beaa, roughness: 0.56, metalness: 0.02 });
  const robeMat = new THREE.MeshStandardMaterial({ color: 0xf1eadc, roughness: 0.72, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe7bd66,
    roughness: 0.25,
    metalness: 0.86,
    emissive: 0x3a2608,
    emissiveIntensity: 0.38,
  });
  const tealSashMat = new THREE.MeshStandardMaterial({ color: 0x174e52, roughness: 0.68, metalness: 0.08 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x161820, roughness: 0.50, metalness: 0.10 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x221d1b, roughness: 0.75 });
  const satchelMat = new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1414, roughness: 0.12 });
  const sapphireMat = new THREE.MeshStandardMaterial({
    color: 0x4ca9ff,
    emissive: 0x1d68c7,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.4,
  });

  // Torso & high-collared ivory wrap robe
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.54, 18), robeMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.11, 16, 1, true), goldMat);
  collar.position.y = 1.37;
  bodyPivot.add(collar);

  const lapelLeft = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34, 0.02), goldMat);
  lapelLeft.position.set(-0.06, 1.18, 0.17);
  lapelLeft.rotation.z = -0.32;
  const lapelRight = lapelLeft.clone();
  lapelRight.position.x = 0.06;
  lapelRight.rotation.z = 0.32;
  bodyPivot.add(lapelLeft, lapelRight);

  // Base Crescent Pendant + Upgraded Everlight Pendant Gem
  const pendant = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 10, 20, Math.PI * 1.45), goldMat);
  pendant.position.set(0, 1.24, 0.185);
  pendant.rotation.z = -0.4;
  bodyPivot.add(pendant);

  const everlightGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), sapphireMat);
  everlightGem.position.set(0, 1.23, 0.195);
  everlightGem.visible = false;
  bodyPivot.add(everlightGem);

  // Waist sash + flowing tail
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.228, 0.16, 20), tealSashMat);
  sash.position.y = 0.87;
  sash.castShadow = true;
  bodyPivot.add(sash);

  const sashTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.03), tealSashMat);
  sashTail.position.set(0.17, 0.66, 0.11);
  sashTail.rotation.z = -0.14;
  sashTail.castShadow = true;
  bodyPivot.add(sashTail);

  // Leather satchel & compass
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.08), satchelMat);
  satchel.position.set(-0.22, 0.76, 0.06);
  satchel.rotation.y = 0.25;
  satchel.castShadow = true;
  bodyPivot.add(satchel);

  const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 16), goldMat);
  compass.rotation.z = Math.PI / 2;
  compass.position.set(-0.24, 0.82, 0.13);
  bodyPivot.add(compass);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 0.68, 22), robeMat);
  skirt.position.y = 0.52;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  bodyPivot.add(skirt);

  const skirtHem = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.012, 8, 28), goldMat);
  skirtHem.rotation.x = Math.PI / 2;
  skirtHem.position.y = 0.19;
  bodyPivot.add(skirtHem);

  // Head + Aurora Crown slot (NO glasses)
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.56;
  bodyPivot.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.14, 14), skinMat);
  neck.position.y = -0.12;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 20), skinMat);
  head.scale.set(0.94, 1.04, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), skinMat);
  nose.position.set(0, -0.012, 0.138);
  headGroup.add(nose);

  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), eyeMat);
  leftEye.position.set(-0.048, 0.018, 0.124);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.048;
  headGroup.add(leftEye, rightEye);

  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat,
  );
  hairCrown.position.set(0, 0.015, -0.012);
  hairCrown.rotation.x = -0.18;
  headGroup.add(hairCrown);

  const hairBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.18, 0.34, 18, 1, false, Math.PI * 0.55, Math.PI * 0.9),
    hairMat,
  );
  hairBack.position.set(0, -0.12, -0.02);
  hairBack.castShadow = true;
  headGroup.add(hairBack);

  const bangLeft = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.17, 6, 10), hairMat);
  bangLeft.position.set(-0.115, -0.06, 0.06);
  bangLeft.rotation.z = 0.18;
  const bangRight = bangLeft.clone();
  bangRight.position.x = 0.115;
  bangRight.rotation.z = -0.18;
  headGroup.add(bangLeft, bangRight);

  // Equippable Aurora Crown
  const auroraCrown = new THREE.Group();
  const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.011, 10, 28), goldMat);
  circlet.rotation.x = Math.PI / 2 - 0.15;
  circlet.position.set(0, 0.115, -0.01);
  const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), sapphireMat);
  crownGem.position.set(0, 0.145, 0.125);
  auroraCrown.add(circlet, crownGem);
  auroraCrown.visible = false;
  headGroup.add(auroraCrown);

  // Arms + Ring & Bracelet slots
  const makeArm = (side: -1 | 1): { pivot: THREE.Group; bracelet: THREE.Mesh; ring: THREE.Mesh } => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.23, 1.30, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.44, 14), robeMat);
    sleeve.position.y = -0.20;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.06, 14), goldMat);
    cuff.position.y = -0.42;
    pivot.add(cuff);

    const bracelet = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 8, 18), sapphireMat);
    bracelet.rotation.x = Math.PI / 2;
    bracelet.position.y = -0.44;
    bracelet.visible = false;
    pivot.add(bracelet);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), skinMat);
    hand.position.y = -0.47;
    pivot.add(hand);

    const ring = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 0), sapphireMat);
    ring.position.set(side * 0.015, -0.48, 0.038);
    ring.visible = false;
    pivot.add(ring);

    pivot.rotation.z = side * 0.12;
    bodyPivot.add(pivot);
    return { pivot, bracelet, ring };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.10, 0.36, 0);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.32, 12), bootMat);
    boot.position.y = -0.18;
    boot.castShadow = true;
    pivot.add(boot);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), bootMat);
    toe.scale.set(0.9, 0.65, 1.35);
    toe.position.set(0, -0.33, 0.03);
    pivot.add(toe);
    bodyPivot.add(pivot);
    return pivot;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  let walkPhase = 0;

  return {
    root,
    setOutfitPalette: (palette: OutfitPaletteDef) => {
      robeMat.color.set(palette.robeColor);
      tealSashMat.color.set(palette.sashColor);
      goldMat.color.set(palette.trimColor);
    },
    setEquippedJewelry: (equippedIds: Set<string>) => {
      everlightGem.visible = equippedIds.has("everlight-pendant");
      auroraCrown.visible = equippedIds.has("aurora-crown");
      rightArm.ring.visible = equippedIds.has("celestial-bloom-ring");
      leftArm.bracelet.visible = equippedIds.has("starlight-bracelet");
    },
    update: (dt: number, moveSpeed: number, elapsedSec: number) => {
      const normalizedMove = Math.min(1, moveSpeed / 5.5);
      walkPhase += dt * (2.5 + moveSpeed * 2.1);

      const idleBreath = Math.sin(elapsedSec * 2.1) * 0.012;
      const walkBob = Math.abs(Math.sin(walkPhase)) * 0.045 * normalizedMove;
      bodyPivot.position.y = idleBreath + walkBob;
      bodyPivot.rotation.x = normalizedMove * 0.08;

      const stride = Math.sin(walkPhase) * 0.58 * normalizedMove;
      leftLeg.rotation.x = stride;
      rightLeg.rotation.x = -stride;
      leftArm.pivot.rotation.x = -stride * 0.72;
      rightArm.pivot.rotation.x = stride * 0.72;

      headGroup.rotation.y = Math.sin(elapsedSec * 0.85) * 0.04 * (1 - normalizedMove);
      hairBack.rotation.x = 0.06 + normalizedMove * 0.18 + Math.sin(elapsedSec * 2.4) * 0.03;
      sashTail.rotation.x = normalizedMove * 0.25 + Math.sin(walkPhase) * 0.06 * normalizedMove;
    },
  };
}
