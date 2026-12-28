import * as THREE from 'three';
import { ColorPaletteMode, HEMO_PALETTES } from '../utils/palette';
import type {
  HematoBlenderCoreAssets,
  HematoBlenderImmunoAssets,
} from './blenderAssetLoader';

/**
 * Generates an accurate mathematical Biconcave Discoid BufferGeometry (LatheGeometry)
 * using the Evans & Fung (1972) physiological red blood cell profile equation:
 * y(r) = R0 * sqrt(1 - (r/R0)^2) * (C0 + C2*(r/R0)^2 + C4*(r/R0)^4)
 */
export function createBiconcaveErythrocyteGeometry(
  radialSteps = 28,
  tubularSegments = 48,
  radiusScale = 1.0
): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const R0 = 1.0 * radiusScale;
  const C0 = 0.1035805;
  const C2 = 1.0012695;
  const C4 = -0.561381;

  // Build profile from top center (r=0, +y) around outer rim (r=R0, y=0) to bottom center (r=0, -y)
  for (let i = 0; i <= radialSteps; i++) {
    const theta = (i / radialSteps) * Math.PI; // 0 to PI
    const rRatio = Math.sin(theta);
    const signY = Math.cos(theta) >= 0 ? 1 : -1;

    const r2 = rRatio * rRatio;
    const r4 = r2 * r2;
    const env = Math.sqrt(Math.max(0, 1.0 - r2));
    const halfThickness = R0 * env * (C0 + C2 * r2 + C4 * r4);

    // At theta=0 and theta=PI, r=0
    const x = rRatio * R0;
    const y = signY * Math.abs(halfThickness);
    points.push(new THREE.Vector2(x, y));
  }

  const geometry = new THREE.LatheGeometry(points, tubularSegments);
  geometry.computeVertexNormals();
  geometry.computeTangents();
  return geometry;
}

/**
 * Shared Geometry & Material Cache so creating 40+ composite RBCs and antibodies
 * generates zero redundant GPU buffers and maintains 60fps.
 */
export class HemoAssetLibrary {
  // Active geometries (may point to procedural Three.js or Blender HD GLB assets)
  public rbcHullGeo: THREE.BufferGeometry;
  public rbcSpectrinRingGeo: THREE.TorusGeometry;
  public rbcDimpleCapGeo: THREE.CylinderGeometry;

  // Antigen geometries (active)
  public agAStalkGeo: THREE.BufferGeometry;
  public agBStalkGeo: THREE.BufferGeometry;
  public antigenACapGeo: THREE.BufferGeometry; // Pyramidal N-acetylgalactosamine (GalNAc)
  public antigenBCapGeo: THREE.BufferGeometry; // Hexagonal D-galactose ring (Gal)
  public antigenDHelixGeo: THREE.BufferGeometry; // 12-pass transmembrane bundle
  public antigenDDomeGeo: THREE.BufferGeometry;

  // Immutable procedural fallbacks for instant THREE.JS <-> BLENDER HD switching
  private readonly procRbcHullGeo: THREE.LatheGeometry;
  private readonly procStalkGeo: THREE.CylinderGeometry;
  private readonly procAntigenACapGeo: THREE.ConeGeometry;
  private readonly procAntigenBCapGeo: THREE.CylinderGeometry;
  private readonly procAntigenDHelixGeo: THREE.CylinderGeometry;
  private readonly procAntigenDDomeGeo: THREE.SphereGeometry;
  public isUsingBlenderCore = false;

  // Blender Paket B immuno & C5b-9 pore assets
  public blenderImmuno: HematoBlenderImmunoAssets | null = null;
  public isUsingBlenderImmuno = false;
  public macPoreMat: THREE.MeshStandardMaterial;

  // Antibody geometries
  public fcStemGeo: THREE.CylinderGeometry;
  public fabArmGeo: THREE.CylinderGeometry;
  public hingeSphereGeo: THREE.SphereGeometry;
  public paratopeClampGeo: THREE.TorusGeometry;
  public jChainRingGeo: THREE.TorusGeometry;

  // PBR Materials with varied roughness/metalness (>= 0.25 variation across parts)
  public spectrinMat: THREE.MeshStandardMaterial;
  public stalkMat: THREE.MeshStandardMaterial;
  public antigenAMat: THREE.MeshStandardMaterial;
  public antigenBMat: THREE.MeshStandardMaterial;
  public antigenDMat: THREE.MeshStandardMaterial;

  public antiAMatFc: THREE.MeshStandardMaterial;
  public antiAMatFab: THREE.MeshStandardMaterial;
  public antiBMatFc: THREE.MeshStandardMaterial;
  public antiBMatFab: THREE.MeshStandardMaterial;
  public antiDMatFc: THREE.MeshStandardMaterial;
  public antiDMatFab: THREE.MeshStandardMaterial;

  constructor() {
    this.procRbcHullGeo = createBiconcaveErythrocyteGeometry(26, 44, 1.0);
    this.rbcHullGeo = this.procRbcHullGeo;
    this.rbcSpectrinRingGeo = new THREE.TorusGeometry(0.68, 0.045, 10, 32);
    this.rbcSpectrinRingGeo.rotateX(Math.PI / 2);
    this.rbcDimpleCapGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 20);

    // Antigen parts (procedural defaults)
    this.procStalkGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.16, 8);
    this.procStalkGeo.translate(0, 0.08, 0);
    this.agAStalkGeo = this.procStalkGeo;
    this.agBStalkGeo = this.procStalkGeo;

    this.procAntigenACapGeo = new THREE.ConeGeometry(0.058, 0.11, 5);
    this.procAntigenACapGeo.translate(0, 0.19, 0);
    this.antigenACapGeo = this.procAntigenACapGeo;

    this.procAntigenBCapGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.05, 6);
    this.procAntigenBCapGeo.rotateX(Math.PI / 2);
    this.procAntigenBCapGeo.translate(0, 0.18, 0);
    this.antigenBCapGeo = this.procAntigenBCapGeo;

    this.procAntigenDHelixGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.12, 10);
    this.antigenDHelixGeo = this.procAntigenDHelixGeo;
    this.procAntigenDDomeGeo = new THREE.SphereGeometry(0.068, 12, 8);
    this.procAntigenDDomeGeo.translate(0, 0.068, 0);
    this.antigenDDomeGeo = this.procAntigenDDomeGeo;

    // Antibody parts
    this.fcStemGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.28, 10);
    this.fabArmGeo = new THREE.CylinderGeometry(0.026, 0.03, 0.24, 10);
    this.hingeSphereGeo = new THREE.SphereGeometry(0.048, 12, 10);
    this.paratopeClampGeo = new THREE.TorusGeometry(0.045, 0.016, 8, 16, Math.PI * 1.25);
    this.jChainRingGeo = new THREE.TorusGeometry(0.14, 0.024, 10, 24);

    // Materials
    this.spectrinMat = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      roughness: 0.65,
      metalness: 0.1
    });

    this.stalkMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.5,
      metalness: 0.2
    });

    // Antigen A = Cyan/Sky Blue (#38bdf8) to match Anti-A blue reagent convention
    this.antigenAMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.55
    });

    // Antigen B = Gold/Amber (#facc15) to match Anti-B yellow reagent convention
    this.antigenBMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#ca8a04',
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.6
    });

    // Antigen D (RhD) = Emerald (#10b981) transmembrane complex
    this.antigenDMat = new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: '#059669',
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.5
    });

    // Antibodies with distinct roughness/metalness contrast between Fc stem and Fab arms
    this.antiAMatFc = new THREE.MeshStandardMaterial({
      color: '#2563eb',
      roughness: 0.48,
      metalness: 0.35
    });
    this.antiAMatFab = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      emissive: '#1d4ed8',
      emissiveIntensity: 0.3,
      roughness: 0.18,
      metalness: 0.72
    });

    this.antiBMatFc = new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.48,
      metalness: 0.35
    });
    this.antiBMatFab = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#b45309',
      emissiveIntensity: 0.3,
      roughness: 0.18,
      metalness: 0.72
    });

    this.antiDMatFc = new THREE.MeshStandardMaterial({
      color: '#059669',
      roughness: 0.48,
      metalness: 0.35
    });
    this.antiDMatFab = new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#047857',
      emissiveIntensity: 0.3,
      roughness: 0.18,
      metalness: 0.72
    });

    this.macPoreMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.58
    });
  }

  public applyPalette(mode: ColorPaletteMode) {
    const p = HEMO_PALETTES[mode];
    this.antigenAMat.color.set(p.antigenA.color);
    this.antigenAMat.emissive.set(p.antigenA.emissive);
    this.antigenBMat.color.set(p.antigenB.color);
    this.antigenBMat.emissive.set(p.antigenB.emissive);
    this.antigenDMat.color.set(p.antigenD.color);
    this.antigenDMat.emissive.set(p.antigenD.emissive);

    this.antiAMatFc.color.set(p.antigenA.fc);
    this.antiAMatFab.color.set(p.antigenA.fab);
    this.antiAMatFab.emissive.set(p.antigenA.fabEmissive);

    this.antiBMatFc.color.set(p.antigenB.fc);
    this.antiBMatFab.color.set(p.antigenB.fab);
    this.antiBMatFab.emissive.set(p.antigenB.fabEmissive);

    this.antiDMatFc.color.set(p.antigenD.fc);
    this.antiDMatFab.color.set(p.antigenD.fab);
    this.antiDMatFab.emissive.set(p.antigenD.fabEmissive);

    this.macPoreMat.color.set(p.haloHemolyzed);
    this.macPoreMat.emissive.set(p.statusLysisHex);
  }

  private syncVertexColorFlag(mat: THREE.MeshStandardMaterial, geo: THREE.BufferGeometry) {
    const hasCol = Boolean(geo.attributes.color);
    if (mat.vertexColors !== hasCol) {
      mat.vertexColors = hasCol;
      mat.needsUpdate = true;
    }
  }

  public applyBlenderCoreAssets(assets: HematoBlenderCoreAssets) {
    this.rbcHullGeo = assets.rbcGeo;
    this.agAStalkGeo = assets.agAStalkGeo;
    this.agBStalkGeo = assets.agBStalkGeo;
    this.antigenACapGeo = assets.agACapGeo;
    this.antigenBCapGeo = assets.agBCapGeo;
    this.antigenDHelixGeo = assets.agDHelixGeo;
    this.antigenDDomeGeo = assets.agDDomeGeo;
    this.isUsingBlenderCore = true;

    this.syncVertexColorFlag(this.stalkMat, assets.agAStalkGeo);
    this.syncVertexColorFlag(this.antigenAMat, assets.agACapGeo);
    this.syncVertexColorFlag(this.antigenBMat, assets.agBCapGeo);
    this.syncVertexColorFlag(this.antigenDMat, assets.agDDomeGeo);
    this.syncVertexColorFlag(this.spectrinMat, this.rbcSpectrinRingGeo);
  }

  public resetToProceduralGeometries() {
    this.rbcHullGeo = this.procRbcHullGeo;
    this.agAStalkGeo = this.procStalkGeo;
    this.agBStalkGeo = this.procStalkGeo;
    this.antigenACapGeo = this.procAntigenACapGeo;
    this.antigenBCapGeo = this.procAntigenBCapGeo;
    this.antigenDHelixGeo = this.procAntigenDHelixGeo;
    this.antigenDDomeGeo = this.procAntigenDDomeGeo;
    this.isUsingBlenderCore = false;

    this.syncVertexColorFlag(this.stalkMat, this.procStalkGeo);
    this.syncVertexColorFlag(this.antigenAMat, this.procAntigenACapGeo);
    this.syncVertexColorFlag(this.antigenBMat, this.procAntigenBCapGeo);
    this.syncVertexColorFlag(this.antigenDMat, this.procAntigenDDomeGeo);
    this.syncVertexColorFlag(this.spectrinMat, this.rbcSpectrinRingGeo);
  }

  public applyBlenderImmunoAssets(assets: HematoBlenderImmunoAssets) {
    this.blenderImmuno = assets;
    this.isUsingBlenderImmuno = true;
    const hasAbCol = Boolean(assets.iggFcGeo.attributes.color);
    [this.antiAMatFc, this.antiAMatFab, this.antiBMatFc, this.antiBMatFab, this.antiDMatFc, this.antiDMatFab].forEach((m) => {
      if (m.vertexColors !== hasAbCol) {
        m.vertexColors = hasAbCol;
        m.needsUpdate = true;
      }
    });
    this.syncVertexColorFlag(this.macPoreMat, assets.macPoreGeo);
  }

  public resetImmunoToProcedural() {
    this.blenderImmuno = null;
    this.isUsingBlenderImmuno = false;
    [this.antiAMatFc, this.antiAMatFab, this.antiBMatFc, this.antiBMatFab, this.antiDMatFc, this.antiDMatFab].forEach((m) => {
      if (m.vertexColors) {
        m.vertexColors = false;
        m.needsUpdate = true;
      }
    });
  }

  public dispose() {
    this.procRbcHullGeo.dispose();
    this.rbcSpectrinRingGeo.dispose();
    this.rbcDimpleCapGeo.dispose();
    this.procStalkGeo.dispose();
    this.procAntigenACapGeo.dispose();
    this.procAntigenBCapGeo.dispose();
    this.procAntigenDHelixGeo.dispose();
    this.procAntigenDDomeGeo.dispose();
    this.fcStemGeo.dispose();
    this.fabArmGeo.dispose();
    this.hingeSphereGeo.dispose();
    this.paratopeClampGeo.dispose();
    this.jChainRingGeo.dispose();
  }
}

/**
 * Assembles a multi-part Composite Red Blood Cell (THREE.Group of 4–12 distinct parts):
 * 1. Primary Silhouette: Mathematical biconcave discoid hull (LatheGeometry + custom PBR shader)
 * 2. Secondary Read: Inner Spectrin-Actin cytoskeleton ring + central pallor dimple core
 * 3. Accent Surface Epitopes:
 *    - Antigen A (GalNAc pyramidal spikes on oligosaccharide stalks)
 *    - Antigen B (D-Galactose hexagonal rings on oligosaccharide stalks)
 *    - Antigen D (RhD 12-pass transmembrane complexes embedded in the lipid bilayer)
 */
export function buildCompositeErythrocyteGroup(
  lib: HemoAssetLibrary,
  hullMaterial: THREE.Material,
  antigens: ('A' | 'B' | 'D')[],
  detailScale = 1.0
): THREE.Group {
  const group = new THREE.Group();

  // 1. Primary Biconcave Hull
  const hullMesh = new THREE.Mesh(lib.rbcHullGeo, hullMaterial);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  hullMesh.name = 'rbc-hull';
  group.add(hullMesh);

  // 2. Secondary Structural Spectrin-Actin Cytoskeleton Ring
  const spectrinRing = new THREE.Mesh(lib.rbcSpectrinRingGeo, lib.spectrinMat);
  spectrinRing.scale.set(0.96, 0.85, 0.96);
  group.add(spectrinRing);

  // 3. Surface Antigen Epitopes
  const hasA = antigens.includes('A');
  const hasB = antigens.includes('B');
  const hasD = antigens.includes('D');

  const count = Math.round(12 * detailScale);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const rimRadius = 0.92;
    const x = Math.cos(angle) * rimRadius;
    const z = Math.sin(angle) * rimRadius;
    const yOffset = (i % 2 === 0 ? 1 : -1) * 0.12;

    // Decide whether this site hosts Antigen A or Antigen B (or alternates in AB)
    let placeA = false;
    let placeB = false;
    if (hasA && hasB) {
      if (i % 2 === 0) placeA = true;
      else placeB = true;
    } else if (hasA) {
      placeA = true;
    } else if (hasB) {
      placeB = true;
    }

    if (placeA || placeB) {
      const epitopeNode = new THREE.Group();
      epitopeNode.position.set(x, yOffset, z);

      // Orient outward from rim
      const normalDir = new THREE.Vector3(Math.cos(angle), yOffset * 1.8, Math.sin(angle)).normalize();
      epitopeNode.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normalDir);

      // Oligosaccharide H-antigen stalk
      const stalk = new THREE.Mesh(
        placeA ? lib.agAStalkGeo : lib.agBStalkGeo,
        lib.stalkMat
      );
      epitopeNode.add(stalk);

      // Terminal Sugar Head (GalNAc for A, D-Gal for B)
      const cap = new THREE.Mesh(
        placeA ? lib.antigenACapGeo : lib.antigenBCapGeo,
        placeA ? lib.antigenAMat : lib.antigenBMat
      );
      epitopeNode.add(cap);

      group.add(epitopeNode);
    }
  }

  // 4. Transmembrane Rh(D) Multiprotein Complexes on upper & lower biconcave shoulders
  if (hasD) {
    const rhCount = Math.round(8 * detailScale);
    for (let j = 0; j < rhCount; j++) {
      const phi = (j / rhCount) * Math.PI * 2 + 0.35;
      const rShoulder = 0.64;
      const side = j % 2 === 0 ? 1 : -1;

      const rhGroup = new THREE.Group();
      rhGroup.position.set(Math.cos(phi) * rShoulder, side * 0.315, Math.sin(phi) * rShoulder);
      if (side < 0) {
        rhGroup.rotation.z = Math.PI;
      }

      const helixBundle = new THREE.Mesh(lib.antigenDHelixGeo, lib.spectrinMat);
      const loopDome = new THREE.Mesh(lib.antigenDDomeGeo, lib.antigenDMat);
      rhGroup.add(helixBundle, loopDome);

      group.add(rhGroup);
    }
  }

  // 5. Schematic C5b-9 Membrane Attack Complex pores (hidden until hemolysis activates!)
  if (lib.isUsingBlenderImmuno && lib.blenderImmuno) {
    const poreA = new THREE.Mesh(lib.blenderImmuno.macPoreGeo, lib.macPoreMat);
    poreA.name = 'mac-pore';
    poreA.position.set(0.32, 0.25, 0.14);
    poreA.rotation.set(0.18, 0.0, -0.22);
    poreA.scale.setScalar(0.82);
    poreA.visible = false;

    const poreB = new THREE.Mesh(lib.blenderImmuno.macPoreGeo, lib.macPoreMat);
    poreB.name = 'mac-pore';
    poreB.position.set(-0.28, -0.26, -0.18);
    poreB.rotation.set(Math.PI - 0.16, 0.35, 0.20);
    poreB.scale.setScalar(0.76);
    poreB.visible = false;

    group.add(poreA, poreB);
  }

  return group;
}

/**
 * Builds a single 7-part Y-shaped Immunoglobulin monomer (Fc stem + disulfide hinge + 2 Fab arms + 2 paratope clamps)
 */
function buildSingleYMonomer(
  lib: HemoAssetLibrary,
  fcMat: THREE.Material,
  fabMat: THREE.Material
): THREE.Group {
  const yGroup = new THREE.Group();

  // 1. Fc Heavy Chain Stem
  const fcStem = new THREE.Mesh(lib.fcStemGeo, fcMat);
  fcStem.position.set(0, -0.14, 0);
  yGroup.add(fcStem);

  // 2. Disulfide Hinge Region
  const hinge = new THREE.Mesh(lib.hingeSphereGeo, fabMat);
  hinge.position.set(0, 0, 0);
  yGroup.add(hinge);

  // 3 & 4. Left Fab Arm + Paratope Variable Clamp
  const leftArmGroup = new THREE.Group();
  leftArmGroup.rotation.z = Math.PI / 4.2;
  const leftFab = new THREE.Mesh(lib.fabArmGeo, fabMat);
  leftFab.position.set(0, 0.13, 0);
  const leftClamp = new THREE.Mesh(lib.paratopeClampGeo, fcMat);
  leftClamp.position.set(0, 0.27, 0);
  leftClamp.rotation.z = -Math.PI * 0.12;
  leftArmGroup.add(leftFab, leftClamp);
  yGroup.add(leftArmGroup);

  // 5 & 6. Right Fab Arm + Paratope Variable Clamp
  const rightArmGroup = new THREE.Group();
  rightArmGroup.rotation.z = -Math.PI / 4.2;
  const rightFab = new THREE.Mesh(lib.fabArmGeo, fabMat);
  rightFab.position.set(0, 0.13, 0);
  const rightClamp = new THREE.Mesh(lib.paratopeClampGeo, fcMat);
  rightClamp.position.set(0, 0.27, 0);
  rightClamp.rotation.z = -Math.PI * 0.12;
  rightArmGroup.add(rightFab, rightClamp);
  yGroup.add(rightArmGroup);

  return yGroup;
}

/**
 * Assembles either a Pentameric IgM Antibody (Anti-A / Anti-B) or Monomeric IgG Antibody (Anti-D)
 */
export function buildAntibodyGroup(
  lib: HemoAssetLibrary,
  antibodyType: 'Anti-A' | 'Anti-B' | 'Anti-D',
  isPentamer = false
): THREE.Group {
  const fcMat =
    antibodyType === 'Anti-A'
      ? lib.antiAMatFc
      : antibodyType === 'Anti-B'
        ? lib.antiBMatFc
        : lib.antiDMatFc;
  const fabMat =
    antibodyType === 'Anti-A'
      ? lib.antiAMatFab
      : antibodyType === 'Anti-B'
        ? lib.antiBMatFab
        : lib.antiDMatFab;

  if (!isPentamer) {
    if (lib.isUsingBlenderImmuno && lib.blenderImmuno) {
      const grp = new THREE.Group();
      grp.add(
        new THREE.Mesh(lib.blenderImmuno.iggFcGeo, fcMat),
        new THREE.Mesh(lib.blenderImmuno.iggFabGeo, fabMat)
      );
      return grp;
    }
    const monomer = buildSingleYMonomer(lib, fcMat, fabMat);
    monomer.scale.setScalar(1.15);
    return monomer;
  }

  // Pentameric IgM (5 Y-units arranged radially around a central J-chain ring)
  if (lib.isUsingBlenderImmuno && lib.blenderImmuno) {
    const pentamer = new THREE.Group();
    pentamer.add(
      new THREE.Mesh(lib.blenderImmuno.igmFcGeo, fcMat),
      new THREE.Mesh(lib.blenderImmuno.igmFabGeo, fabMat)
    );
    return pentamer;
  }
  const pentamer = new THREE.Group();
  const jChain = new THREE.Mesh(lib.jChainRingGeo, fcMat);
  pentamer.add(jChain);

  for (let k = 0; k < 5; k++) {
    const angle = (k / 5) * Math.PI * 2;
    const subY = buildSingleYMonomer(lib, fcMat, fabMat);
    subY.scale.setScalar(0.72);
    subY.position.set(Math.cos(angle) * 0.24, Math.sin(angle) * 0.24, 0);
    subY.rotation.z = angle - Math.PI / 2;
    pentamer.add(subY);
  }

  return pentamer;
}
