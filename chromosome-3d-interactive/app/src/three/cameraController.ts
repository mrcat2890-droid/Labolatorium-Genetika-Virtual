import * as THREE from 'three';
import type { CameraStepAction, CameraViewPreset } from './types';

export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

/**
 * Pure pose helper for canonical cytogenetic viewing angles (mirrors DNA 3D cameraController.ts).
 */
export function computePresetCameraPose(
  preset: CameraViewPreset,
  distance: number,
  centerY: number,
): CameraPose {
  const d = Math.max(18, distance);
  if (preset === 'side') {
    return {
      position: new THREE.Vector3(d, centerY + 1.0, 2.0),
      target: new THREE.Vector3(0, centerY, 0),
    };
  }
  if (preset === 'top') {
    return {
      position: new THREE.Vector3(0, centerY + d * 0.92, d * 0.28),
      target: new THREE.Vector3(0, centerY, 0),
    };
  }
  return {
    position: new THREE.Vector3(0, centerY + 2.2, d),
    target: new THREE.Vector3(0, centerY, 0),
  };
}

export function computeStepCameraPose(
  action: CameraStepAction,
  currentPos: THREE.Vector3,
  target: THREE.Vector3,
  minDistance: number,
  maxDistance: number,
): CameraPose | null {
  const offset = currentPos.clone().sub(target);
  const sph = new THREE.Spherical().setFromVector3(offset);
  if (action === 'zoom_in') {
    sph.radius = Math.max(minDistance, sph.radius * 0.8);
  } else if (action === 'zoom_out') {
    sph.radius = Math.min(maxDistance, sph.radius * 1.25);
  } else if (action === 'rotate_left') {
    sph.theta -= Math.PI / 6;
  } else if (action === 'rotate_right') {
    sph.theta += Math.PI / 6;
  } else {
    return null;
  }
  const nextPos = target.clone().add(new THREE.Vector3().setFromSpherical(sph));
  return { position: nextPos, target: target.clone() };
}
