import * as THREE from 'three';

export interface ProceduralTextureSet {
  endotheliumColor: THREE.CanvasTexture;
  endotheliumBump: THREE.CanvasTexture;
  endotheliumRoughness: THREE.CanvasTexture;
  muscleColor: THREE.CanvasTexture;
  muscleBump: THREE.CanvasTexture;
  cutawayColor: THREE.CanvasTexture;
  cutawayBump: THREE.CanvasTexture;
  parenchymaColor: THREE.CanvasTexture;
  parenchymaBump: THREE.CanvasTexture;
  parenchymaRoughness: THREE.CanvasTexture;
  rbcMicroBump: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Tileable periodic trigonometric fBm approximation (deterministic, zero seams).
 */
function tileableFbm(u: number, v: number, seedOffset = 0): number {
  const TAU = Math.PI * 2;
  const a = Math.sin((u * 3 + v * 2 + seedOffset) * TAU) * 0.42;
  const b = Math.cos((u * 5 - v * 4 + seedOffset * 1.7) * TAU) * 0.28;
  const c = Math.sin((u * 9 + v * 7 - seedOffset * 0.9) * TAU) * 0.16;
  const d = Math.cos((u * 15 - v * 13 + seedOffset * 2.3) * TAU) * 0.09;
  const e = Math.sin((u * 23 + v * 19 + seedOffset * 0.4) * TAU) * 0.05;
  return 0.5 + 0.5 * (a + b + c + d + e);
}

const VORONOI_GRID_SIZE = 12;

function buildToroidalSpatialGrid<T extends { x: number; y: number }>(
  points: ReadonlyArray<T>,
  gridSize = VORONOI_GRID_SIZE,
): number[][] {
  const buckets: number[][] = Array.from({ length: gridSize * gridSize }, () => []);
  for (let i = 0; i < points.length; i++) {
    const gx = Math.floor((((points[i].x % 1) + 1) % 1) * gridSize) % gridSize;
    const gy = Math.floor((((points[i].y % 1) + 1) % 1) * gridSize) % gridSize;
    buckets[gy * gridSize + gx].push(i);
  }
  return buckets;
}

/**
 * Generates high-detail, physically grounded procedural biomedical textures:
 * 1. High-density shear-aligned endothelial mucosa (156 Voronoi cells + organic fBm + sub-mucosal micro-veins)
 * 2. Fibrous Tunica Media & Adventitia arterial smooth-muscle wrap
 * 3. Layered histological arterial cross-section for cutaway edges (Intima -> Elastic Lamina -> Media -> Adventitia)
 * 4. Living parenchymal / stromal tissue bed for surrounding body cavity & tissue lobules
 * 5. Fine spectrin-cytoskeleton RBC lipid membrane micro-bump
 */
export function createBiomedicalTextures(
  maxAnisotropy: number,
  resolution: 256 | 512 = 512,
): ProceduralTextureSet {
  // Deterministic PRNG
  let seed = 13379;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // --- 1. High-Density Endothelial Cobblestone Mucosa (256/512, 156 organic cells) ---
  const size = resolution;
  const cellCount = 156;
  const pts: Array<{ x: number; y: number; shade: number; warmth: number }> = [];
  for (let i = 0; i < cellCount; i++) {
    pts.push({
      x: rand(),
      y: rand(),
      shade: 0.72 + rand() * 0.36,
      warmth: rand(),
    });
  }
  const endoGrid = buildToroidalSpatialGrid(pts, VORONOI_GRID_SIZE);

  const endoColorCanvas = document.createElement('canvas');
  endoColorCanvas.width = size;
  endoColorCanvas.height = size;
  const endoColorCtx = endoColorCanvas.getContext('2d')!;
  const endoColorImg = endoColorCtx.createImageData(size, size);

  const endoBumpCanvas = document.createElement('canvas');
  endoBumpCanvas.width = size;
  endoBumpCanvas.height = size;
  const endoBumpCtx = endoBumpCanvas.getContext('2d')!;
  const endoBumpImg = endoBumpCtx.createImageData(size, size);

  const endoRoughCanvas = document.createElement('canvas');
  endoRoughCanvas.width = size;
  endoRoughCanvas.height = size;
  const endoRoughCtx = endoRoughCanvas.getContext('2d')!;
  const endoRoughImg = endoRoughCtx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;

      // Subtle domain warp so endothelial junctions are organically wavy rather than straight Voronoi lines
      const warpU = u + (tileableFbm(u, v, 0.13) - 0.5) * 0.022;
      const warpV = v + (tileableFbm(u, v, 0.71) - 0.5) * 0.022;
      const wrapU = ((warpU % 1) + 1) % 1;
      const wrapV = ((warpV % 1) + 1) % 1;
      const gx = Math.floor(wrapU * VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;
      const gy = Math.floor(wrapV * VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;

      let d1 = 999;
      let d2 = 999;
      let shade = 1;
      let warmth = 0.5;
      let checked = 0;

      for (let oy = -1; oy <= 1; oy++) {
        const ny = (gy + oy + VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;
        const rowOffset = ny * VORONOI_GRID_SIZE;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (gx + ox + VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;
          const bucket = endoGrid[rowOffset + nx];
          for (let b = 0; b < bucket.length; b++) {
            const p = pts[bucket[b]];
            let dx = Math.abs(warpU - p.x);
            let dy = Math.abs(warpV - p.y);
            if (dx > 0.5) dx = 1 - dx;
            if (dy > 0.5) dy = 1 - dy;
            // Shear-stress elongation along axial flow (u)
            const dist = Math.hypot(dx * 0.58, dy * 1.52);
            checked++;
            if (dist < d1) {
              d2 = d1;
              d1 = dist;
              shade = p.shade;
              warmth = p.warmth;
            } else if (dist < d2) {
              d2 = dist;
            }
          }
        }
      }

      if (checked < 2) {
        for (let i = 0; i < cellCount; i++) {
          let dx = Math.abs(warpU - pts[i].x);
          let dy = Math.abs(warpV - pts[i].y);
          if (dx > 0.5) dx = 1 - dx;
          if (dy > 0.5) dy = 1 - dy;
          const dist = Math.hypot(dx * 0.58, dy * 1.52);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            shade = pts[i].shade;
            warmth = pts[i].warmth;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      const microNoise = tileableFbm(u * 2, v * 2, 0.37);
      const fineGrain = tileableFbm(u * 5, v * 5, 0.89);

      // Sharp recessed intercellular junction crevice + plump rounded endothelial dome
      const edge = Math.min(1, Math.max(0, (d2 - d1) * 22));
      const dome = Math.sqrt(Math.max(0, 1 - Math.min(1, d1 * 9.5) * Math.min(1, d1 * 9.5)));
      // Subtle longitudinal internal elastic lamina ripples
      const fold = 0.5 + 0.5 * Math.sin(v * Math.PI * 16 + Math.sin(u * Math.PI * 6) * 0.8);

      const bumpNorm =
        edge * 0.52 + dome * 0.28 + fold * 0.09 + microNoise * 0.07 + fineGrain * 0.04;
      const bumpVal = Math.floor(Math.min(255, Math.max(0, bumpNorm * 255)));

      // Wet mucosal domes (glossy ~0.24), rougher intercellular crevices (~0.68)
      const roughNorm =
        0.22 + (1 - edge) * 0.44 + (1 - dome) * 0.14 + (1 - fineGrain) * 0.08;
      const roughVal = Math.floor(Math.min(255, Math.max(0, roughNorm * 255)));

      // Deep realistic arterial mucosal tissue (organic brownish-crimson, zero cartoon pink)
      const creviceAO = 0.48 + 0.52 * edge;
      const baseR = (42 + dome * 28 + microNoise * 22 + warmth * 12) * creviceAO * shade;
      const baseG = (7 + dome * 8 + microNoise * 7 + warmth * 4) * creviceAO * shade;
      const baseB = (11 + dome * 9 + microNoise * 6 + (1 - warmth) * 5) * creviceAO * shade;

      const idx = (py * size + px) * 4;
      endoColorImg.data[idx] = Math.min(255, Math.max(0, Math.floor(baseR)));
      endoColorImg.data[idx + 1] = Math.min(255, Math.max(0, Math.floor(baseG)));
      endoColorImg.data[idx + 2] = Math.min(255, Math.max(0, Math.floor(baseB)));
      endoColorImg.data[idx + 3] = 255;

      endoBumpImg.data[idx] = bumpVal;
      endoBumpImg.data[idx + 1] = bumpVal;
      endoBumpImg.data[idx + 2] = bumpVal;
      endoBumpImg.data[idx + 3] = 255;

      endoRoughImg.data[idx] = roughVal;
      endoRoughImg.data[idx + 1] = roughVal;
      endoRoughImg.data[idx + 2] = roughVal;
      endoRoughImg.data[idx + 3] = 255;
    }
  }

  endoColorCtx.putImageData(endoColorImg, 0, 0);
  endoBumpCtx.putImageData(endoBumpImg, 0, 0);
  endoRoughCtx.putImageData(endoRoughImg, 0, 0);

  // Overlay delicate sub-endothelial micro-capillary branching shadows
  endoColorCtx.save();
  for (let i = 0; i < 22; i++) {
    const startX = rand() * size;
    const startY = rand() * size;
    endoColorCtx.strokeStyle = `rgba(26, 3, 7, ${0.22 + rand() * 0.25})`;
    endoColorCtx.lineWidth = (0.7 + rand() * 1.3) * (size / 512);
    endoColorCtx.beginPath();
    let cx = startX;
    let cy = startY;
    endoColorCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.35) * 48 * (size / 512);
      cy += (rand() - 0.5) * 26 * (size / 512);
      endoColorCtx.lineTo(cx, cy);
    }
    endoColorCtx.stroke();
  }
  endoColorCtx.restore();

  // --- 2. Tunica Media & Adventitia Fibrous Smooth-Muscle Texture (256/512) ---
  const muscleSize = resolution;
  const muscleScale = resolution / 512;
  const muscleColorCanvas = document.createElement('canvas');
  muscleColorCanvas.width = muscleSize;
  muscleColorCanvas.height = muscleSize;
  const mColorCtx = muscleColorCanvas.getContext('2d')!;

  const muscleBumpCanvas = document.createElement('canvas');
  muscleBumpCanvas.width = muscleSize;
  muscleBumpCanvas.height = muscleSize;
  const mBumpCtx = muscleBumpCanvas.getContext('2d')!;

  mColorCtx.fillStyle = '#2d0a12';
  mColorCtx.fillRect(0, 0, muscleSize, muscleSize);
  mBumpCtx.fillStyle = '#5a5a5a';
  mBumpCtx.fillRect(0, 0, muscleSize, muscleSize);

  // Organic muscular mottling underlayer
  for (let i = 0; i < 140; i++) {
    const gx = rand() * muscleSize;
    const gy = rand() * muscleSize;
    const rad = (18 + rand() * 52) * muscleScale;
    const grad = mColorCtx.createRadialGradient(gx, gy, 2, gx, gy, rad);
    const tone = rand();
    if (tone < 0.5) {
      grad.addColorStop(0, 'rgba(72, 16, 26, 0.26)');
    } else if (tone < 0.85) {
      grad.addColorStop(0, 'rgba(32, 6, 12, 0.32)');
    } else {
      grad.addColorStop(0, 'rgba(116, 48, 54, 0.16)');
    }
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    mColorCtx.fillStyle = grad;
    mColorCtx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }

  // Circumferential smooth muscle bundles + interwoven pale-rose collagen fibers
  for (let i = 0; i < 420; i++) {
    const x = rand() * muscleSize;
    const width = (0.8 + rand() * 2.8) * muscleScale;
    const lum = Math.floor(68 + rand() * 145);
    const isCollagen = i % 7 === 0;
    mColorCtx.strokeStyle = isCollagen
      ? `rgba(154, 88, 92, ${0.12 + rand() * 0.16})`
      : i % 3 === 0
        ? `rgba(92, 22, 32, ${0.22 + rand() * 0.24})`
        : `rgba(38, 8, 15, ${0.28 + rand() * 0.26})`;
    mColorCtx.lineWidth = width;
    const ctrl1 = x + (rand() - 0.5) * 18 * muscleScale;
    const ctrl2 = x + (rand() - 0.5) * 18 * muscleScale;
    mColorCtx.beginPath();
    mColorCtx.moveTo(x, 0);
    mColorCtx.bezierCurveTo(ctrl1, muscleSize * 0.33, ctrl2, muscleSize * 0.66, x, muscleSize);
    mColorCtx.stroke();

    mBumpCtx.strokeStyle = `rgb(${lum}, ${lum}, ${lum})`;
    mBumpCtx.lineWidth = width;
    mBumpCtx.beginPath();
    mBumpCtx.moveTo(x, 0);
    mBumpCtx.bezierCurveTo(ctrl1, muscleSize * 0.33, ctrl2, muscleSize * 0.66, x, muscleSize);
    mBumpCtx.stroke();
  }

  // Fine external vasa vasorum micro-veins across adventitia
  for (let i = 0; i < 36; i++) {
    let cx = rand() * muscleSize;
    let cy = rand() * muscleSize;
    mColorCtx.strokeStyle = `rgba(18, 2, 7, ${0.32 + rand() * 0.28})`;
    mColorCtx.lineWidth = (0.8 + rand() * 1.4) * muscleScale;
    mColorCtx.beginPath();
    mColorCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 44 * muscleScale;
      cy += (rand() - 0.3) * 44 * muscleScale;
      mColorCtx.lineTo(cx, cy);
    }
    mColorCtx.stroke();
  }

  // --- 3. Histological Arterial Cross-Section Texture (Cutaway Rim: v=0 inner -> v=1 outer) ---
  const cutW = resolution;
  const cutH = resolution === 256 ? 64 : 128;
  const cutColorCanvas = document.createElement('canvas');
  cutColorCanvas.width = cutW;
  cutColorCanvas.height = cutH;
  const cutColorCtx = cutColorCanvas.getContext('2d')!;
  const cutColorImg = cutColorCtx.createImageData(cutW, cutH);

  const cutBumpCanvas = document.createElement('canvas');
  cutBumpCanvas.width = cutW;
  cutBumpCanvas.height = cutH;
  const cutBumpCtx = cutBumpCanvas.getContext('2d')!;
  const cutBumpImg = cutBumpCtx.createImageData(cutW, cutH);

  for (let py = 0; py < cutH; py++) {
    const v = py / cutH; // 0 = inner intima edge, 1 = outer adventitia edge
    for (let px = 0; px < cutW; px++) {
      const u = px / cutW;
      const n1 = tileableFbm(u * 3, v * 2, 0.21);
      const n2 = tileableFbm(u * 8, v * 5, 0.63);
      const vWavy = v + (n1 - 0.5) * 0.09;

      let r = 68;
      let g = 18;
      let b = 26;
      let bump = 125;

      if (vWavy < 0.14) {
        // Tunica Intima wet crimson mucosal edge
        r = 56 + n2 * 24;
        g = 10 + n2 * 6;
        b = 16 + n2 * 8;
        bump = 110 + n2 * 55;
      } else if (vWavy < 0.23) {
        // Internal Elastic Lamina: subtle pale wavy connective band
        r = 108 + n2 * 28;
        g = 46 + n2 * 18;
        b = 54 + n2 * 18;
        bump = 175 + n2 * 50;
      } else if (vWavy < 0.76) {
        // Tunica Media: layered dark muscular red-brown tissue with striated fibers
        const striation = 0.5 + 0.5 * Math.sin((vWavy * 18 + n1 * 2.2) * Math.PI * 2);
        r = 66 + striation * 32 + n2 * 18;
        g = 17 + striation * 11 + n2 * 8;
        b = 24 + striation * 12 + n2 * 8;
        bump = 90 + striation * 85 + n2 * 45;
      } else {
        // Tunica Adventitia: darker fibrous collagenous outer sheath
        r = 46 + n1 * 34 + n2 * 16;
        g = 16 + n1 * 14 + n2 * 8;
        b = 22 + n1 * 14 + n2 * 8;
        bump = 75 + n1 * 90 + n2 * 55;
      }

      // Darken very outer & inner bevel seams for natural contact AO
      const edgeAO = 0.68 + 0.32 * Math.sin(Math.min(1, Math.max(0, v)) * Math.PI);
      const idx = (py * cutW + px) * 4;
      cutColorImg.data[idx] = Math.min(255, Math.floor(r * edgeAO));
      cutColorImg.data[idx + 1] = Math.min(255, Math.floor(g * edgeAO));
      cutColorImg.data[idx + 2] = Math.min(255, Math.floor(b * edgeAO));
      cutColorImg.data[idx + 3] = 255;

      const bVal = Math.min(255, Math.max(0, Math.floor(bump)));
      cutBumpImg.data[idx] = bVal;
      cutBumpImg.data[idx + 1] = bVal;
      cutBumpImg.data[idx + 2] = bVal;
      cutBumpImg.data[idx + 3] = 255;
    }
  }
  cutColorCtx.putImageData(cutColorImg, 0, 0);
  cutBumpCtx.putImageData(cutBumpImg, 0, 0);

  // --- 4. Living Parenchymal / Organ Tissue Bed Texture (256/512) ---
  const pSize = resolution;
  const pCells = 96;
  const pPts: Array<{ x: number; y: number; tone: number; amber: number }> = [];
  for (let i = 0; i < pCells; i++) {
    pPts.push({ x: rand(), y: rand(), tone: 0.68 + rand() * 0.42, amber: rand() });
  }
  const parenGrid = buildToroidalSpatialGrid(pPts, VORONOI_GRID_SIZE);

  const parenColorCanvas = document.createElement('canvas');
  parenColorCanvas.width = pSize;
  parenColorCanvas.height = pSize;
  const pColorCtx = parenColorCanvas.getContext('2d')!;
  const pColorImg = pColorCtx.createImageData(pSize, pSize);

  const parenBumpCanvas = document.createElement('canvas');
  parenBumpCanvas.width = pSize;
  parenBumpCanvas.height = pSize;
  const pBumpCtx = parenBumpCanvas.getContext('2d')!;
  const pBumpImg = pBumpCtx.createImageData(pSize, pSize);

  const parenRoughCanvas = document.createElement('canvas');
  parenRoughCanvas.width = pSize;
  parenRoughCanvas.height = pSize;
  const pRoughCtx = parenRoughCanvas.getContext('2d')!;
  const pRoughImg = pRoughCtx.createImageData(pSize, pSize);

  for (let py = 0; py < pSize; py++) {
    const v = py / pSize;
    for (let px = 0; px < pSize; px++) {
      const u = px / pSize;
      const wu = u + (tileableFbm(u, v, 0.42) - 0.5) * 0.03;
      const wv = v + (tileableFbm(u, v, 0.91) - 0.5) * 0.03;
      const wrapU = ((wu % 1) + 1) % 1;
      const wrapV = ((wv % 1) + 1) % 1;
      const gx = Math.floor(wrapU * VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;
      const gy = Math.floor(wrapV * VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;

      let d1 = 999;
      let d2 = 999;
      let tone = 1;
      let amber = 0;
      let checked = 0;

      for (let oy = -1; oy <= 1; oy++) {
        const ny = (gy + oy + VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;
        const rowOffset = ny * VORONOI_GRID_SIZE;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (gx + ox + VORONOI_GRID_SIZE) % VORONOI_GRID_SIZE;
          const bucket = parenGrid[rowOffset + nx];
          for (let b = 0; b < bucket.length; b++) {
            const p = pPts[bucket[b]];
            let dx = Math.abs(wu - p.x);
            let dy = Math.abs(wv - p.y);
            if (dx > 0.5) dx = 1 - dx;
            if (dy > 0.5) dy = 1 - dy;
            const dist = Math.hypot(dx, dy);
            checked++;
            if (dist < d1) {
              d2 = d1;
              d1 = dist;
              tone = p.tone;
              amber = p.amber;
            } else if (dist < d2) {
              d2 = dist;
            }
          }
        }
      }

      if (checked < 2) {
        for (let i = 0; i < pCells; i++) {
          let dx = Math.abs(wu - pPts[i].x);
          let dy = Math.abs(wv - pPts[i].y);
          if (dx > 0.5) dx = 1 - dx;
          if (dy > 0.5) dy = 1 - dy;
          const dist = Math.hypot(dx, dy);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            tone = pPts[i].tone;
            amber = pPts[i].amber;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      const septa = Math.min(1, Math.max(0, (d2 - d1) * 18));
      const lobuleDome = Math.sqrt(Math.max(0, 1 - Math.min(1, d1 * 9) * Math.min(1, d1 * 9)));
      const organicNoise = tileableFbm(u * 3, v * 3, 0.55);

      // Deep dark reddish-brown organ parenchyma with subtle wet lobule domes & fibrous septa
      const ao = 0.42 + 0.58 * septa;
      const r = (48 + lobuleDome * 34 + organicNoise * 18 + amber * 14) * ao * tone;
      const g = (11 + lobuleDome * 11 + organicNoise * 7 + amber * 8) * ao * tone;
      const b = (16 + lobuleDome * 11 + organicNoise * 6) * ao * tone;

      const bump = Math.floor(
        Math.min(255, Math.max(0, (septa * 0.48 + lobuleDome * 0.38 + organicNoise * 0.14) * 255)),
      );
      const rough = Math.floor(
        Math.min(255, Math.max(0, (0.34 + (1 - septa) * 0.42 + (1 - lobuleDome) * 0.14) * 255)),
      );

      const idx = (py * pSize + px) * 4;
      pColorImg.data[idx] = Math.min(255, Math.floor(r));
      pColorImg.data[idx + 1] = Math.min(255, Math.floor(g));
      pColorImg.data[idx + 2] = Math.min(255, Math.floor(b));
      pColorImg.data[idx + 3] = 255;

      pBumpImg.data[idx] = bump;
      pBumpImg.data[idx + 1] = bump;
      pBumpImg.data[idx + 2] = bump;
      pBumpImg.data[idx + 3] = 255;

      pRoughImg.data[idx] = rough;
      pRoughImg.data[idx + 1] = rough;
      pRoughImg.data[idx + 2] = rough;
      pRoughImg.data[idx + 3] = 255;
    }
  }
  pColorCtx.putImageData(pColorImg, 0, 0);
  pBumpCtx.putImageData(pBumpImg, 0, 0);
  pRoughCtx.putImageData(pRoughImg, 0, 0);

  // --- 5. Fine Spectrin-Cytoskeleton RBC Lipid Membrane Micro-Bump (128/256) ---
  const rbcSize = resolution === 256 ? 128 : 256;
  const rbcBumpCanvas = document.createElement('canvas');
  rbcBumpCanvas.width = rbcSize;
  rbcBumpCanvas.height = rbcSize;
  const rbcCtx = rbcBumpCanvas.getContext('2d')!;
  const rbcImg = rbcCtx.createImageData(rbcSize, rbcSize);

  for (let py = 0; py < rbcSize; py++) {
    const v = py / rbcSize;
    for (let px = 0; px < rbcSize; px++) {
      const u = px / rbcSize;
      // Fine organic spectrin-mesh micro-dimpling (high-frequency natural membrane irregularity)
      const n1 = tileableFbm(u * 2, v * 2, 0.11);
      const n2 = tileableFbm(u * 5, v * 5, 0.67);
      const mesh =
        0.5 + 0.5 * Math.sin(u * Math.PI * 22 + Math.cos(v * Math.PI * 18) * 1.4);
      const val = Math.floor(
        Math.min(255, Math.max(0, (n1 * 0.48 + n2 * 0.34 + mesh * 0.18) * 255)),
      );
      const idx = (py * rbcSize + px) * 4;
      rbcImg.data[idx] = val;
      rbcImg.data[idx + 1] = val;
      rbcImg.data[idx + 2] = val;
      rbcImg.data[idx + 3] = 255;
    }
  }
  rbcCtx.putImageData(rbcImg, 0, 0);

  const configureTexture = (
    canvas: HTMLCanvasElement,
    isColor: boolean,
    repeatX: number,
    repeatY: number,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.min(8, maxAnisotropy);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const endotheliumColor = configureTexture(endoColorCanvas, true, 5.5, 2.8);
  const endotheliumBump = configureTexture(endoBumpCanvas, false, 5.5, 2.8);
  const endotheliumRoughness = configureTexture(endoRoughCanvas, false, 5.5, 2.8);
  const muscleColor = configureTexture(muscleColorCanvas, true, 6, 3);
  const muscleBump = configureTexture(muscleBumpCanvas, false, 6, 3);
  const cutawayColor = configureTexture(cutColorCanvas, true, 7, 1);
  const cutawayBump = configureTexture(cutBumpCanvas, false, 7, 1);
  const parenchymaColor = configureTexture(parenColorCanvas, true, 4, 4);
  const parenchymaBump = configureTexture(parenBumpCanvas, false, 4, 4);
  const parenchymaRoughness = configureTexture(parenRoughCanvas, false, 4, 4);
  const rbcMicroBump = configureTexture(rbcBumpCanvas, false, 3, 3);

  return {
    endotheliumColor,
    endotheliumBump,
    endotheliumRoughness,
    muscleColor,
    muscleBump,
    cutawayColor,
    cutawayBump,
    parenchymaColor,
    parenchymaBump,
    parenchymaRoughness,
    rbcMicroBump,
    dispose: () => {
      endotheliumColor.dispose();
      endotheliumBump.dispose();
      endotheliumRoughness.dispose();
      muscleColor.dispose();
      muscleBump.dispose();
      cutawayColor.dispose();
      cutawayBump.dispose();
      parenchymaColor.dispose();
      parenchymaBump.dispose();
      parenchymaRoughness.dispose();
      rbcMicroBump.dispose();
    },
  };
}
