import * as THREE from 'three';
import {
  VESSEL_HALF_LENGTH,
  VESSEL_LENGTH,
  vesselRadiusAt,
} from '../simulation/hemodynamics';
import { ProceduralTextureSet } from './textures';

interface BranchSpec {
  points: Array<[number, number, number]>;
  radius: number;
  kind: 'artery' | 'vein' | 'capillary' | 'fascia';
  tubularSegs?: number;
  radialSegs?: number;
}

interface FloatingMote {
  x: number;
  y: number;
  z: number;
  baseY: number;
  scale: number;
  speed: number;
  phase: number;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _color = new THREE.Color();

/**
 * Builds a smooth-shaded, organically deformed multi-lobed parenchymal / adipose tissue lobule
 * using indexed SphereGeometry perturbed by continuous 3D coordinates (zero faceted triangles).
 */
function createOrganicLobuleGeometry(lowPower = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(
    1.0,
    lowPower ? 10 : 12,
    lowPower ? 7 : 8,
  );
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    // Continuous 3D sinusoidal lobe perturbation keeps UV seam 100% seamless and smooth-shaded
    const lump =
      1.0 +
      0.16 * Math.sin(x * 2.5 + y * 2.1) * Math.cos(z * 2.3) +
      0.08 * Math.cos(x * 4.4 - z * 4.0 + y * 2.8) +
      0.04 * Math.sin((x + y + z) * 5.6);
    posAttr.setXYZ(i, x * lump * 1.14, y * lump * 0.86, z * lump * 0.94);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted, undulating organic parenchymal cavity shell surrounding the microvascular bed.
 */
function createOrganicCavityGeometry(lowPower = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(
    26.5,
    lowPower ? 20 : 24,
    lowPower ? 14 : 16,
    Math.PI * 0.72,
    Math.PI * 1.56,
    0.16,
    Math.PI - 0.32,
  );
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    // Sculpted mucosal/parenchymal organ ridges and crevices
    const ridge =
      1.9 * Math.sin(nx * 5.2 + ny * 3.4) * Math.cos(nz * 4.6) +
      1.1 * Math.cos(ny * 8.4 - nx * 6.1) +
      0.55 * Math.sin((nx + ny - nz) * 12.0);
    posAttr.setXYZ(i, x + nx * ridge, y + ny * ridge, z + nz * ridge);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a realistic closed biological vessel material (arteriole, venule, or vasa vasorum capillary)
 * with fibrous muscular relief, subtle systolic pulse dilation, and wet endoscopic Fresnel sheen.
 */
function createClosedVesselMaterial(
  colorHex: string,
  emissiveFlowHex: string,
  roughness: number,
  textures: ProceduralTextureSet,
  uniforms: { uTime: { value: number }; uPulse: { value: number } },
  isSoftwareGl: boolean,
  isLowPowerGpu = false,
): THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial {
  const material = isLowPowerGpu
    ? new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        map: textures.muscleColor,
        bumpMap: textures.muscleBump,
        bumpScale: 0.2,
        roughness,
        metalness: 0.02,
        envMapIntensity: 0.18,
      })
    : new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(colorHex),
        map: textures.muscleColor,
        bumpMap: textures.muscleBump,
        bumpScale: 0.22,
        roughness,
        metalness: 0.02,
        envMapIntensity: 0.16,
        clearcoat: isSoftwareGl ? 0.18 : 0.45,
        clearcoatRoughness: 0.38,
      });

  const flowColor = new THREE.Color(emissiveFlowHex);

  material.customProgramCacheKey = () =>
    `closed-vessel-${colorHex}-${emissiveFlowHex}-${isLowPowerGpu ? 'lp' : isSoftwareGl ? 'sw' : 'hw'}-v2`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uFlowColor = { value: flowColor };

    shader.vertexShader =
      `
      uniform float uPulse;
      varying vec2 vVesselUv;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vVesselUv = uv;
      transformed += normal * (uPulse * 0.026);
      `,
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uFlowColor;
      varying vec2 vVesselUv;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 vDir = normalize(vViewPosition);
      float rim = pow(1.0 - clamp(dot(normalize(vNormal), vDir), 0.0, 1.0), 3.0);
      // Subtle traveling deep-hemoglobin subsurface shimmer inside closed vessels
      float travelWave = 0.55 + 0.45 * sin(vVesselUv.x * 14.0 - uTime * 3.1);
      totalEmissiveRadiance += uFlowColor * (0.07 + 0.11 * travelWave + 0.09 * uPulse);
      totalEmissiveRadiance += uFlowColor * rim * 0.34;
      `,
    );
  };

  return material;
}

export class MicrovascularEnvironment {
  public readonly group = new THREE.Group();

  private readonly sharedUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
  };
  private readonly motesMesh: THREE.InstancedMesh;
  private readonly motes: FloatingMote[] = [];
  private cavityMesh!: THREE.Mesh;
  private cavityMat!: THREE.MeshStandardMaterial;
  private lobuleInst!: THREE.InstancedMesh;
  private lobuleMat!: THREE.MeshStandardMaterial;
  private readonly labCavityColor = new THREE.Color('#4e1320');
  private readonly studyCavityColor = new THREE.Color('#dcecf6');
  private readonly labLobuleColor = new THREE.Color(0xffffff);
  private readonly studyLobuleColor = new THREE.Color('#f4dce4');
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(
    textures: ProceduralTextureSet,
    isSoftwareGl: boolean,
    isLowPowerGpu = false,
  ) {
    // 1. Shared realistic wet organic materials (minimal draw overhead across rich tissue environment)
    const arteryMat = createClosedVesselMaterial(
      '#8f1c2e',
      '#5e0917',
      0.46,
      textures,
      this.sharedUniforms,
      isSoftwareGl,
      isLowPowerGpu,
    );
    const veinMat = createClosedVesselMaterial(
      '#4d1631',
      '#30091e',
      0.52,
      textures,
      this.sharedUniforms,
      isSoftwareGl,
      isLowPowerGpu,
    );
    const capillaryMat = createClosedVesselMaterial(
      '#731526',
      '#4a0814',
      0.44,
      textures,
      this.sharedUniforms,
      isSoftwareGl,
      isLowPowerGpu,
    );
    const fasciaMat = new THREE.MeshStandardMaterial({
      color: '#734147',
      emissive: '#1a060b',
      emissiveIntensity: 0.25,
      roughness: 0.72,
      metalness: 0.02,
      transparent: true,
      opacity: 0.46,
    });
    this.materials.push(arteryMat, veinMat, capillaryMat, fasciaMat);

    // Helper to compute anchor on exterior outer adventitia wall of the main hero arteriole
    const heroWallAnchor = (
      x: number,
      angleRad: number,
      extraR = 0.34,
    ): [number, number, number] => {
      const u = (x + VESSEL_HALF_LENGTH) / VESSEL_LENGTH;
      const curveY = Math.sin(u * Math.PI * 2) * 0.14;
      const r = vesselRadiusAt(x) + extraR;
      return [x, Math.sin(angleRad) * r + curveY, Math.cos(angleRad) * r];
    };

    // Helper to build a smooth exterior arc along the outer adventitia wall (never dips into the lumen!)
    const exteriorCircumferentialArc = (
      xStart: number,
      xEnd: number,
      thetaStart: number,
      thetaEnd: number,
      steps = 8,
    ): Array<[number, number, number]> => {
      const pts: Array<[number, number, number]> = [];
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const x = xStart + (xEnd - xStart) * frac + Math.sin(frac * Math.PI * 2) * 0.18;
        const th = thetaStart + (thetaEnd - thetaStart) * frac;
        pts.push(heroWallAnchor(x, th, 0.48));
      }
      return pts;
    };

    // 2. Dense Multi-Scale Living Body Microvascular Network (Vasa Vasorum + Arterioles + Venules + Capillaries + ECM)
    const branches: BranchSpec[] = [
      // --- A. Vasa Vasorum Fine Capillary Plexus hugging the Hero Arteriole Exterior ---
      {
        kind: 'capillary',
        radius: 0.065,
        tubularSegs: 32,
        radialSegs: 6,
        points: [
          heroWallAnchor(-11.2, Math.PI * 0.58, 0.47),
          heroWallAnchor(-7.5, Math.PI * 0.68, 0.48),
          heroWallAnchor(-3.2, Math.PI * 0.64, 0.48),
          heroWallAnchor(1.4, Math.PI * 0.74, 0.48),
          heroWallAnchor(6.4, Math.PI * 0.65, 0.48),
          heroWallAnchor(11.0, Math.PI * 0.58, 0.47),
        ],
      },
      {
        kind: 'capillary',
        radius: 0.06,
        tubularSegs: 32,
        radialSegs: 6,
        points: [
          heroWallAnchor(-10.8, Math.PI * 1.48, 0.47),
          heroWallAnchor(-6.2, Math.PI * 1.36, 0.48),
          heroWallAnchor(-1.6, Math.PI * 1.44, 0.48),
          heroWallAnchor(3.2, Math.PI * 1.34, 0.48),
          heroWallAnchor(7.8, Math.PI * 1.46, 0.48),
          heroWallAnchor(11.4, Math.PI * 1.38, 0.47),
        ],
      },
      {
        kind: 'capillary',
        radius: 0.048,
        tubularSegs: 20,
        radialSegs: 6,
        points: exteriorCircumferentialArc(-7.2, -5.2, Math.PI * 0.68, Math.PI * 1.32, 8),
      },
      {
        kind: 'capillary',
        radius: 0.048,
        tubularSegs: 20,
        radialSegs: 6,
        points: exteriorCircumferentialArc(1.6, 3.4, Math.PI * 0.74, Math.PI * 1.34, 8),
      },
      {
        kind: 'capillary',
        radius: 0.046,
        tubularSegs: 20,
        radialSegs: 6,
        points: exteriorCircumferentialArc(6.6, 8.0, Math.PI * 0.65, Math.PI * 1.42, 8),
      },

      // --- B. Direct Side-Branch Bifurcations & Secondary Twigs emerging from Hero Vessel ---
      {
        kind: 'artery',
        radius: 0.74,
        points: [
          heroWallAnchor(-7.0, Math.PI * 0.76),
          [-8.6, 4.5, -3.5],
          [-11.2, 7.6, -6.5],
          [-15.2, 10.6, -10.5],
        ],
      },
      {
        kind: 'artery',
        radius: 0.42,
        points: [
          [-8.8, 4.9, -3.9],
          [-6.2, 7.2, -6.6],
          [-2.8, 9.5, -9.8],
        ],
      },
      {
        kind: 'capillary',
        radius: 0.22,
        points: [
          [-11.0, 7.3, -6.3],
          [-14.2, 6.4, -7.8],
          [-18.0, 5.2, -9.5],
        ],
      },
      {
        kind: 'artery',
        radius: 0.66,
        points: [
          heroWallAnchor(-0.8, Math.PI * 0.72),
          [-1.2, 4.8, -3.6],
          [-0.4, 8.0, -7.2],
          [1.8, 11.0, -11.4],
        ],
      },
      {
        kind: 'artery',
        radius: 0.70,
        points: [
          heroWallAnchor(5.2, Math.PI * 0.68),
          [7.0, 4.6, -3.2],
          [10.2, 7.5, -6.2],
          [14.8, 10.4, -10.2],
        ],
      },
      {
        kind: 'artery',
        radius: 0.38,
        points: [
          [7.6, 5.1, -3.8],
          [5.0, 7.6, -6.5],
          [1.8, 10.0, -9.8],
        ],
      },
      {
        kind: 'capillary',
        radius: 0.24,
        points: [
          [10.0, 7.2, -6.0],
          [13.4, 5.4, -7.2],
          [17.8, 4.2, -9.0],
        ],
      },
      {
        kind: 'artery',
        radius: 0.66,
        points: [
          heroWallAnchor(-2.6, Math.PI * 1.38),
          [-4.4, -4.5, -3.2],
          [-7.8, -7.2, -6.2],
          [-13.0, -10.2, -10.0],
        ],
      },
      {
        kind: 'capillary',
        radius: 0.28,
        points: [
          [-4.8, -4.8, -3.6],
          [-2.2, -7.0, -6.4],
          [1.4, -9.2, -9.6],
        ],
      },
      {
        kind: 'artery',
        radius: 0.60,
        points: [
          heroWallAnchor(6.6, Math.PI * 1.28),
          [8.4, -4.3, -3.3],
          [11.8, -6.8, -6.5],
          [16.4, -9.8, -10.8],
        ],
      },
      {
        kind: 'artery',
        radius: 0.54,
        points: [
          heroWallAnchor(-9.2, Math.PI * 1.32),
          [-11.8, -4.6, -3.6],
          [-15.4, -6.6, -6.8],
          [-20.2, -8.8, -10.4],
        ],
      },

      // --- C. Upper & Lower Periphery Framing Arteries/Venules (Fill top/bottom edges without blocking lumen) ---
      {
        kind: 'artery',
        radius: 0.86,
        tubularSegs: 32,
        points: [
          [-23, 8.8, -2.4],
          [-13.5, 6.8, -3.4],
          [-3.2, 7.6, -4.2],
          [6.8, 6.4, -3.6],
          [16.5, 7.8, -4.4],
          [24, 9.4, -5.8],
        ],
      },
      {
        kind: 'vein',
        radius: 0.78,
        tubularSegs: 32,
        points: [
          [-23, -8.6, -2.6],
          [-12.8, -6.8, -3.5],
          [-2.4, -7.8, -4.4],
          [7.4, -6.6, -3.8],
          [17.0, -8.0, -4.8],
          [24.5, -9.6, -6.2],
        ],
      },

      // --- D. Mid-Ground Dense Closed Arterial & Venous Trunks weaving behind the hero vessel ---
      {
        kind: 'artery',
        radius: 1.08,
        tubularSegs: 34,
        points: [
          [-25, 5.2, -6.8],
          [-14, 3.8, -5.8],
          [-3.2, 4.6, -7.0],
          [7.2, 3.2, -6.0],
          [17.5, 4.8, -7.4],
          [27, 6.8, -9.6],
        ],
      },
      {
        kind: 'artery',
        radius: 0.56,
        points: [
          [-12.5, 3.9, -5.9],
          [-9.6, 0.8, -7.4],
          [-6.4, -3.6, -8.0],
          [-4.0, -8.8, -10.0],
        ],
      },
      {
        kind: 'artery',
        radius: 0.54,
        points: [
          [6.8, 3.3, -6.1],
          [9.6, -0.2, -7.5],
          [12.6, -4.6, -8.4],
          [15.8, -9.6, -10.8],
        ],
      },
      {
        kind: 'artery',
        radius: 0.96,
        tubularSegs: 34,
        points: [
          [-25, -5.6, -6.4],
          [-13.0, -4.2, -5.5],
          [-1.5, -5.0, -6.6],
          [9.0, -3.8, -5.8],
          [19.5, -5.6, -7.4],
          [28, -7.8, -9.8],
        ],
      },
      {
        kind: 'vein',
        radius: 0.52,
        points: [
          [-15.2, -4.4, -5.7],
          [-11.2, -1.8, -7.8],
          [-5.0, 2.0, -8.8],
          [1.8, 5.2, -8.2],
          [9.5, 7.6, -9.8],
        ],
      },
      {
        kind: 'artery',
        radius: 0.46,
        points: [
          [11.4, 4.2, -6.5],
          [8.4, 1.8, -8.2],
          [3.0, -1.6, -9.0],
          [-3.0, -5.2, -8.0],
          [-10.2, -8.0, -9.6],
        ],
      },
      {
        kind: 'capillary',
        radius: 0.28,
        points: [
          [-17.2, 2.8, -6.8],
          [-12.4, 0.4, -8.4],
          [-7.2, 2.6, -8.8],
          [-1.6, 0.6, -9.4],
          [4.2, 2.8, -8.6],
          [10.8, 0.4, -8.4],
          [17.4, 2.2, -7.8],
        ],
      },
      {
        kind: 'capillary',
        radius: 0.25,
        points: [
          [-16.8, -2.4, -7.2],
          [-10.4, -0.6, -8.8],
          [-4.2, -2.8, -9.2],
          [2.4, -0.8, -9.6],
          [8.8, -2.6, -8.8],
          [15.6, -1.2, -8.2],
        ],
      },

      // --- E. Deep-Field Venous Sinuses & Anastomosing Capillary Beds ---
      {
        kind: 'vein',
        radius: 1.32,
        tubularSegs: 30,
        points: [
          [-28, -1.8, -14.8],
          [-16, 1.4, -13.2],
          [-4, -1.4, -14.0],
          [8, 2.2, -13.0],
          [20, -0.6, -14.6],
          [30, 1.6, -16.8],
        ],
      },
      {
        kind: 'vein',
        radius: 0.68,
        points: [
          [-15.5, 1.2, -13.2],
          [-12.4, 6.0, -14.2],
          [-9.0, 11.2, -15.8],
        ],
      },
      {
        kind: 'vein',
        radius: 0.62,
        points: [
          [-3.8, -1.2, -14.0],
          [-0.6, 4.2, -14.8],
          [2.4, 9.6, -16.4],
        ],
      },
      {
        kind: 'vein',
        radius: 0.68,
        points: [
          [7.8, 2.0, -13.0],
          [5.2, -3.6, -13.8],
          [2.8, -9.6, -15.2],
        ],
      },
      {
        kind: 'vein',
        radius: 0.54,
        points: [
          [17.5, -0.4, -14.2],
          [20.4, 4.6, -14.8],
          [24.0, 9.2, -16.6],
        ],
      },
      {
        kind: 'artery',
        radius: 0.44,
        points: [
          [-19.0, 8.8, -11.4],
          [-10.2, 7.6, -10.8],
          [-1.2, 9.0, -12.0],
          [8.6, 7.4, -11.2],
          [19.0, 9.2, -12.6],
        ],
      },
      {
        kind: 'vein',
        radius: 0.42,
        points: [
          [-19.5, -9.0, -11.2],
          [-9.5, -7.8, -10.2],
          [1.2, -9.0, -11.0],
          [11.4, -7.6, -10.4],
          [20.5, -9.4, -12.0],
        ],
      },

      // --- F. Rich Extracellular Matrix (ECM) Collagen & Connective Fascia Webbing ---
      {
        kind: 'fascia',
        radius: 0.085,
        radialSegs: 6,
        points: [
          [-10.4, 4.4, -7.2],
          [-7.6, 2.6, -5.2],
          heroWallAnchor(-5.4, Math.PI * 0.72),
        ],
      },
      {
        kind: 'fascia',
        radius: 0.075,
        radialSegs: 6,
        points: [
          [-3.2, 4.8, -7.0],
          [-2.0, 3.0, -5.0],
          heroWallAnchor(-1.2, Math.PI * 0.78),
        ],
      },
      {
        kind: 'fascia',
        radius: 0.08,
        radialSegs: 6,
        points: [
          [4.8, 3.8, -7.6],
          [3.6, 2.4, -5.2],
          heroWallAnchor(2.8, Math.PI * 0.85),
        ],
      },
      {
        kind: 'fascia',
        radius: 0.075,
        radialSegs: 6,
        points: [
          [10.2, 4.2, -6.8],
          [8.6, 2.4, -4.8],
          heroWallAnchor(7.4, Math.PI * 0.72),
        ],
      },
      {
        kind: 'fascia',
        radius: 0.085,
        radialSegs: 6,
        points: [
          [-8.6, -4.8, -6.8],
          [-5.8, -3.2, -5.0],
          heroWallAnchor(-4.2, Math.PI * 1.25),
        ],
      },
      {
        kind: 'fascia',
        radius: 0.078,
        radialSegs: 6,
        points: [
          [1.6, -5.2, -6.8],
          [1.2, -3.4, -4.8],
          heroWallAnchor(0.8, Math.PI * 1.32),
        ],
      },
      {
        kind: 'fascia',
        radius: 0.075,
        radialSegs: 6,
        points: [
          [9.2, -4.2, -7.2],
          [7.4, -2.6, -5.2],
          heroWallAnchor(5.6, Math.PI * 1.22),
        ],
      },
      {
        kind: 'fascia',
        radius: 0.068,
        radialSegs: 6,
        points: [
          [-14.0, 4.0, -6.4],
          [-14.8, 2.2, -9.8],
          [-15.4, 1.2, -13.0],
        ],
      },
      {
        kind: 'fascia',
        radius: 0.068,
        radialSegs: 6,
        points: [
          [7.6, 3.0, -6.6],
          [7.8, 2.4, -9.8],
          [7.8, 2.0, -12.8],
        ],
      },
      {
        kind: 'fascia',
        radius: 0.065,
        radialSegs: 6,
        points: [
          [-12.2, 6.8, -3.8],
          [-8.8, 5.4, -4.8],
          [-6.2, 4.6, -6.4],
        ],
      },
      {
        kind: 'fascia',
        radius: 0.065,
        radialSegs: 6,
        points: [
          [11.4, -6.6, -4.2],
          [8.6, -5.2, -5.2],
          [6.2, -4.2, -6.2],
        ],
      },
      {
        kind: 'fascia',
        radius: 0.062,
        radialSegs: 6,
        points: [
          [-4.2, -7.2, -4.8],
          [-3.8, -5.6, -6.8],
          [-3.4, -3.6, -9.4],
        ],
      },
    ];

    for (const spec of branches) {
      const curvePts = spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const baseTubular = spec.tubularSegs ?? 22;
      const baseRadial = spec.radialSegs ?? 9;
      const geo = new THREE.TubeGeometry(
        curve,
        isLowPowerGpu ? Math.max(10, Math.round(baseTubular * 0.7)) : baseTubular,
        spec.radius,
        isLowPowerGpu ? Math.max(5, Math.min(7, baseRadial)) : baseRadial,
        false,
      );
      const mat =
        spec.kind === 'artery'
          ? arteryMat
          : spec.kind === 'vein'
            ? veinMat
            : spec.kind === 'capillary'
              ? capillaryMat
              : fasciaMat;
      const mesh = new THREE.Mesh(geo, mat);
      this.group.add(mesh);
      this.geometries.push(geo);
    }

    // 3. Sculpted Close Organic Parenchymal Tissue Cavity Wall (Eliminates dark empty void)
    const cavityGeo = createOrganicCavityGeometry(isLowPowerGpu);
    const cavityMat = new THREE.MeshStandardMaterial({
      color: '#4e1320',
      map: textures.parenchymaColor,
      bumpMap: textures.parenchymaBump,
      bumpScale: 0.36,
      roughnessMap: textures.parenchymaRoughness,
      roughness: 0.78,
      metalness: 0.01,
      envMapIntensity: 0.14,
      side: THREE.BackSide,
      transparent: true,
      opacity: 1,
    });
    const cavityMesh = new THREE.Mesh(cavityGeo, cavityMat);
    cavityMesh.position.set(0, 0, -2.5);
    this.group.add(cavityMesh);
    this.cavityMesh = cavityMesh;
    this.cavityMat = cavityMat;
    this.geometries.push(cavityGeo);
    this.materials.push(cavityMat);

    // 4. Instanced Organic Parenchymal Tissue Lobules & Perivascular Adipose-Stromal Clusters (1 draw call!)
    const lobuleCount = isLowPowerGpu ? 96 : 128;
    const lobuleGeo = createOrganicLobuleGeometry(isLowPowerGpu);
    const lobuleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.parenchymaColor,
      bumpMap: textures.parenchymaBump,
      bumpScale: 0.22,
      roughness: 0.60,
      metalness: 0.01,
      envMapIntensity: 0.16,
      transparent: true,
      opacity: 1,
    });
    const lobuleInst = new THREE.InstancedMesh(lobuleGeo, lobuleMat, lobuleCount);
    this.lobuleInst = lobuleInst;
    this.lobuleMat = lobuleMat;
    lobuleInst.frustumCulled = false;

    let seed = 42429;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const lobulePalette = [
      '#581622', // Deep wet muscle parenchyma
      '#46111c', // Dark burgundy stroma
      '#6b212a', // Perfused crimson lobule
      '#3a0c17', // Recessed organ fold
      '#733529', // Warm perivascular adipose/connective pocket
      '#5e1d29', // Mid-tone mucosal cluster
    ];

    let placed = 0;
    let guard = 0;
    while (placed < lobuleCount && guard < 1200) {
      guard++;
      let x: number;
      let y: number;
      let z: number;

      const zone = placed % 5;
      if (zone === 0) {
        // Upper tissue ridge framing top of viewport behind & above hero vessel
        x = (rand() - 0.5) * 40;
        y = 5.4 + rand() * 7.8;
        z = -3.8 - rand() * 12.5;
      } else if (zone === 1) {
        // Lower tissue bed framing bottom of viewport behind & below hero vessel
        x = (rand() - 0.5) * 40;
        y = -5.4 - rand() * 7.8;
        z = -3.8 - rand() * 12.5;
      } else if (zone === 2) {
        // Deep mid-rear parenchymal wall directly behind the branching arteries
        x = (rand() - 0.5) * 38;
        y = (rand() - 0.5) * 14.5;
        z = -9.2 - rand() * 9.5;
      } else if (zone === 3) {
        // Left & right far peripheral organ flanks
        const side = rand() < 0.5 ? -1 : 1;
        x = side * (12.8 + rand() * 10.5);
        y = (rand() - 0.5) * 16.0;
        z = -2.2 - rand() * 12.0;
      } else {
        // Organic clusters nestled mid-depth around arterial bifurcations
        x = (rand() - 0.5) * 30;
        y = (rand() < 0.5 ? 1 : -1) * (3.8 + rand() * 5.2);
        z = -6.2 - rand() * 7.8;
      }

      // Guarantee zero obstruction of the hero vessel cutaway corridor & camera sightline
      if (z > -4.6 && Math.abs(y) < 4.4 && Math.abs(x) < 13.5) {
        continue;
      }

      const sx = 1.05 + rand() * 2.15;
      const sy = 0.85 + rand() * 1.65;
      const sz = 0.90 + rand() * 1.75;
      _pos.set(x, y, z);
      _euler.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      _quat.setFromEuler(_euler);
      _scale.set(sx, sy, sz);
      _mat.compose(_pos, _quat, _scale);
      lobuleInst.setMatrixAt(placed, _mat);

      const hex = lobulePalette[Math.floor(rand() * lobulePalette.length)];
      _color.set(hex);
      // Slight subtle brightness variation based on depth
      const depthLift = 0.85 + rand() * 0.35;
      _color.multiplyScalar(depthLift);
      lobuleInst.setColorAt(placed, _color);
      placed++;
    }
    lobuleInst.count = placed;
    lobuleInst.instanceMatrix.needsUpdate = true;
    if (lobuleInst.instanceColor) {
      lobuleInst.instanceColor.needsUpdate = true;
    }
    this.group.add(lobuleInst);
    this.geometries.push(lobuleGeo);
    this.materials.push(lobuleMat);

    // 5. Interstitial Tissue Micro-Corpuscles drifting softly in perivascular fluid
    const moteCount = isLowPowerGpu ? 64 : 96;
    const moteGeo = new THREE.IcosahedronGeometry(0.08, 0);
    const moteMat = new THREE.MeshStandardMaterial({
      color: '#c48b94',
      emissive: '#3a0d17',
      emissiveIntensity: 0.25,
      roughness: 0.65,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    this.motesMesh.frustumCulled = false;

    for (let i = 0; i < moteCount; i++) {
      const x = (rand() - 0.5) * 34;
      const y = (rand() - 0.5) * 18;
      const z = -4.2 - rand() * 13.5;
      this.motes.push({
        x,
        y,
        z,
        baseY: y,
        scale: 0.55 + rand() * 1.35,
        speed: 0.32 + rand() * 0.68,
        phase: rand() * Math.PI * 2,
      });
    }

    this.group.add(this.motesMesh);
    this.geometries.push(moteGeo);
    this.materials.push(moteMat);
    this.update(0, 0);
  }

  public setThemeBlend(blend: number): void {
    const b = THREE.MathUtils.clamp(blend, 0, 1);
    const cavityOp = Math.max(0, 1 - b * 1.15);
    this.cavityMat.color.copy(this.labCavityColor).lerp(this.studyCavityColor, b);
    this.cavityMat.opacity = cavityOp;
    this.cavityMesh.visible = cavityOp > 0.02;

    const lobuleOp = THREE.MathUtils.lerp(1, 0.16, b);
    this.lobuleMat.color.copy(this.labLobuleColor).lerp(this.studyLobuleColor, b);
    this.lobuleMat.opacity = lobuleOp;
    this.lobuleMat.depthWrite = b < 0.18;
    this.lobuleInst.visible = lobuleOp > 0.02;
  }

  public update(elapsedTime: number, pulseNorm: number): void {
    this.sharedUniforms.uTime.value = elapsedTime;
    this.sharedUniforms.uPulse.value = pulseNorm;

    const arr = this.motesMesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const o = i * 16;
      const s = m.scale;
      arr[o] = s;
      arr[o + 1] = 0;
      arr[o + 2] = 0;
      arr[o + 3] = 0;
      arr[o + 4] = 0;
      arr[o + 5] = s;
      arr[o + 6] = 0;
      arr[o + 7] = 0;
      arr[o + 8] = 0;
      arr[o + 9] = 0;
      arr[o + 10] = s;
      arr[o + 11] = 0;
      arr[o + 12] = m.x + Math.cos(elapsedTime * m.speed * 0.6 + m.phase) * 0.22;
      arr[o + 13] = m.baseY + Math.sin(elapsedTime * m.speed + m.phase) * 0.35;
      arr[o + 14] = m.z;
      arr[o + 15] = 1;
    }
    this.motesMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
  }
}
