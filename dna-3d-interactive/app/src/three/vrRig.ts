import * as THREE from 'three';
import { DNA_DATA } from '../data/dnaData';
import { VrGameTelemetry } from '../types/dna';

export interface HealingParticleSystem {
    group: THREE.Points;
    spawnBurst: (worldPos: THREE.Vector3, colorHex?: number, count?: number, speedScale?: number) => void;
    update: (dt: number) => void;
    dispose: () => void;
}

export interface VrRigSystem {
    envGroup: THREE.Group;
    rigGroup: THREE.Group;
    domeWire: THREE.LineSegments;
    hitMarker: THREE.Mesh;
    hitRing: THREE.Mesh;
    beaconGroup: THREE.Group;
    beaconCrystal: THREE.Mesh;
    beaconOuterRing: THREE.Mesh;
    inspectorCardGroup: THREE.Group;
    cardInteractiveMeshes: THREE.Object3D[];
    leaderLineGeo: THREE.BufferGeometry;
    particles: HealingParticleSystem;
    updateHoloCard: (
        compKey: string | null,
        hoveredKey: string | null,
        dwellPct: number,
        game: VrGameTelemetry,
        force?: boolean
    ) => void;
    orientRingTowardWorld: (ring: THREE.Object3D, camWorldPos: THREE.Vector3) => void;
    dispose: () => void;
}

export function buildVrControllerWand(accentHex: number): THREE.Group {
    const wand = new THREE.Group();
    const bodyGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.15, 14);
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.25,
        metalness: 0.78
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0, 0, 0.06);
    wand.add(body);

    const ringGeo = new THREE.TorusGeometry(0.026, 0.004, 10, 20);
    const ringMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.9
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 0, -0.01);
    wand.add(ring);

    const tipGeo = new THREE.ConeGeometry(0.012, 0.032, 10);
    tipGeo.rotateX(-Math.PI / 2);
    const tip = new THREE.Mesh(tipGeo, ringMat);
    tip.position.set(0, 0, -0.025);
    wand.add(tip);

    wand.userData = {
        disposeResources: () => {
            bodyGeo.dispose();
            bodyMat.dispose();
            ringGeo.dispose();
            ringMat.dispose();
            tipGeo.dispose();
        }
    };
    return wand;
}

function createHealingParticles(scene: THREE.Scene): HealingParticleSystem {
    const maxCount = 96;
    const positions = new Float32Array(maxCount * 3);
    const colors = new Float32Array(maxCount * 3);
    const velocities = new Float32Array(maxCount * 3);
    const lifetimes = new Float32Array(maxCount);

    for (let i = 0; i < maxCount; i++) {
        positions[i * 3 + 1] = -9999;
        lifetimes[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
        size: 0.42,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 30;
    scene.add(pts);

    let cursor = 0;
    const tmpCol = new THREE.Color();

    return {
        group: pts,
        spawnBurst: (worldPos: THREE.Vector3, colorHex = 0x34d399, count = 32, speedScale = 1.0) => {
            tmpCol.setHex(colorHex);
            for (let k = 0; k < count; k++) {
                const idx = (cursor + k) % maxCount;
                const theta = Math.random() * Math.PI * 2;
                const phi = Math.acos(2 * Math.random() - 1);
                const speed = (2.2 + Math.random() * 4.8) * speedScale;

                positions[idx * 3] = worldPos.x;
                positions[idx * 3 + 1] = worldPos.y;
                positions[idx * 3 + 2] = worldPos.z;

                velocities[idx * 3] = Math.sin(phi) * Math.cos(theta) * speed;
                velocities[idx * 3 + 1] = Math.cos(phi) * speed;
                velocities[idx * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

                colors[idx * 3] = tmpCol.r;
                colors[idx * 3 + 1] = tmpCol.g;
                colors[idx * 3 + 2] = tmpCol.b;

                lifetimes[idx] = (0.45 + Math.random() * 0.4) * (speedScale < 0.8 ? 0.65 : 1.0);
            }
            cursor = (cursor + count) % maxCount;
            (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
            (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
        },
        update: (dt: number) => {
            let dirty = false;
            for (let i = 0; i < maxCount; i++) {
                if (lifetimes[i] > 0) {
                    lifetimes[i] -= dt;
                    dirty = true;
                    if (lifetimes[i] <= 0) {
                        positions[i * 3 + 1] = -9999;
                    } else {
                        positions[i * 3] += velocities[i * 3] * dt;
                        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
                        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
                        velocities[i * 3] *= 0.94;
                        velocities[i * 3 + 1] *= 0.94;
                        velocities[i * 3 + 2] *= 0.94;
                    }
                }
            }
            if (dirty) {
                (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
            }
        },
        dispose: () => {
            scene.remove(pts);
            geo.dispose();
            mat.dispose();
        }
    };
}

export function createVrRigSystem(scene: THREE.Scene, maxAniso: number): VrRigSystem {
    const envGroup = new THREE.Group();
    envGroup.visible = false;
    scene.add(envGroup);

    const rigGroup = new THREE.Group();
    scene.add(rigGroup);

    // 1. Observatory Dome
    const domeGeo = new THREE.IcosahedronGeometry(92, 2);
    const domeShellMat = new THREE.MeshStandardMaterial({
        color: 0x040d21,
        roughness: 0.4,
        metalness: 0.5,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
    });
    const domeShell = new THREE.Mesh(domeGeo, domeShellMat);
    domeShell.renderOrder = -8;
    envGroup.add(domeShell);

    const domeWireGeo = new THREE.WireframeGeometry(domeGeo);
    const domeWireMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const domeWire = new THREE.LineSegments(domeWireGeo, domeWireMat);
    domeWire.renderOrder = -7;
    envGroup.add(domeWire);

    const floorGrid = new THREE.PolarGridHelper(68, 24, 12, 64, 0x0284c7, 0x1e3a8a);
    floorGrid.position.y = -24;
    floorGrid.renderOrder = -6;
    const fgMat = floorGrid.material as THREE.Material;
    fgMat.transparent = true;
    fgMat.opacity = 0.36;
    fgMat.depthWrite = false;
    envGroup.add(floorGrid);

    const ceilingGrid = new THREE.PolarGridHelper(68, 16, 8, 64, 0x38bdf8, 0x1e1b4b);
    ceilingGrid.position.y = 26;
    ceilingGrid.renderOrder = -6;
    const cgMat = ceilingGrid.material as THREE.Material;
    cgMat.transparent = true;
    cgMat.opacity = 0.22;
    cgMat.depthWrite = false;
    envGroup.add(ceilingGrid);

    const horizonGeo = new THREE.RingGeometry(54, 54.35, 72);
    horizonGeo.rotateX(Math.PI / 2);
    const horizonMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const horizonRing = new THREE.Mesh(horizonGeo, horizonMat);
    horizonRing.renderOrder = -5;
    envGroup.add(horizonRing);

    // 2. Hit Marker & Ring
    const hitMarkerGeo = new THREE.SphereGeometry(0.22, 14, 14);
    const hitMarkerMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthTest: false
    });
    const hitMarker = new THREE.Mesh(hitMarkerGeo, hitMarkerMat);
    hitMarker.visible = false;
    hitMarker.renderOrder = 25;
    envGroup.add(hitMarker);

    const hitRingGeo = new THREE.RingGeometry(0.32, 0.44, 28);
    const hitRingMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthTest: false
    });
    const hitRing = new THREE.Mesh(hitRingGeo, hitRingMat);
    hitMarker.add(hitRing);

    // 3. CRISPR Target Beacon
    const beaconGroup = new THREE.Group();
    beaconGroup.visible = false;
    scene.add(beaconGroup);

    const beaconRingGeo = new THREE.RingGeometry(1.15, 1.38, 32);
    const beaconRingMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthTest: false
    });
    const beaconOuterRing = new THREE.Mesh(beaconRingGeo, beaconRingMat);
    beaconOuterRing.renderOrder = 24;
    beaconGroup.add(beaconOuterRing);

    const beaconCrystalGeo = new THREE.OctahedronGeometry(0.52, 0);
    const beaconCrystalMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        wireframe: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthTest: false
    });
    const beaconCrystal = new THREE.Mesh(beaconCrystalGeo, beaconCrystalMat);
    beaconCrystal.renderOrder = 24;
    beaconGroup.add(beaconCrystal);

    // 4. Floating Holographic Inspector Card (768x480 for faster Quest/mobile GPU uploads + dirty checking!)
    const cardCanvas = document.createElement('canvas');
    cardCanvas.width = 768;
    cardCanvas.height = 480;
    const ctx = cardCanvas.getContext('2d')!;
    const cardTex = new THREE.CanvasTexture(cardCanvas);
    cardTex.colorSpace = THREE.SRGBColorSpace;
    cardTex.anisotropy = maxAniso;

    let lastCardSignature = '';

    const updateHoloCard = (
        compKey: string | null,
        hoveredKey: string | null,
        dwellPct: number,
        game: VrGameTelemetry,
        force = false
    ) => {
        const dwellBucket = Math.round(dwellPct * 20); // max 20 redraws per full dwell
        const sig = `${compKey}|${hoveredKey}|${dwellBucket}|${game.active}|${game.score}|${game.combo}|${Math.ceil(game.timeRemainingSec)}|${game.targetPairIndex}|${game.lastEventLabel || ''}`;
        if (!force && sig === lastCardSignature) return;
        lastCardSignature = sig;

        const activeKey = compKey || hoveredKey || (game.active ? game.targetBaseType : 'A');
        const info = DNA_DATA[activeKey] || DNA_DATA.A;
        const w = 768;
        const h = 480;

        ctx.clearRect(0, 0, w, h);
        const bgGrad = ctx.createLinearGradient(0, 0, w, h);
        bgGrad.addColorStop(0, 'rgba(7, 16, 34, 0.95)');
        bgGrad.addColorStop(1, 'rgba(4, 10, 22, 0.97)');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.roundRect(6, 6, w - 12, h - 12, 20);
        ctx.fill();

        ctx.lineWidth = 3;
        ctx.strokeStyle = game.active ? '#f59e0b' : info.colorHex || '#38bdf8';
        ctx.stroke();

        ctx.fillStyle = game.active ? 'rgba(42, 22, 12, 0.92)' : 'rgba(14, 30, 60, 0.88)';
        ctx.beginPath();
        ctx.roundRect(18, 18, w - 36, 68, 12);
        ctx.fill();

        ctx.fillStyle = game.active ? '#f59e0b' : info.colorHex || '#38bdf8';
        ctx.beginPath();
        ctx.roundRect(30, 31, 10, 42, 4);
        ctx.fill();

        ctx.fillStyle = game.active ? '#fbbf24' : '#38bdf8';
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        if (game.active) {
            ctx.fillText(
                `CRISPR VR · SKOR ${game.score} (BEST ${game.highScore}) · x${game.combo} · ${Math.ceil(game.timeRemainingSec)}d`,
                52,
                44
            );
            ctx.fillStyle = '#f8fafc';
            ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(
                `Target #${game.targetPairIndex + 1}: ${game.targetBaseType}⇄${game.mismatchBaseType} → ${game.targetBaseType}⇄${game.complementBaseType}`,
                52,
                72
            );
        } else {
            ctx.fillText(
                hoveredKey && hoveredKey !== compKey
                    ? `MEMINDAI TARGET XR · DWELL ${Math.round(dwellPct * 100)}%`
                    : 'INSPEKTOR HOLOGRAFIK 3D · GEN-OS BIO-CORE v3',
                52,
                44
            );
            ctx.fillStyle = '#f8fafc';
            ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(info.name, 52, 72);
        }

        if (dwellPct > 0.02 && dwellPct < 1.0) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.beginPath();
            ctx.roundRect(w - 165, 38, 130, 14, 7);
            ctx.fill();
            ctx.fillStyle = '#34d399';
            ctx.beginPath();
            ctx.roundRect(w - 165, 38, Math.max(10, 130 * dwellPct), 14, 7);
            ctx.fill();
        }

        ctx.fillStyle = game.active && game.lastEventLabel ? '#34d399' : '#94a3b8';
        ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
            game.active && game.lastEventLabel ? game.lastEventLabel : info.class,
            26,
            112
        );

        const metrics = game.active
            ? [
                  { lbl: 'PASANGAN TARGET', val: `#${game.targetPairIndex + 1} (${game.targetBaseType}⇄${game.complementBaseType})` },
                  { lbl: 'LESI AKTIF', val: game.lesionLabel },
                  { lbl: 'DIPERBAIKI / MISS', val: `${game.repairedCount} OK / ${game.missedCount} Miss` },
                  { lbl: 'SKOR / REKOR', val: `${game.score} / ${game.highScore}` }
              ]
            : [
                  { lbl: 'RUMUS KIMIA', val: info.formula },
                  { lbl: 'MASSA MOLAR', val: info.weight },
                  { lbl: 'PASANGAN', val: info.partner },
                  { lbl: 'IKATAN', val: info.bonds }
              ];

        metrics.forEach((m, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const bx = 24 + col * 364;
            const by = 128 + row * 76;
            const bw = 352;
            const bh = 66;

            ctx.fillStyle = 'rgba(13, 25, 48, 0.85)';
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, 9);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#64748b';
            ctx.font = '700 12px "JetBrains Mono", monospace';
            ctx.fillText(m.lbl, bx + 14, by + 22);

            ctx.fillStyle = '#e0f2fe';
            ctx.font = '700 16px "JetBrains Mono", "Plus Jakarta Sans", sans-serif';
            const clipped = m.val.length > 32 ? `${m.val.slice(0, 31)}…` : m.val;
            ctx.fillText(clipped, bx + 14, by + 48);
        });

        ctx.fillStyle = 'rgba(10, 22, 44, 0.9)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(24, 290, w - 48, 134, 11);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText(
            game.active
                ? 'INSTRUKSI MISI PERBAIKAN LESI TEPAT LOKUS (#)'
                : 'FUNGSI BIOLOGIS & SIGNIFIKANSI STRUKTURAL',
            38,
            314
        );

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
        const bodyText = game.active
            ? `Bidik TEPAT pasangan basa berpenanda kristal oktahedral merah (#${game.targetPairIndex + 1}) menggunakan Laser VR, Hand Pinch, Gaze-Dwell, Gamepad, atau Spasi/Klik!`
            : `${info.desc} ${info.func}`;
        const words = bodyText.split(' ');
        let line = '';
        let ty = 340;
        const maxW = w - 80;
        for (let i = 0; i < words.length; i++) {
            const test = `${line}${words[i]} `;
            if (ctx.measureText(test).width > maxW && i > 0) {
                ctx.fillText(line.trim(), 38, ty);
                line = `${words[i]} `;
                ty += 22;
                if (ty > 408) break;
            } else {
                line = test;
            }
        }
        if (ty <= 408 && line.trim()) ctx.fillText(line.trim(), 38, ty);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.fillText('Pinch/Trigger: Pilih · Pinch+Geser/Grip: Putar · Stick/WASD: Gerak · Klik kartu: Toggle Game', 24, 452);

        cardTex.needsUpdate = true;
    };

    const inspectorCardGroup = new THREE.Group();
    const cardBackGeo = new THREE.BoxGeometry(11.6, 7.3, 0.16);
    const cardBackMat = new THREE.MeshStandardMaterial({
        color: 0x071328,
        roughness: 0.22,
        metalness: 0.72,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.25
    });
    const cardBack = new THREE.Mesh(cardBackGeo, cardBackMat);
    cardBack.position.z = -0.10;
    cardBack.renderOrder = 28;
    inspectorCardGroup.add(cardBack);

    const cardScreenGeo = new THREE.PlaneGeometry(11.2, 7.0);
    const cardScreenMat = new THREE.MeshBasicMaterial({
        map: cardTex,
        transparent: true,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    });
    const cardScreen = new THREE.Mesh(cardScreenGeo, cardScreenMat);
    cardScreen.renderOrder = 29;
    inspectorCardGroup.add(cardScreen);

    inspectorCardGroup.position.set(-14.5, 2.0, 2.0);
    envGroup.add(inspectorCardGroup);

    const leaderLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-8.8, 2.0, 2.0),
        new THREE.Vector3(0, 0, 0)
    ]);
    const leaderLineMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const leaderLine = new THREE.Line(leaderLineGeo, leaderLineMat);
    leaderLine.renderOrder = 27;
    envGroup.add(leaderLine);

    const particles = createHealingParticles(scene);

    const dispose = () => {
        particles.dispose();
        scene.remove(envGroup);
        scene.remove(rigGroup);
        scene.remove(beaconGroup);

        domeGeo.dispose();
        domeShellMat.dispose();
        domeWireGeo.dispose();
        domeWireMat.dispose();
        floorGrid.geometry.dispose();
        fgMat.dispose();
        ceilingGrid.geometry.dispose();
        cgMat.dispose();
        horizonGeo.dispose();
        horizonMat.dispose();
        hitMarkerGeo.dispose();
        hitMarkerMat.dispose();
        hitRingGeo.dispose();
        hitRingMat.dispose();
        beaconRingGeo.dispose();
        beaconRingMat.dispose();
        beaconCrystalGeo.dispose();
        beaconCrystalMat.dispose();
        cardTex.dispose();
        cardBackGeo.dispose();
        cardBackMat.dispose();
        cardScreenGeo.dispose();
        cardScreenMat.dispose();
        leaderLineGeo.dispose();
        leaderLineMat.dispose();
    };

    return {
        envGroup,
        rigGroup,
        domeWire,
        hitMarker,
        hitRing,
        beaconGroup,
        beaconCrystal,
        beaconOuterRing,
        inspectorCardGroup,
        cardInteractiveMeshes: [cardBack, cardScreen],
        leaderLineGeo,
        particles,
        updateHoloCard,
        orientRingTowardWorld: (ring: THREE.Object3D, camWorldPos: THREE.Vector3) => {
            ring.lookAt(camWorldPos);
        },
        dispose
    };
}
