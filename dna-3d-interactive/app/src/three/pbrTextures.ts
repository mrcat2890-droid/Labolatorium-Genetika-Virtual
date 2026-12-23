import * as THREE from 'three';
import { PbrTextureBundle } from './types';

function hash2D(x: number, y: number, size: number): number {
    const xi = ((x % size) + size) % size;
    const yi = ((y % size) + size) % size;
    const n = Math.sin(xi * 127.1 + yi * 311.7) * 43758.5453123;
    return n - Math.floor(n);
}

function smoothNoise(u: number, v: number, freq: number, size: number): number {
    const x = u * freq;
    const y = v * freq;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const n00 = hash2D(x0, y0, size);
    const n10 = hash2D(x0 + 1, y0, size);
    const n01 = hash2D(x0, y0 + 1, size);
    const n11 = hash2D(x0 + 1, y0 + 1, size);

    const nx0 = n00 + sx * (n10 - n00);
    const nx1 = n01 + sx * (n11 - n01);
    return nx0 + sy * (nx1 - nx0);
}

function computeNormals(hField: Float32Array, outData: Uint8Array, size: number, strength: number): void {
    for (let y = 0; y < size; y++) {
        const yPrev = (y - 1 + size) % size;
        const yNext = (y + 1) % size;
        for (let x = 0; x < size; x++) {
            const xPrev = (x - 1 + size) % size;
            const xNext = (x + 1) % size;

            const dX = (hField[y * size + xNext] - hField[y * size + xPrev]) * strength;
            const dY = (hField[yNext * size + x] - hField[yPrev * size + x]) * strength;
            const invLen = 1.0 / Math.sqrt(dX * dX + dY * dY + 1.0);

            const pIdx = (y * size + x) * 4;
            outData[pIdx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
            outData[pIdx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
            outData[pIdx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
            outData[pIdx + 3] = 255;
        }
    }
}

function createMicroLabelTexture(letter: string, ringColorHex: string, maxAniso: number): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 192;
    cvs.height = 192;
    const c = cvs.getContext('2d')!;

    c.fillStyle = 'rgba(6, 15, 32, 0.90)';
    c.beginPath();
    c.arc(96, 96, 86, 0, Math.PI * 2);
    c.fill();

    c.lineWidth = 8;
    c.strokeStyle = ringColorHex;
    c.beginPath();
    c.arc(96, 96, 80, 0, Math.PI * 2);
    c.stroke();

    c.lineWidth = 2.5;
    c.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    c.beginPath();
    c.arc(96, 96, 67, 0, Math.PI * 2);
    c.stroke();

    c.fillStyle = '#f8fafc';
    c.font = '700 100px "JetBrains Mono", "Plus Jakarta Sans", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(letter, 96, 100);

    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
}

function createBackgroundTexture(): THREE.CanvasTexture {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 512;
    bgCanvas.height = 512;
    const ctx = bgCanvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(310, 195, 18, 256, 256, 390);
    grad.addColorStop(0, '#0c2d57');
    grad.addColorStop(0.45, '#061935');
    grad.addColorStop(1, '#020813');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    const tex = new THREE.CanvasTexture(bgCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function generatePbrTextureBundle(size: number, maxAniso: number): PbrTextureBundle {
    const heightField = new Float32Array(size * size);
    const bbHeightField = new Float32Array(size * size);
    const roughnessData = new Uint8Array(size * size * 4);
    const metalnessData = new Uint8Array(size * size * 4);
    const normalData = new Uint8Array(size * size * 4);
    const bbRoughData = new Uint8Array(size * size * 4);
    const bbMetalData = new Uint8Array(size * size * 4);
    const bbNormalData = new Uint8Array(size * size * 4);

    for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
            const u = x / size;
            const idx = y * size + x;
            const fbm =
                smoothNoise(u, v, 8, size) * 0.50 +
                smoothNoise(u, v, 16, size) * 0.30 +
                smoothNoise(u, v, 32, size) * 0.20;
            const hexWave = (Math.sin(u * Math.PI * 12) * Math.cos(v * Math.PI * 12) + 1) * 0.5;
            const hVal = fbm * 0.72 + hexWave * 0.28;
            heightField[idx] = hVal;

            const rByte = Math.round(THREE.MathUtils.clamp(125 + (1 - hVal) * 105, 110, 240));
            const mByte = Math.round(THREE.MathUtils.clamp(145 + hVal * 105, 130, 255));
            const pIdx = idx * 4;
            roughnessData[pIdx] = roughnessData[pIdx + 1] = roughnessData[pIdx + 2] = rByte;
            roughnessData[pIdx + 3] = 255;
            metalnessData[pIdx] = metalnessData[pIdx + 1] = metalnessData[pIdx + 2] = mByte;
            metalnessData[pIdx + 3] = 255;

            const axial = (Math.sin(v * Math.PI * 24 + fbm * 2.2) + 1) * 0.5;
            const bbH = axial * 0.65 + fbm * 0.35;
            bbHeightField[idx] = bbH;
            const bbR = Math.round(THREE.MathUtils.clamp(115 + (1 - bbH) * 115, 100, 240));
            const bbM = Math.round(THREE.MathUtils.clamp(150 + bbH * 100, 140, 255));
            bbRoughData[pIdx] = bbRoughData[pIdx + 1] = bbRoughData[pIdx + 2] = bbR;
            bbRoughData[pIdx + 3] = 255;
            bbMetalData[pIdx] = bbMetalData[pIdx + 1] = bbMetalData[pIdx + 2] = bbM;
            bbMetalData[pIdx + 3] = 255;
        }
    }

    computeNormals(heightField, normalData, size, 3.0);
    computeNormals(bbHeightField, bbNormalData, size, 3.8);

    const makeTex = (data: Uint8Array, rx: number, ry: number) => {
        const tex = new THREE.DataTexture(data as unknown as BufferSource, size, size, THREE.RGBAFormat);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(rx, ry);
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        return tex;
    };

    const roughnessMap = makeTex(roughnessData, 2, 2);
    const metalnessMap = makeTex(metalnessData, 2, 2);
    const normalMap = makeTex(normalData, 2, 2);
    const backboneRoughnessMap = makeTex(bbRoughData, 14, 3);
    const backboneMetalnessMap = makeTex(bbMetalData, 14, 3);
    const backboneNormalMap = makeTex(bbNormalData, 14, 3);

    const letterTextures = {
        A: createMicroLabelTexture('A', '#3b82f6', maxAniso),
        T: createMicroLabelTexture('T', '#fbbf24', maxAniso),
        G: createMicroLabelTexture('G', '#10b981', maxAniso),
        C: createMicroLabelTexture('C', '#f43f5e', maxAniso)
    };
    const bgTexture = createBackgroundTexture();

    return {
        roughnessMap,
        metalnessMap,
        normalMap,
        backboneRoughnessMap,
        backboneMetalnessMap,
        backboneNormalMap,
        letterTextures,
        bgTexture,
        dispose: () => {
            roughnessMap.dispose();
            metalnessMap.dispose();
            normalMap.dispose();
            backboneRoughnessMap.dispose();
            backboneMetalnessMap.dispose();
            backboneNormalMap.dispose();
            Object.values(letterTextures).forEach(t => t.dispose());
            bgTexture.dispose();
        }
    };
}
