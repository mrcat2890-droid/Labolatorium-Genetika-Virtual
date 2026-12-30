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

const ORBIT_STEP_RAD = THREE.MathUtils.degToRad(15);
const PAN_LIMIT = 24;

export function computeStepCameraPose(
  action: CameraStepAction,
  currentPos: THREE.Vector3,
  target: THREE.Vector3,
  minDistance: number,
  maxDistance: number,
  centerY = 0,
): CameraPose | null {
  const offset = currentPos.clone().sub(target);
  const sph = new THREE.Spherical().setFromVector3(offset);

  if (action === 'zoom_in') {
    sph.radius = Math.max(minDistance, sph.radius * 0.8);
    return {
      position: target.clone().add(new THREE.Vector3().setFromSpherical(sph)),
      target: target.clone(),
    };
  }
  if (action === 'zoom_out') {
    sph.radius = Math.min(maxDistance, sph.radius * 1.25);
    return {
      position: target.clone().add(new THREE.Vector3().setFromSpherical(sph)),
      target: target.clone(),
    };
  }
  if (action === 'rotate_left') {
    sph.theta -= ORBIT_STEP_RAD;
    return {
      position: target.clone().add(new THREE.Vector3().setFromSpherical(sph)),
      target: target.clone(),
    };
  }
  if (action === 'rotate_right') {
    sph.theta += ORBIT_STEP_RAD;
    return {
      position: target.clone().add(new THREE.Vector3().setFromSpherical(sph)),
      target: target.clone(),
    };
  }
  if (action === 'rotate_up') {
    sph.phi = Math.max(0.14, sph.phi - ORBIT_STEP_RAD);
    return {
      position: target.clone().add(new THREE.Vector3().setFromSpherical(sph)),
      target: target.clone(),
    };
  }
  if (action === 'rotate_down') {
    sph.phi = Math.min(Math.PI - 0.14, sph.phi + ORBIT_STEP_RAD);
    return {
      position: target.clone().add(new THREE.Vector3().setFromSpherical(sph)),
      target: target.clone(),
    };
  }
  if (action === 'center_pan') {
    const nextTarget = new THREE.Vector3(0, centerY, 0);
    return {
      position: nextTarget.clone().add(offset),
      target: nextTarget,
    };
  }
  if (action === 'pan_up' || action === 'pan_down' || action === 'pan_left' || action === 'pan_right') {
    const forward = target.clone().sub(currentPos).normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, worldUp);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const step = Math.max(1.2, offset.length() * 0.08);
    const delta = new THREE.Vector3();
    if (action === 'pan_up') delta.addScaledVector(up, step);
    if (action === 'pan_down') delta.addScaledVector(up, -step);
    if (action === 'pan_left') delta.addScaledVector(right, -step);
    if (action === 'pan_right') delta.addScaledVector(right, step);

    const nextTarget = target.clone().add(delta);
    nextTarget.x = THREE.MathUtils.clamp(nextTarget.x, -PAN_LIMIT, PAN_LIMIT);
    nextTarget.y = THREE.MathUtils.clamp(nextTarget.y, -PAN_LIMIT, PAN_LIMIT);
    nextTarget.z = THREE.MathUtils.clamp(nextTarget.z, -PAN_LIMIT, PAN_LIMIT);
    const actualDelta = nextTarget.clone().sub(target);
    return {
      position: currentPos.clone().add(actualDelta),
      target: nextTarget,
    };
  }
  return null;
}

/**
 * Computes a focus camera pose positioned on the outward radial face of the selected part
 * (mirrors DNA 3D cameraController.ts focusOnWorldPoint).
 */
export function computeOutwardFocusPose(
  worldTarget: THREE.Vector3,
  modelCenterWorld: THREE.Vector3,
  desiredDistance = 24,
  perspectiveOffsetRad = 0.16,
): CameraPose {
  const radial = worldTarget.clone().sub(modelCenterWorld);
  radial.y = 0;
  const dist = Math.max(14, desiredDistance);
  const baseTheta =
    radial.lengthSq() > 0.25 ? Math.atan2(radial.x, radial.z) + perspectiveOffsetRad : 0.14;
  const phi = Math.PI * 0.47;
  const offset = new THREE.Vector3().setFromSpherical(new THREE.Spherical(dist, phi, baseTheta));
  return {
    target: worldTarget.clone(),
    position: worldTarget.clone().add(offset),
  };
}
