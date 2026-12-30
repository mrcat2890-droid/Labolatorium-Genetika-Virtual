import * as THREE from 'three';
import type { GBandSegment, VisualModeId } from '../types/chromosome';

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Generates a tileable organic bump & roughness texture pair representing
 * irregular clustered 10–11 nm nucleosome loops (Maeshima et al. 2016).
 */
export function createChromatinMicroTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  bCtx.fillStyle = '#5c5c5c';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  // Soft overlapping loop lobes for seamless SEM chromatin feel
  for (let i = 0; i < 620; i++) {
    const cx = hash2d(i, 1.3) * size;
    const cy = hash2d(i, 4.7) * size;
    const rad = 4 + hash2d(i, 9.1) * 10;
    const tone = Math.floor(115 + hash2d(i, 13.7) * 130);
    const rTone = Math.floor(125 + (1 - hash2d(i, 13.7)) * 100);

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (cx + ox + rad < 0 || cx + ox - rad > size || cy + oy + rad < 0 || cy + oy - rad > size) {
          continue;
        }
        const gB = bCtx.createRadialGradient(cx + ox, cy + oy, 0.5, cx + ox, cy + oy, rad);
        gB.addColorStop(0, `rgba(${tone},${tone},${tone},0.55)`);
        gB.addColorStop(1, 'rgba(70,70,70,0)');
        bCtx.fillStyle = gB;
        bCtx.beginPath();
        bCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        bCtx.fill();

        const gR = rCtx.createRadialGradient(cx + ox, cy + oy, 0.5, cx + ox, cy + oy, rad);
        gR.addColorStop(0, `rgba(${rTone},${rTone},${rTone},0.42)`);
        gR.addColorStop(1, 'rgba(175,175,175,0)');
        rCtx.fillStyle = gR;
        rCtx.beginPath();
        rCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 3);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 3);

  return { bumpMap, roughnessMap };
}

function getArmBaseColors(
  arm: 'p' | 'q',
  visualMode: VisualModeId,
  studyLight: boolean,
  colorblind: boolean,
): {
  base: string;
  gpos100: string;
  gpos75: string;
  gpos50: string;
  gvar: string;
  grainAlpha: number;
} {
  if (colorblind) {
    // High-contrast Okabe-Ito sky-blue (p) vs deep blue (q) with reddish-purple (G+) bands
    return arm === 'p'
      ? {
          base: '#56B4E9',
          gpos100: '#6E2B54',
          gpos75: '#994877',
          gpos50: '#CC79A7',
          gvar: '#4A1F3A',
          grainAlpha: 0.16,
        }
      : {
          base: '#2282B8',
          gpos100: '#08263E',
          gpos75: '#4A2140',
          gpos50: '#CC79A7',
          gvar: '#0E3858',
          grainAlpha: 0.16,
        };
  }
  if (visualMode === 'fluorescent') {
    return arm === 'p'
      ? {
          base: '#38bdf8',
          gpos100: '#0b1838',
          gpos75: '#172d5e',
          gpos50: '#0284c7',
          gvar: '#1e1b4b',
          grainAlpha: 0.14,
        }
      : {
          base: '#60a5fa',
          gpos100: '#0c1633',
          gpos75: '#1e3a8a',
          gpos50: '#2563eb',
          gvar: '#312e81',
          grainAlpha: 0.14,
        };
  }
  if (visualMode === 'hierarchical') {
    return arm === 'p'
      ? {
          base: studyLight ? '#7c3aed' : '#8b5cf6',
          gpos100: '#4c1d95',
          gpos75: '#5b21b6',
          gpos50: '#6d28d9',
          gvar: '#312e81',
          grainAlpha: 0.12,
        }
      : {
          base: studyLight ? '#0891b2' : '#06b6d4',
          gpos100: '#164e63',
          gpos75: '#155e75',
          gpos50: '#0e7490',
          gvar: '#1e3a5f',
          grainAlpha: 0.12,
        };
  }
  // SEM mode
  if (studyLight) {
    return arm === 'p'
      ? {
          base: '#8fa6e8',
          gpos100: '#35457a',
          gpos75: '#4d609e',
          gpos50: '#6b7ec2',
          gvar: '#3e396b',
          grainAlpha: 0.18,
        }
      : {
          base: '#7ea2de',
          gpos100: '#2c3d70',
          gpos75: '#425996',
          gpos50: '#5c78bc',
          gvar: '#3a3469',
          grainAlpha: 0.18,
        };
  }
  return arm === 'p'
    ? {
        base: '#9bb4e8',
        gpos100: '#273558',
        gpos75: '#405380',
        gpos50: '#6378a8',
        gvar: '#382f5c',
        grainAlpha: 0.22,
      }
    : {
        base: '#86a4dc',
        gpos100: '#222f4f',
        gpos75: '#384c78',
        gpos50: '#566fa1',
        gvar: '#312b54',
        grainAlpha: 0.22,
      };
}

/**
 * Renders surface-mapped Giemsa G-bands directly onto the chromatid arm texture
 * (eliminating oversized floating cylinder sleeves from the legacy v1.0 model).
 */
export function createArmColorTexture(
  arm: 'p' | 'q',
  bands: GBandSegment[],
  visualMode: VisualModeId,
  studyLight: boolean,
  colorblind = false,
): THREE.CanvasTexture {
  const width = 256;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const palette = getArmBaseColors(arm, visualMode, studyLight, colorblind);
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal chromatin banding striations
  for (let y = 0; y < height; y += 6) {
    const shade = hash2d(y * 0.23, arm === 'p' ? 2.1 : 7.3);
    ctx.fillStyle =
      shade > 0.5
        ? `rgba(255,255,255,${(shade - 0.5) * 0.11})`
        : `rgba(10,14,32,${(0.5 - shade) * 0.12})`;
    ctx.fillRect(0, y, width, 4);
  }

  // Paint feathered G-bands (v=0 is centromere bottom of texture, v=1 is telomere top)
  for (const band of bands) {
    if (band.stain === 'gneg') continue;
    const yTop = Math.round((1 - band.tEnd) * height);
    const yBot = Math.round((1 - band.tStart) * height);
    const bandH = Math.max(8, yBot - yTop);
    const feather = Math.max(3, Math.round(bandH * 0.16));

    const color =
      band.stain === 'gpos100'
        ? palette.gpos100
        : band.stain === 'gpos75'
          ? palette.gpos75
          : band.stain === 'gpos50'
            ? palette.gpos50
            : palette.gvar;

    const grad = ctx.createLinearGradient(0, yTop - feather, 0, yBot + feather);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(feather / (bandH + 2 * feather), color);
    grad.addColorStop(1 - feather / (bandH + 2 * feather), color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, yTop - feather, width, bandH + 2 * feather);
  }

  // Fine nucleosome cluster stippling so G-bands read as biological chromatin rather than paint
  for (let i = 0; i < 420; i++) {
    const x = hash2d(i, 3.7) * width;
    const y = hash2d(i, 8.9) * height;
    const r = 1.6 + hash2d(i, 11.4) * 3.8;
    const bright = hash2d(i, 5.1) > 0.45;
    ctx.fillStyle = bright
      ? `rgba(255,255,255,${palette.grainAlpha * 0.35})`
      : `rgba(8,10,28,${palette.grainAlpha * 0.45})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
