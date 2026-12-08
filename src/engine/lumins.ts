import * as THREE from "three";
import type { LuminSpeciesDef } from "../data/lore";

export interface LuminCreatureRig {
  id: string;
  root: THREE.Group;
  update: (elapsedSec: number, dt: number, playerPos?: THREE.Vector3) => void;
}

export function createLuminCreature(species: LuminSpeciesDef): LuminCreatureRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: species.bodyColor,
    roughness: 0.72,
    metalness: 0.04,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: species.glowColor,
    emissive: species.glowColor,
    emissiveIntensity: 1.55,
    roughness: 0.35,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x151218, roughness: 0.1 });

  // Soft rounded torso + head
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.22, 8, 16), bodyMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.26;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 16), bodyMat);
  head.position.set(0, 0.42, 0.18);
  head.castShadow = true;
  root.add(head);

  // Expressive eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), eyeMat);
  eyeL.position.set(-0.072, 0.44, 0.325);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.072;
  root.add(eyeL, eyeR);

  // Big soft fantasy ears
  const earGeo = new THREE.ConeGeometry(0.065, 0.22, 10);
  const earL = new THREE.Mesh(earGeo, bodyMat);
  earL.position.set(-0.12, 0.58, 0.14);
  earL.rotation.z = 0.42;
  earL.rotation.x = 0.15;
  const earR = earL.clone();
  earR.position.x = 0.12;
  earR.rotation.z = -0.42;
  root.add(earL, earR);

  // Four stable paws
  const pawGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const pawPositions: [number, number, number][] = [
    [-0.10, 0.06, 0.14],
    [0.10, 0.06, 0.14],
    [-0.11, 0.06, -0.14],
    [0.11, 0.06, -0.14],
  ];
  for (const [px, py, pz] of pawPositions) {
    const paw = new THREE.Mesh(pawGeo, bodyMat);
    paw.position.set(px, py, pz);
    root.add(paw);
  }

  // Luminous fluffy tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.28, -0.22);
  const tailBulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), glowMat);
  tailBulb.scale.set(0.85, 0.85, 1.45);
  tailBulb.position.set(0, 0.09, -0.14);
  tailPivot.add(tailBulb);
  root.add(tailPivot);

  return {
    id: species.id,
    root,
    update: (elapsedSec: number, dt: number, playerPos?: THREE.Vector3) => {
      const phase = elapsedSec * 3.1 + species.position[0];
      tailPivot.rotation.y = Math.sin(phase * 1.4) * 0.35;
      tailPivot.rotation.x = 0.35 + Math.sin(phase) * 0.12;
      head.rotation.z = Math.sin(phase * 0.5) * 0.08;

      if (playerPos) {
        const dx = playerPos.x - root.position.x;
        const dz = playerPos.z - root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.85) {
          const speed = Math.min(4.8, (dist - 1.4) * 2.1);
          root.position.x += (dx / dist) * speed * dt;
          root.position.z += (dz / dist) * speed * dt;
          root.position.y = Math.abs(Math.sin(elapsedSec * 7.5)) * 0.12;
          root.rotation.y = Math.atan2(dx, dz);
        } else {
          root.position.y = Math.abs(Math.sin(elapsedSec * 2.2)) * 0.03;
        }
      } else {
        head.position.y = 0.42 + Math.sin(phase) * 0.025;
      }
    },
  };
}
