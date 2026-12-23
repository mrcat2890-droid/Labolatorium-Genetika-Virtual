import * as THREE from 'three';
import { CONFORMATIONS } from '../data/dnaData';
import {
    ConformationType,
    MeasureModeType,
    MeasurePoint,
    MeasurePresetType,
    MeasureUnitType,
    MeasurementResult
} from '../types/dna';
import { MeasurementOverlayPositions } from './types';

export interface CalibratedScale {
    source: 'pdb' | 'conformation';
    conformation: ConformationType;
    radialAngstromPerUnit: number;
    axialAngstromPerUnit: number;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const PIN_COLORS: Record<'A' | 'B' | 'C', number> = {
    A: 0x38bdf8, // cyan
    B: 0xfbbf24, // amber
    C: 0x34d399  // emerald
};

export function getCalibratedScale(
    conformation: ConformationType,
    pdbAngstromPerUnit?: number
): CalibratedScale {
    if (typeof pdbAngstromPerUnit === 'number' && Number.isFinite(pdbAngstromPerUnit) && pdbAngstromPerUnit > 0) {
        return {
            source: 'pdb',
            conformation,
            radialAngstromPerUnit: pdbAngstromPerUnit,
            axialAngstromPerUnit: pdbAngstromPerUnit
        };
    }
    const conf = CONFORMATIONS[conformation] || CONFORMATIONS.B;
    return {
        source: 'conformation',
        conformation,
        radialAngstromPerUnit: conf.radiusAngstrom / conf.radius,
        axialAngstromPerUnit: conf.riseAngstrom / conf.heightStep
    };
}

/**
 * Converts a displacement vector in DNA local scene units into calibrated Ångströms.
 * - For PDB files: uniform exact 1/scaleFactor conversion.
 * - For procedural B/A/Z helices: radial (X,Z) and axial (Y) factors match published crystallography.
 */
export function computeCalibratedDistanceAngstrom(
    a: { x: number; y: number; z: number },
    b: { x: number; y: number; z: number },
    scale: CalibratedScale
): number {
    const dx = (b.x - a.x) * scale.radialAngstromPerUnit;
    const dy = (b.y - a.y) * scale.axialAngstromPerUnit;
    const dz = (b.z - a.z) * scale.radialAngstromPerUnit;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Computes bond/structural angle ∠ABC (vertex at B) in degrees within calibrated Ångström space.
 */
export function computeCalibratedAngleDeg(
    a: { x: number; y: number; z: number },
    b: { x: number; y: number; z: number },
    c: { x: number; y: number; z: number },
    scale: CalibratedScale
): number | null {
    const bax = (a.x - b.x) * scale.radialAngstromPerUnit;
    const bay = (a.y - b.y) * scale.axialAngstromPerUnit;
    const baz = (a.z - b.z) * scale.radialAngstromPerUnit;
    const bcx = (c.x - b.x) * scale.radialAngstromPerUnit;
    const bcy = (c.y - b.y) * scale.axialAngstromPerUnit;
    const bcz = (c.z - b.z) * scale.radialAngstromPerUnit;

    const lenBA = Math.sqrt(bax * bax + bay * bay + baz * baz);
    const lenBC = Math.sqrt(bcx * bcx + bcy * bcy + bcz * bcz);
    if (lenBA < 1e-5 || lenBC < 1e-5) return null;

    const dot = (bax * bcx + bay * bcy + baz * bcz) / (lenBA * lenBC);
    const clamped = Math.max(-1, Math.min(1, dot));
    return (Math.acos(clamped) * 180) / Math.PI;
}

export function formatLength(angstrom: number, unit: MeasureUnitType): string {
    if (unit === 'nm') return `${(angstrom / 10).toFixed(2)} nm`;
    return `${angstrom.toFixed(1)} Å`;
}

/**
 * Headless 3D ruler & angle protractor attached directly inside `dnaContainer`
 * so picked pins, ruler cylinders, end ticks, and angle arc move seamlessly with the DNA.
 */
export class MeasurementTool3D {
    public readonly group = new THREE.Group();

    private mode: MeasureModeType = 'off';
    private unit: MeasureUnitType = 'A';
    private points: MeasurePoint[] = [];
    private presetLabel: string | null = null;
    private scale: CalibratedScale = getCalibratedScale('B');

    private pinGeo: THREE.SphereGeometry;
    private haloGeo: THREE.SphereGeometry;
    private cylGeo: THREE.CylinderGeometry;
    private tickGeo: THREE.CylinderGeometry;

    private pinMats: Record<'A' | 'B' | 'C', THREE.MeshBasicMaterial>;
    private haloMats: Record<'A' | 'B' | 'C', THREE.MeshBasicMaterial>;
    private rulerMat: THREE.MeshBasicMaterial;
    private tickMat: THREE.MeshBasicMaterial;
    private arcLineMat: THREE.LineBasicMaterial;
    private arcFillMat: THREE.MeshBasicMaterial;

    private pinMeshes: Record<'A' | 'B' | 'C', THREE.Mesh>;
    private haloMeshes: Record<'A' | 'B' | 'C', THREE.Mesh>;
    private segAB: THREE.Mesh;
    private segBC: THREE.Mesh;
    private tickA: THREE.Mesh;
    private tickB: THREE.Mesh;
    private arcLine: THREE.Line | null = null;
    private arcFill: THREE.Mesh | null = null;

    private tempA = new THREE.Vector3();
    private tempB = new THREE.Vector3();
    private tempC = new THREE.Vector3();
    private tempDir = new THREE.Vector3();
    private tempOrtho = new THREE.Vector3();
    private tempMid = new THREE.Vector3();
    private tempProj = new THREE.Vector3();
    private tempQuat = new THREE.Quaternion();

    constructor() {
        this.group.name = 'lab_measurement_tool';
        this.group.renderOrder = 60;

        this.pinGeo = new THREE.SphereGeometry(0.24, 16, 12);
        this.haloGeo = new THREE.SphereGeometry(0.42, 16, 12);
        this.cylGeo = new THREE.CylinderGeometry(0.065, 0.065, 1, 10, 1, false);
        this.tickGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8, 1, false);

        this.pinMats = {
            A: new THREE.MeshBasicMaterial({ color: PIN_COLORS.A, depthTest: false, transparent: true, opacity: 0.96 }),
            B: new THREE.MeshBasicMaterial({ color: PIN_COLORS.B, depthTest: false, transparent: true, opacity: 0.96 }),
            C: new THREE.MeshBasicMaterial({ color: PIN_COLORS.C, depthTest: false, transparent: true, opacity: 0.96 })
        };
        this.haloMats = {
            A: new THREE.MeshBasicMaterial({ color: PIN_COLORS.A, depthTest: false, transparent: true, opacity: 0.28 }),
            B: new THREE.MeshBasicMaterial({ color: PIN_COLORS.B, depthTest: false, transparent: true, opacity: 0.28 }),
            C: new THREE.MeshBasicMaterial({ color: PIN_COLORS.C, depthTest: false, transparent: true, opacity: 0.28 })
        };
        this.rulerMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, depthTest: false, transparent: true, opacity: 0.92 });
        this.tickMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false, transparent: true, opacity: 0.88 });
        this.arcLineMat = new THREE.LineBasicMaterial({ color: 0x34d399, depthTest: false, transparent: true, opacity: 0.95 });
        this.arcFillMat = new THREE.MeshBasicMaterial({
            color: 0x34d399,
            depthTest: false,
            transparent: true,
            opacity: 0.2,
            side: THREE.DoubleSide
        });

        this.pinMeshes = {
            A: this.createPin('A'),
            B: this.createPin('B'),
            C: this.createPin('C')
        };
        this.haloMeshes = {
            A: this.createHalo('A'),
            B: this.createHalo('B'),
            C: this.createHalo('C')
        };

        this.segAB = new THREE.Mesh(this.cylGeo, this.rulerMat);
        this.segBC = new THREE.Mesh(this.cylGeo, this.rulerMat);
        this.tickA = new THREE.Mesh(this.tickGeo, this.tickMat);
        this.tickB = new THREE.Mesh(this.tickGeo, this.tickMat);
        [this.segAB, this.segBC, this.tickA, this.tickB].forEach(m => {
            m.visible = false;
            m.renderOrder = 61;
            this.group.add(m);
        });
    }

    private createPin(slot: 'A' | 'B' | 'C'): THREE.Mesh {
        const m = new THREE.Mesh(this.pinGeo, this.pinMats[slot]);
        m.visible = false;
        m.renderOrder = 65;
        this.group.add(m);
        return m;
    }

    private createHalo(slot: 'A' | 'B' | 'C'): THREE.Mesh {
        const m = new THREE.Mesh(this.haloGeo, this.haloMats[slot]);
        m.visible = false;
        m.renderOrder = 64;
        this.group.add(m);
        return m;
    }

    public setMode(mode: MeasureModeType): void {
        if (this.mode === mode) return;
        this.mode = mode;
        // Keep preset visible when turning off? Clear when switching between distance/angle so slots stay clean
        if (mode === 'off') {
            this.points = [];
            this.presetLabel = null;
        } else {
            this.points = [];
            this.presetLabel = null;
        }
        this.syncMeshes();
    }

    public setUnit(unit: MeasureUnitType): void {
        this.unit = unit;
    }

    public setScale(scale: CalibratedScale): void {
        this.scale = scale;
    }

    public clear(): void {
        this.points = [];
        this.presetLabel = null;
        this.syncMeshes();
    }

    public addLocalPoint(localPos: THREE.Vector3, label: string): MeasurementResult {
        this.presetLabel = null;
        const maxPts = this.mode === 'angle' ? 3 : 2;
        if (this.points.length >= maxPts) {
            this.points = [];
        }
        const slots: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
        const slot = slots[this.points.length];
        this.points.push({
            slot,
            label,
            x: localPos.x,
            y: localPos.y,
            z: localPos.z
        });
        this.syncMeshes();
        return this.getResult();
    }

    /**
     * Places crystallographically exact reference rulers directly on synthetic B/A/Z-DNA.
     * - diameter: P–P helical envelope span across opposite sides of helix axis (2 * radius)
     * - rise: pure axial step Δy between two consecutive base pairs (3.38 / 2.56 / 3.71 Å)
     * - pitch: pure axial span over 1 helical turn (bpPerTurn * heightStep, capped to helix height)
     */
    public applyPreset(preset: MeasurePresetType, confId: ConformationType, pairYMin: number, pairYMax: number, numPairs: number): MeasurementResult {
        const conf = CONFORMATIONS[confId] || CONFORMATIONS.B;
        this.scale = getCalibratedScale(confId);
        this.mode = 'distance';

        const midY = (pairYMin + pairYMax) * 0.5;
        if (preset === 'diameter') {
            this.points = [
                { slot: 'A', label: `P (−X) · ${confId}-DNA`, x: -conf.radius, y: midY, z: 0 },
                { slot: 'B', label: `P (+X) · ${confId}-DNA`, x: conf.radius, y: midY, z: 0 }
            ];
            this.presetLabel = `Diameter P–P ${confId}-DNA`;
        } else if (preset === 'rise') {
            const xEdge = conf.radius * 1.12;
            const y0 = midY - conf.heightStep * 0.5;
            const y1 = midY + conf.heightStep * 0.5;
            this.points = [
                { slot: 'A', label: 'Pasangan i', x: xEdge, y: y0, z: 0 },
                { slot: 'B', label: 'Pasangan i+1', x: xEdge, y: y1, z: 0 }
            ];
            this.presetLabel = `Rise 1 pb (${confId}-DNA)`;
        } else {
            const spanPairs = Math.min(Math.max(1, numPairs - 1), conf.bpPerTurn);
            const spanH = spanPairs * conf.heightStep;
            const xEdge = -conf.radius * 1.18;
            this.points = [
                { slot: 'A', label: 'Putaran 0°', x: xEdge, y: midY - spanH * 0.5, z: 0 },
                { slot: 'B', label: `${spanPairs.toFixed(spanPairs % 1 === 0 ? 0 : 1)} pb`, x: xEdge, y: midY + spanH * 0.5, z: 0 }
            ];
            this.presetLabel =
                spanPairs < conf.bpPerTurn - 0.05
                    ? `Bentang Aksial (${spanPairs.toFixed(1)} pb)`
                    : `Pitch 1 Putaran (${conf.bpPerTurn} pb)`;
        }
        this.syncMeshes();
        return this.getResult();
    }

    public getResult(): MeasurementResult {
        const pA = this.points[0];
        const pB = this.points[1];
        const pC = this.points[2];

        const distanceAB = pA && pB ? computeCalibratedDistanceAngstrom(pA, pB, this.scale) : null;
        const distanceBC = pB && pC ? computeCalibratedDistanceAngstrom(pB, pC, this.scale) : null;
        const angleDeg = pA && pB && pC ? computeCalibratedAngleDeg(pA, pB, pC, this.scale) : null;

        return {
            mode: this.mode,
            points: this.points.map(p => ({ ...p })),
            distanceAngstrom: this.mode === 'distance' && distanceAB !== null ? Number(distanceAB.toFixed(2)) : null,
            distanceAB: distanceAB !== null ? Number(distanceAB.toFixed(2)) : null,
            distanceBC: distanceBC !== null ? Number(distanceBC.toFixed(2)) : null,
            angleDeg: angleDeg !== null ? Number(angleDeg.toFixed(1)) : null,
            presetLabel: this.presetLabel,
            scaleSource: this.scale.source,
            conformation: this.scale.conformation
        };
    }

    private clearArc(): void {
        if (this.arcLine) {
            this.arcLine.geometry.dispose();
            this.group.remove(this.arcLine);
            this.arcLine = null;
        }
        if (this.arcFill) {
            this.arcFill.geometry.dispose();
            this.group.remove(this.arcFill);
            this.arcFill = null;
        }
    }

    private placeSegment(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void {
        this.tempDir.subVectors(to, from);
        const len = this.tempDir.length();
        if (len < 1e-4) {
            mesh.visible = false;
            return;
        }
        mesh.position.copy(from).addScaledVector(this.tempDir, 0.5);
        this.tempQuat.setFromUnitVectors(UP_AXIS, this.tempDir.normalize());
        mesh.quaternion.copy(this.tempQuat);
        mesh.scale.set(1, len, 1);
        mesh.visible = true;
    }

    private syncMeshes(): void {
        this.clearArc();
        (['A', 'B', 'C'] as const).forEach(s => {
            this.pinMeshes[s].visible = false;
            this.haloMeshes[s].visible = false;
        });
        this.segAB.visible = false;
        this.segBC.visible = false;
        this.tickA.visible = false;
        this.tickB.visible = false;

        if (this.points.length === 0) return;

        for (const p of this.points) {
            this.pinMeshes[p.slot].position.set(p.x, p.y, p.z);
            this.haloMeshes[p.slot].position.set(p.x, p.y, p.z);
            this.pinMeshes[p.slot].visible = true;
            this.haloMeshes[p.slot].visible = true;
        }

        if (this.points.length >= 2) {
            this.tempA.set(this.points[0].x, this.points[0].y, this.points[0].z);
            this.tempB.set(this.points[1].x, this.points[1].y, this.points[1].z);
            this.placeSegment(this.segAB, this.tempA, this.tempB);

            // End tick caps for classic distance ruler feel
            if (this.mode === 'distance') {
                this.tempDir.subVectors(this.tempB, this.tempA).normalize();
                const ref = Math.abs(this.tempDir.y) < 0.85 ? UP_AXIS : new THREE.Vector3(1, 0, 0);
                this.tempOrtho.crossVectors(this.tempDir, ref).normalize();
                this.tempQuat.setFromUnitVectors(UP_AXIS, this.tempOrtho);
                this.tickA.position.copy(this.tempA);
                this.tickA.quaternion.copy(this.tempQuat);
                this.tickA.visible = true;
                this.tickB.position.copy(this.tempB);
                this.tickB.quaternion.copy(this.tempQuat);
                this.tickB.visible = true;
            }
        }

        if (this.mode === 'angle' && this.points.length === 3) {
            this.tempA.set(this.points[0].x, this.points[0].y, this.points[0].z);
            this.tempB.set(this.points[1].x, this.points[1].y, this.points[1].z);
            this.tempC.set(this.points[2].x, this.points[2].y, this.points[2].z);
            this.placeSegment(this.segBC, this.tempB, this.tempC);

            const v1 = this.tempA.clone().sub(this.tempB);
            const v2 = this.tempC.clone().sub(this.tempB);
            const l1 = v1.length();
            const l2 = v2.length();
            if (l1 > 1e-4 && l2 > 1e-4) {
                v1.divideScalar(l1);
                v2.divideScalar(l2);
                const arcR = Math.min(2.2, Math.max(0.75, Math.min(l1, l2) * 0.42));
                const theta = Math.acos(Math.max(-1, Math.min(1, v1.dot(v2))));
                const normal = new THREE.Vector3().crossVectors(v1, v2);
                if (normal.lengthSq() < 1e-8) {
                    normal.set(0, 0, 1);
                } else {
                    normal.normalize();
                }

                const segs = 28;
                const arcPts: THREE.Vector3[] = [];
                const fanPositions: number[] = [];
                for (let i = 0; i <= segs; i++) {
                    const ang = (i / segs) * theta;
                    const p = v1.clone().applyAxisAngle(normal, ang).multiplyScalar(arcR).add(this.tempB);
                    arcPts.push(p);
                    if (i > 0) {
                        const prev = arcPts[i - 1];
                        fanPositions.push(
                            this.tempB.x, this.tempB.y, this.tempB.z,
                            prev.x, prev.y, prev.z,
                            p.x, p.y, p.z
                        );
                    }
                }
                const lineGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
                this.arcLine = new THREE.Line(lineGeo, this.arcLineMat);
                this.arcLine.renderOrder = 62;
                this.group.add(this.arcLine);

                if (fanPositions.length > 0) {
                    const fillGeo = new THREE.BufferGeometry();
                    fillGeo.setAttribute('position', new THREE.Float32BufferAttribute(fanPositions, 3));
                    this.arcFill = new THREE.Mesh(fillGeo, this.arcFillMat);
                    this.arcFill.renderOrder = 59;
                    this.group.add(this.arcFill);
                }
            }
        }
    }

    public projectOverlay(
        camera: THREE.Camera,
        containerMatrixWorld: THREE.Matrix4,
        width: number,
        height: number
    ): MeasurementOverlayPositions {
        if (this.points.length === 0) {
            return { active: this.mode !== 'off', mode: this.mode, unit: this.unit, pins: [], badge: null };
        }

        const pins = this.points.map(p => {
            this.tempProj.set(p.x, p.y, p.z).applyMatrix4(containerMatrixWorld).project(camera);
            const visible = this.tempProj.z >= -1 && this.tempProj.z <= 1;
            return {
                slot: p.slot,
                x: (this.tempProj.x * 0.5 + 0.5) * width,
                y: (-this.tempProj.y * 0.5 + 0.5) * height,
                visible
            };
        });

        let badge: MeasurementOverlayPositions['badge'] = null;
        const result = this.getResult();
        if (this.mode === 'distance' && result.distanceAngstrom !== null && this.points.length >= 2) {
            this.tempMid.set(
                (this.points[0].x + this.points[1].x) * 0.5,
                (this.points[0].y + this.points[1].y) * 0.5,
                (this.points[0].z + this.points[1].z) * 0.5
            );
            this.tempMid.applyMatrix4(containerMatrixWorld).project(camera);
            badge = {
                x: (this.tempMid.x * 0.5 + 0.5) * width,
                y: (-this.tempMid.y * 0.5 + 0.5) * height,
                text: formatLength(result.distanceAngstrom, this.unit),
                visible: this.tempMid.z >= -1 && this.tempMid.z <= 1
            };
        } else if (this.mode === 'angle' && result.angleDeg !== null && this.points.length === 3) {
            const v1 = new THREE.Vector3(
                this.points[0].x - this.points[1].x,
                this.points[0].y - this.points[1].y,
                this.points[0].z - this.points[1].z
            ).normalize();
            const v2 = new THREE.Vector3(
                this.points[2].x - this.points[1].x,
                this.points[2].y - this.points[1].y,
                this.points[2].z - this.points[1].z
            ).normalize();
            const bisect = v1.add(v2);
            if (bisect.lengthSq() < 1e-6) bisect.set(0, 1, 0);
            bisect.normalize();
            this.tempMid.set(
                this.points[1].x + bisect.x * 1.65,
                this.points[1].y + bisect.y * 1.65,
                this.points[1].z + bisect.z * 1.65
            );
            this.tempMid.applyMatrix4(containerMatrixWorld).project(camera);
            badge = {
                x: (this.tempMid.x * 0.5 + 0.5) * width,
                y: (-this.tempMid.y * 0.5 + 0.5) * height,
                text: `${result.angleDeg.toFixed(1)}°`,
                visible: this.tempMid.z >= -1 && this.tempMid.z <= 1
            };
        }

        return { active: this.mode !== 'off' || this.points.length > 0, mode: this.mode, unit: this.unit, pins, badge };
    }

    public dispose(): void {
        this.clearArc();
        this.pinGeo.dispose();
        this.haloGeo.dispose();
        this.cylGeo.dispose();
        this.tickGeo.dispose();
        Object.values(this.pinMats).forEach(m => m.dispose());
        Object.values(this.haloMats).forEach(m => m.dispose());
        this.rulerMat.dispose();
        this.tickMat.dispose();
        this.arcLineMat.dispose();
        this.arcFillMat.dispose();
        this.group.clear();
    }
}
