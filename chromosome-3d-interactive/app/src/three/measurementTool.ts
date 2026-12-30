import * as THREE from 'three';

/**
 * Stylized mitotic chromosome length calibration:
 * ~25.2 scene units ≈ 5.04 µm (within canonical human metaphase range ~2–10 µm).
 */
export const SCENE_UNITS_TO_UM = 0.2;

export function distanceToUm(a: THREE.Vector3, b: THREE.Vector3): number {
  return a.distanceTo(b) * SCENE_UNITS_TO_UM;
}

export function angleDegreesABC(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): number {
  const ba = a.clone().sub(b);
  const bc = c.clone().sub(b);
  const lenA = ba.length();
  const lenC = bc.length();
  if (lenA <= 1e-6 || lenC <= 1e-6) return 0;
  const cos = THREE.MathUtils.clamp(ba.dot(bc) / (lenA * lenC), -1, 1);
  return THREE.MathUtils.radToDeg(Math.acos(cos));
}
