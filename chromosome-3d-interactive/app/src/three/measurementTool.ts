import * as THREE from 'three';
import type { MeasureUnit } from '../types/chromosome';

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

export function formatMeasureLength(um: number, unit: MeasureUnit): string {
  if (unit === 'nm') return `${Math.round(um * 1000).toLocaleString('en-US')} nm`;
  return `${um.toFixed(2)} µm`;
}

export function formatMeasureLabel(local: THREE.Vector3): string {
  const x = (local.x * SCENE_UNITS_TO_UM).toFixed(2);
  const y = (local.y * SCENE_UNITS_TO_UM).toFixed(2);
  return `(${x}, ${y} µm)`;
}

const PIN_COLORS = [0x38bdf8, 0xfbbf24, 0x34d399];
const UP_AXIS = new THREE.Vector3(0, 1, 0);

function addRulerSegment(
  group: THREE.Group,
  a: THREE.Vector3,
  b: THREE.Vector3,
  color: number,
): void {
  const diff = b.clone().sub(a);
  const len = diff.length();
  if (len < 1e-4) return;
  const dir = diff.clone().divideScalar(len);
  const quat = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir);

  const rodGeo = new THREE.CylinderGeometry(0.085, 0.085, len, 10);
  const rodMat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.94 });
  const rod = new THREE.Mesh(rodGeo, rodMat);
  rod.position.copy(a).lerp(b, 0.5);
  rod.quaternion.copy(quat);
  rod.renderOrder = 98;
  group.add(rod);

  // End perpendicular ticks for caliper clarity
  const perp = new THREE.Vector3(1, 0, 0).cross(dir);
  if (perp.lengthSq() < 1e-4) perp.set(0, 0, 1).cross(dir);
  perp.normalize();
  const tickQuat = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, perp);
  const tickGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.8, 6);
  const tickMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, depthTest: false, transparent: true, opacity: 0.92 });
  for (const pt of [a, b]) {
    const tick = new THREE.Mesh(tickGeo, tickMat);
    tick.position.copy(pt);
    tick.quaternion.copy(tickQuat);
    tick.renderOrder = 98;
    group.add(tick);
  }
}

/**
 * Rebuilds 3D measurement pins (spheres + soft halos), caliper rods with end ticks,
 * and angle protractor arc inside the provided THREE.Group.
 */
export function buildMeasure3DVisuals(
  group: THREE.Group,
  points: THREE.Vector3[],
  clearFn: (g: THREE.Group) => void,
): void {
  clearFn(group);
  for (let i = 0; i < points.length; i++) {
    const color = PIN_COLORS[i] ?? 0xffffff;
    const sp = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 14),
      new THREE.MeshBasicMaterial({ color, depthTest: false }),
    );
    sp.position.copy(points[i]);
    sp.renderOrder = 100;
    group.add(sp);

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 12, 12),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthTest: false }),
    );
    halo.position.copy(points[i]);
    halo.renderOrder = 99;
    group.add(halo);
  }

  if (points.length >= 2) {
    addRulerSegment(group, points[0], points[1], 0xfde047);
  }
  if (points.length >= 3) {
    addRulerSegment(group, points[1], points[2], 0x34d399);
    // Angle arc centered at vertex B (points[1])
    const vA = points[0].clone().sub(points[1]);
    const vC = points[2].clone().sub(points[1]);
    const lenA = vA.length();
    const lenC = vC.length();
    if (lenA > 1e-4 && lenC > 1e-4) {
      vA.divideScalar(lenA);
      vC.divideScalar(lenC);
      const radius = Math.min(lenA, lenC) * 0.36;
      const angle = Math.acos(THREE.MathUtils.clamp(vA.dot(vC), -1, 1));
      const steps = 28;
      const arcPts: THREE.Vector3[] = [];
      const fanPositions: number[] = [];
      const ortho = vC.clone().addScaledVector(vA, -vA.dot(vC));
      if (ortho.lengthSq() > 1e-6) {
        ortho.normalize();
        for (let s = 0; s <= steps; s++) {
          const theta = (s / steps) * angle;
          const p = points[1]
            .clone()
            .addScaledVector(vA, Math.cos(theta) * radius)
            .addScaledVector(ortho, Math.sin(theta) * radius);
          arcPts.push(p);
          if (s > 0) {
            const prev = arcPts[s - 1];
            fanPositions.push(
              points[1].x, points[1].y, points[1].z,
              prev.x, prev.y, prev.z,
              p.x, p.y, p.z,
            );
          }
        }
        const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
        const arcMat = new THREE.LineBasicMaterial({ color: 0x34d399, depthTest: false, transparent: true, opacity: 0.96 });
        const arcLine = new THREE.Line(arcGeo, arcMat);
        arcLine.renderOrder = 99;
        group.add(arcLine);

        // Translucent angle sector fill (matches DNA 3D MeasurementTool3D arcFill)
        if (fanPositions.length > 0) {
          const fillGeo = new THREE.BufferGeometry();
          fillGeo.setAttribute('position', new THREE.Float32BufferAttribute(fanPositions, 3));
          const fillMat = new THREE.MeshBasicMaterial({
            color: 0x34d399,
            depthTest: false,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
          });
          const fillMesh = new THREE.Mesh(fillGeo, fillMat);
          fillMesh.renderOrder = 97;
          group.add(fillMesh);
        }
      }
    }
  }
}
