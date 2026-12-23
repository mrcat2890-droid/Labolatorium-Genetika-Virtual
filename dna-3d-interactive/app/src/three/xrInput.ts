import * as THREE from 'three';
import { XrHandGestureState, XrRuntimeProfile } from '../types/dna';
import { vrSound, triggerUniversalXrHaptics } from '../utils/vrAudio';
import { buildVrControllerWand } from './vrRig';

const XR_HAND_JOINT_NAMES: readonly string[] = [
    'wrist',
    'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
    'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
    'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
    'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
    'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'
];

const XR_HAND_BONE_PAIRS: readonly [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8], [8, 9],
    [0, 10], [10, 11], [11, 12], [12, 13], [13, 14],
    [0, 15], [15, 16], [16, 17], [17, 18], [18, 19],
    [0, 20], [20, 21], [21, 22], [22, 23], [23, 24]
];

export interface NormalizedXrAxesState {
    primaryX: number;
    primaryY: number;
    thumbstickX: number;
    thumbstickY: number;
    touchpadX: number;
    touchpadY: number;
}

export interface ControllerSlotState {
    index: number;
    controller: THREE.Object3D;
    laserLine: THREE.Line;
    laserMat: THREE.LineBasicMaterial;
    wandGroup: THREE.Group;
    handedness: 'left' | 'right' | 'none';
    targetRayMode: 'tracked-pointer' | 'gaze' | 'screen' | 'transient-pointer';
    runtimeProfile: XrRuntimeProfile;
    pitchOffsetRad: number;
    triggerPressed: boolean;
    triggerValue: number;
    squeezePressed: boolean;
    squeezeValue: number;
    thumbstickClickPressed: boolean;
    secondaryButtonPressed: boolean;
    axesNorm: NormalizedXrAxesState;
    lastSelectTimeMs: number;
    lastActiveTimeMs: number;
    prevWorldDir: THREE.Vector3;
}

interface HandSkeletonVisualRig {
    group: THREE.Group;
    jointMeshes: THREE.Mesh[];
    boneGeo: THREE.BufferGeometry;
    boneMat: THREE.LineBasicMaterial;
    jointMat: THREE.MeshBasicMaterial;
    tipMat: THREE.MeshBasicMaterial;
    pinchOrbMesh: THREE.Mesh;
    pinchOrbMat: THREE.MeshBasicMaterial;
    pinchRingMesh: THREE.Mesh;
    pinchRingMat: THREE.MeshBasicMaterial;
}

export interface XrHandSlotState {
    isHandTracking: boolean;
    isPinching: boolean;
    isDraggingHelix: boolean;
    isFistGrabbing: boolean;
    gesture: XrHandGestureState;
    pinchStrength: number;
    pinchDistanceMm: number;
    jointWorldPositions: THREE.Vector3[];
    jointValid: boolean[];
    pinchMidpointWorld: THREE.Vector3;
    pinchStartWorld: THREE.Vector3;
    fistStartWorld: THREE.Vector3;
    dragStartHelixRotY: number;
    dragStartHelixRotX: number;
    dragStartHelixPosY: number;
    visualRig: HandSkeletonVisualRig;
    wandGroup: THREE.Group;
    xrHandSpace: THREE.Object3D;
}

export interface XrInputCallbacks {
    onSelectFromRay: (
        slot: ControllerSlotState | null,
        raycaster: THREE.Raycaster,
        directHit: THREE.Intersection | null,
        inputSource?: XRInputSource | null
    ) => void;
    onToggleVrGame: () => void;
    getRaycastTargets: () => THREE.Object3D[];
    getDnaGroup: () => THREE.Group | null;
    getSession: () => XRSession | null;
}

export class XrInputManager {
    public readonly slots: ControllerSlotState[] = [];
    public readonly hands: XrHandSlotState[] = [];
    public readonly raycaster = new THREE.Raycaster();
    public activeDominantSlotIdx = 0;
    public bimanualPinchActive = false;
    public grabbedController: THREE.Object3D | null = null;

    private bimanualStartDist = 0.25;
    private bimanualStartScale = 0.085;
    private bimanualStartAngle = 0;
    private bimanualStartRotY = 0;
    private grabStartCtrlPos = new THREE.Vector3();
    private grabStartHelixRotY = 0;
    private grabStartHelixPosY = 1.45;
    private lastGlobalSelectMs = 0;

    private laserGeo: THREE.BufferGeometry;
    private sharedHandJointGeo: THREE.BufferGeometry;
    private sharedPinchOrbGeo: THREE.BufferGeometry;
    private sharedPinchRingGeo: THREE.BufferGeometry;

    private scratchRayOrigin = new THREE.Vector3();
    private scratchRayDir = new THREE.Vector3();
    private scratchCtrlQuat = new THREE.Quaternion();
    private scratchPitchQuat = new THREE.Quaternion();
    private scratchRigQuat = new THREE.Quaternion();
    private scratchScale = new THREE.Vector3();
    private scratchRightAxis = new THREE.Vector3(1, 0, 0);
    private scratchJointLocalPos = new THREE.Vector3();
    private scratchHandDragDelta = new THREE.Vector3();
    private scratchHandAimDir = new THREE.Vector3();
    private scratchCamWorldPos = new THREE.Vector3();
    private scratchGrabPos = new THREE.Vector3();
    private scratchPair01 = { x: 0, y: 0, mag: 0 };
    private scratchPair23 = { x: 0, y: 0, mag: 0 };

    private static readonly SELECT_DEBOUNCE_MS = 165;
    private static readonly TRIGGER_PRESS = 0.54;
    private static readonly TRIGGER_RELEASE = 0.32;
    private static readonly SQUEEZE_PRESS = 0.58;
    private static readonly SQUEEZE_RELEASE = 0.35;
    private static readonly PINCH_ENGAGE = 0.024;
    private static readonly PINCH_RELEASE = 0.035;
    private static readonly PINCH_DRAG_DZ = 0.018;
    private static readonly FIST_ENGAGE = 0.092;
    private static readonly FIST_RELEASE = 0.115;

    constructor(
        private renderer: THREE.WebGLRenderer,
        private scene: THREE.Scene,
        private rigGroup: THREE.Group,
        private callbacks: XrInputCallbacks
    ) {
        this.raycaster.near = 0.02;
        this.raycaster.far = 65.0;

        this.laserGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, -1)
        ]);
        this.sharedHandJointGeo = new THREE.IcosahedronGeometry(1.0, 1);
        this.sharedPinchOrbGeo = new THREE.SphereGeometry(0.011, 12, 12);
        this.sharedPinchRingGeo = new THREE.RingGeometry(0.014, 0.021, 20);

        const colors = [0x38bdf8, 0x34d399];
        const defaultHands: Array<'right' | 'left'> = ['right', 'left'];

        for (let i = 0; i < 2; i++) {
            const ctrl = this.renderer.xr.getController(i);
            const handSpace = this.renderer.xr.getHand(i);
            const laserMat = new THREE.LineBasicMaterial({
                color: colors[i],
                transparent: true,
                opacity: 0.9,
                blending: THREE.AdditiveBlending
            });
            const laserLine = new THREE.Line(this.laserGeo, laserMat);
            laserLine.renderOrder = 32;
            laserLine.scale.set(1, 1, 14);
            ctrl.add(laserLine);

            const wandGroup = buildVrControllerWand(colors[i]);
            ctrl.add(wandGroup);

            this.rigGroup.add(ctrl);
            this.rigGroup.add(handSpace);

            const slot: ControllerSlotState = {
                index: i,
                controller: ctrl,
                laserLine,
                laserMat,
                wandGroup,
                handedness: defaultHands[i],
                targetRayMode: 'tracked-pointer',
                runtimeProfile: 'generic_xr',
                pitchOffsetRad: 0,
                triggerPressed: false,
                triggerValue: 0,
                squeezePressed: false,
                squeezeValue: 0,
                thumbstickClickPressed: false,
                secondaryButtonPressed: false,
                axesNorm: { primaryX: 0, primaryY: 0, thumbstickX: 0, thumbstickY: 0, touchpadX: 0, touchpadY: 0 },
                lastSelectTimeMs: 0,
                lastActiveTimeMs: 0,
                prevWorldDir: new THREE.Vector3(0, 0, -1)
            };
            this.slots.push(slot);

            const visualRig = this.buildHandSkeletonRig(colors[i]);
            this.scene.add(visualRig.group);
            const jointWorldPositions = Array.from({ length: XR_HAND_JOINT_NAMES.length }, () => new THREE.Vector3());
            const jointValid = Array.from({ length: XR_HAND_JOINT_NAMES.length }, () => false);
            this.hands.push({
                isHandTracking: false,
                isPinching: false,
                isDraggingHelix: false,
                isFistGrabbing: false,
                gesture: 'none',
                pinchStrength: 0,
                pinchDistanceMm: 65,
                jointWorldPositions,
                jointValid,
                pinchMidpointWorld: new THREE.Vector3(),
                pinchStartWorld: new THREE.Vector3(),
                fistStartWorld: new THREE.Vector3(),
                dragStartHelixRotY: 0,
                dragStartHelixRotX: 0.15,
                dragStartHelixPosY: 1.45,
                visualRig,
                wandGroup,
                xrHandSpace: handSpace
            });

            ctrl.addEventListener('selectstart', () => {
                slot.triggerPressed = true;
                slot.triggerValue = 1.0;
                if (!this.hands[i].isHandTracking) {
                    this.executeSelection(slot, null, undefined, null);
                }
            });
            ctrl.addEventListener('selectend', () => {
                slot.triggerPressed = false;
                slot.triggerValue = 0;
            });
            ctrl.addEventListener('squeezestart', () => this.onSqueezeStart(ctrl, i));
            ctrl.addEventListener('squeezeend', () => this.onSqueezeEnd(ctrl, i));
        }
    }

    private buildHandSkeletonRig(accentHex: number): HandSkeletonVisualRig {
        const group = new THREE.Group();
        group.visible = false;
        group.renderOrder = 31;

        const jointMat = new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.78 });
        const tipMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.95 });
        const tips = new Set([4, 9, 14, 19, 24]);

        const jointMeshes: THREE.Mesh[] = [];
        for (let j = 0; j < XR_HAND_JOINT_NAMES.length; j++) {
            const m = new THREE.Mesh(this.sharedHandJointGeo, tips.has(j) ? tipMat : jointMat);
            m.scale.setScalar(j === 0 ? 0.014 : tips.has(j) ? 0.0085 : 0.0075);
            m.renderOrder = 31;
            group.add(m);
            jointMeshes.push(m);
        }

        const boneGeo = new THREE.BufferGeometry();
        boneGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(XR_HAND_BONE_PAIRS.length * 6), 3));
        const boneMat = new THREE.LineBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const boneLines = new THREE.LineSegments(boneGeo, boneMat);
        boneLines.renderOrder = 31;
        boneLines.frustumCulled = false;
        group.add(boneLines);

        const pinchOrbMat = new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthTest: false
        });
        const pinchOrbMesh = new THREE.Mesh(this.sharedPinchOrbGeo, pinchOrbMat);
        pinchOrbMesh.renderOrder = 33;
        group.add(pinchOrbMesh);

        const pinchRingMat = new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthTest: false
        });
        const pinchRingMesh = new THREE.Mesh(this.sharedPinchRingGeo, pinchRingMat);
        pinchRingMesh.renderOrder = 33;
        pinchOrbMesh.add(pinchRingMesh);

        return { group, jointMeshes, boneGeo, boneMat, jointMat, tipMat, pinchOrbMesh, pinchOrbMat, pinchRingMesh, pinchRingMat };
    }

    public detectProfile(source?: XRInputSource | null): { profile: XrRuntimeProfile; pitchOffsetRad: number } {
        if (!source) return { profile: 'generic_xr', pitchOffsetRad: 0 };
        if (source.targetRayMode === 'transient-pointer') return { profile: 'vision_pro_hand', pitchOffsetRad: 0 };
        if (source.targetRayMode === 'gaze') return { profile: 'gaze', pitchOffsetRad: 0 };
        const profiles = (source.profiles || []).map(p => p.toLowerCase());
        for (const p of profiles) {
            if (p.includes('meta-quest') || p.includes('oculus-touch')) return { profile: 'meta_quest', pitchOffsetRad: 0 };
            if (p.includes('pico') || p.includes('bytedance')) return { profile: 'pico_xr', pitchOffsetRad: 0 };
            if (p.includes('valve-index')) return { profile: 'valve_index', pitchOffsetRad: -0.025 };
            if (p.includes('htc-vive')) return { profile: 'htc_vive', pitchOffsetRad: -0.045 };
            if (p.includes('microsoft-mixed-reality') || p.includes('windows-mixed-reality')) return { profile: 'wmr', pitchOffsetRad: -0.035 };
            if (p.includes('apple-vision') || p.includes('hand')) return { profile: 'vision_pro_hand', pitchOffsetRad: 0 };
        }
        return { profile: 'generic_xr', pitchOffsetRad: 0 };
    }

    private applyDeadzone(rawX: number, rawY: number, dz: number, out: { x: number; y: number; mag: number }): void {
        const sx = Number.isFinite(rawX) ? rawX : 0;
        const sy = Number.isFinite(rawY) ? rawY : 0;
        const mag = Math.hypot(sx, sy);
        if (mag <= dz) {
            out.x = out.y = out.mag = 0;
            return;
        }
        const rescaled = Math.pow((Math.min(1, mag) - dz) / (1 - dz), 1.12);
        const inv = 1 / mag;
        out.x = sx * inv * rescaled;
        out.y = sy * inv * rescaled;
        out.mag = rescaled;
    }

    private normalizeSource(slot: ControllerSlotState, source: XRInputSource) {
        const gp = source.gamepad;
        const norm = slot.axesNorm;
        norm.primaryX = norm.primaryY = norm.thumbstickX = norm.thumbstickY = norm.touchpadX = norm.touchpadY = 0;
        if (!gp) {
            return { trig: 0, sq: 0, stickClickEdge: false, secBtnEdge: false };
        }
        const axes = gp.axes || [];
        const dz01 = slot.runtimeProfile === 'htc_vive' || axes.length >= 4 ? 0.18 : 0.15;
        if (axes.length >= 2) this.applyDeadzone(axes[0], axes[1], dz01, this.scratchPair01);
        else this.scratchPair01.x = this.scratchPair01.y = this.scratchPair01.mag = 0;

        if (axes.length >= 4) {
            this.applyDeadzone(axes[2], axes[3], 0.15, this.scratchPair23);
            norm.touchpadX = this.scratchPair01.x;
            norm.touchpadY = this.scratchPair01.y;
            norm.thumbstickX = this.scratchPair23.x;
            norm.thumbstickY = this.scratchPair23.y;
            if (this.scratchPair23.mag >= this.scratchPair01.mag || this.scratchPair23.mag > 0.04) {
                norm.primaryX = this.scratchPair23.x;
                norm.primaryY = this.scratchPair23.y;
            } else {
                norm.primaryX = this.scratchPair01.x;
                norm.primaryY = this.scratchPair01.y;
            }
        } else if (axes.length >= 2) {
            norm.primaryX = norm.thumbstickX = norm.touchpadX = this.scratchPair01.x;
            norm.primaryY = norm.thumbstickY = norm.touchpadY = this.scratchPair01.y;
        }

        const btn = gp.buttons || [];
        const b0 = btn[0]?.value ?? (btn[0]?.pressed ? 1 : 0);
        const b1 = btn[1]?.value ?? (btn[1]?.pressed ? 1 : 0);
        const touchpadSel = Boolean(btn[2]?.pressed) && this.scratchPair01.mag < 0.45;
        const b3 = Boolean(btn[3]?.pressed);
        const b4 = Boolean(btn[4]?.pressed);
        const b5 = Boolean(btn[5]?.pressed);

        const stickClickEdge = b3 && !slot.thumbstickClickPressed;
        slot.thumbstickClickPressed = b3;
        const secBtnEdge = b5 && !slot.secondaryButtonPressed;
        slot.secondaryButtonPressed = b5;

        return { trig: Math.max(b0, touchpadSel ? 1 : 0, b4 ? 1 : 0), sq: b1, stickClickEdge, secBtnEdge };
    }

    private configureRay(slot: ControllerSlotState, src?: XRInputSource | null, xrFrame?: XRFrame): boolean {
        this.rigGroup.updateWorldMatrix(true, false);
        let ok = false;
        if (xrFrame && src?.targetRaySpace) {
            try {
                const refSpace = this.renderer.xr.getReferenceSpace();
                if (refSpace) {
                    const pose = xrFrame.getPose(src.targetRaySpace, refSpace);
                    if (pose) {
                        const p = pose.transform.position;
                        const o = pose.transform.orientation;
                        this.scratchRayOrigin.set(p.x, p.y, p.z).applyMatrix4(this.rigGroup.matrixWorld);
                        this.scratchCtrlQuat.set(o.x, o.y, o.z, o.w);
                        this.rigGroup.getWorldQuaternion(this.scratchRigQuat);
                        this.scratchCtrlQuat.premultiply(this.scratchRigQuat);
                        ok = true;
                    }
                }
            } catch {
                // fallback
            }
        }
        if (!ok) {
            slot.controller.updateWorldMatrix(true, false);
            slot.controller.matrixWorld.decompose(this.scratchRayOrigin, this.scratchCtrlQuat, this.scratchScale);
            ok = this.scratchRayOrigin.lengthSq() > 1e-5 || this.scratchCtrlQuat.lengthSq() > 1e-4;
        }
        if (!ok) return false;
        if (slot.pitchOffsetRad !== 0) {
            this.scratchPitchQuat.setFromAxisAngle(this.scratchRightAxis, slot.pitchOffsetRad);
            this.scratchCtrlQuat.multiply(this.scratchPitchQuat);
        }
        this.scratchRayDir.set(0, 0, -1).applyQuaternion(this.scratchCtrlQuat).normalize();
        this.raycaster.set(this.scratchRayOrigin, this.scratchRayDir);
        if (slot.prevWorldDir.distanceToSquared(this.scratchRayDir) > 0.00025) {
            slot.lastActiveTimeMs = performance.now();
            slot.prevWorldDir.copy(this.scratchRayDir);
        }
        return true;
    }

    public executeSelection(
        slot: ControllerSlotState | null,
        src?: XRInputSource | null,
        xrFrame?: XRFrame,
        directHit?: THREE.Intersection | null
    ): void {
        const now = performance.now();
        if (now - this.lastGlobalSelectMs < XrInputManager.SELECT_DEBOUNCE_MS) return;
        if (slot && now - slot.lastSelectTimeMs < XrInputManager.SELECT_DEBOUNCE_MS) return;
        this.lastGlobalSelectMs = now;
        if (slot) {
            slot.lastSelectTimeMs = now;
            slot.lastActiveTimeMs = now;
            this.configureRay(slot, src, xrFrame);
        }
        this.callbacks.onSelectFromRay(slot, this.raycaster, directHit || null, src);
    }

    public handleSessionSelectStart = (event: XRInputSourceEvent): void => {
        const session = this.callbacks.getSession();
        if (!session) return;
        const idx = Array.from(session.inputSources).indexOf(event.inputSource);
        const slot = idx === 0 || idx === 1 ? this.slots[idx] : null;
        if (slot) {
            const { profile, pitchOffsetRad } = this.detectProfile(event.inputSource);
            slot.runtimeProfile = profile;
            slot.pitchOffsetRad = pitchOffsetRad;
            slot.handedness = event.inputSource.handedness || slot.handedness;
            slot.targetRayMode = event.inputSource.targetRayMode || 'tracked-pointer';
            if (this.hands[idx].isHandTracking || Boolean((event.inputSource as any).hand)) {
                return;
            }
        }
        this.executeSelection(slot, event.inputSource, event.frame, null);
    };

    private onSqueezeStart(ctrl: THREE.Object3D, slotIdx: number, src?: XRInputSource | null): void {
        const dna = this.callbacks.getDnaGroup();
        if (!dna) return;
        const slot = this.slots[slotIdx];
        slot.squeezePressed = true;
        slot.lastActiveTimeMs = performance.now();
        this.activeDominantSlotIdx = slotIdx;
        this.grabbedController = ctrl;
        ctrl.getWorldPosition(this.grabStartCtrlPos);
        this.grabStartHelixRotY = dna.rotation.y;
        this.grabStartHelixPosY = dna.position.y;
        triggerUniversalXrHaptics(this.callbacks.getSession(), 0.52, 35, {
            handedness: slot.handedness === 'left' || slot.handedness === 'right' ? slot.handedness : 'any',
            inputSource: src || null,
            runtimeProfile: slot.runtimeProfile
        });
    }

    private onSqueezeEnd(ctrl: THREE.Object3D, slotIdx: number): void {
        this.slots[slotIdx].squeezePressed = false;
        if (this.grabbedController === ctrl) {
            this.grabbedController = null;
        }
    }

    public resetHandStates(): void {
        this.grabbedController = null;
        this.bimanualPinchActive = false;
        for (const hs of this.hands) {
            hs.isHandTracking = false;
            hs.isPinching = false;
            hs.isDraggingHelix = false;
            hs.isFistGrabbing = false;
            hs.gesture = 'none';
            hs.visualRig.group.visible = false;
            hs.wandGroup.visible = true;
        }
    }

    public isAnyHandManipulating(): boolean {
        return (
            this.bimanualPinchActive ||
            this.hands[0].isDraggingHelix ||
            this.hands[1].isDraggingHelix ||
            this.hands[0].isFistGrabbing ||
            this.hands[1].isFistGrabbing
        );
    }

    public updateFrame(
        session: XRSession,
        xrFrame: XRFrame | undefined,
        nowMs: number,
        dt: number,
        snapTurn: boolean,
        snapCooldownRef: { val: number }
    ): {
        hit: THREE.Intersection | null;
        chosenSlot: ControllerSlotState;
        chosenHand: XrHandSlotState;
        isDirectHand: boolean;
        ctrlCount: number;
    } {
        const targets = this.callbacks.getRaycastTargets();
        const dna = this.callbacks.getDnaGroup();
        const sources = session.inputSources ? Array.from(session.inputSources) : [];
        const slotHits: Array<THREE.Intersection | null> = [null, null];
        const slotDirect: boolean[] = [false, false];

        // World position of XR camera for proper ring billboarding (fixed rig offset bug!)
        this.renderer.xr.getCamera().getWorldPosition(this.scratchCamWorldPos);

        for (let i = 0; i < this.slots.length; i++) {
            const slot = this.slots[i];
            const src = sources[i] || null;
            if (src) {
                const { profile, pitchOffsetRad } = this.detectProfile(src);
                slot.runtimeProfile = profile;
                slot.pitchOffsetRad = pitchOffsetRad;
                slot.handedness = src.handedness || (i === 0 ? 'right' : 'left');
                slot.targetRayMode = src.targetRayMode || 'tracked-pointer';
            }

            const xrHand = src ? (src as any).hand : null;
            if (src && xrHand) {
                const res = this.updateHandSlot(i, slot, src, xrHand, xrFrame, targets, nowMs);
                slotHits[i] = res.hit;
                slotDirect[i] = res.isDirect;
                continue;
            }

            // Revert hand rig if switched back to controller
            const hs = this.hands[i];
            if (hs.isHandTracking) {
                hs.isHandTracking = false;
                hs.visualRig.group.visible = false;
                hs.wandGroup.visible = true;
            }
            slot.laserLine.visible = true;

            if (src) {
                const { trig, sq, stickClickEdge, secBtnEdge } = this.normalizeSource(slot, src);
                slot.triggerValue = trig;
                slot.squeezeValue = sq;
                if (!slot.triggerPressed && trig >= XrInputManager.TRIGGER_PRESS) {
                    slot.triggerPressed = true;
                    this.activeDominantSlotIdx = i;
                    this.executeSelection(slot, src, xrFrame, null);
                } else if (slot.triggerPressed && trig < XrInputManager.TRIGGER_RELEASE) {
                    slot.triggerPressed = false;
                }
                if (!slot.squeezePressed && sq >= XrInputManager.SQUEEZE_PRESS) {
                    this.onSqueezeStart(slot.controller, i, src);
                } else if (slot.squeezePressed && sq < XrInputManager.SQUEEZE_RELEASE) {
                    this.onSqueezeEnd(slot.controller, i);
                }
                if (stickClickEdge && dna) {
                    this.rigGroup.position.set(0, 0, 0);
                    dna.position.set(0, 1.45, -2.5);
                    dna.rotation.y = 0;
                    dna.scale.setScalar(0.085);
                    triggerUniversalXrHaptics(session, 0.55, 45, {
                        handedness: slot.handedness === 'left' || slot.handedness === 'right' ? slot.handedness : 'any',
                        inputSource: src,
                        runtimeProfile: slot.runtimeProfile
                    });
                }
                if (secBtnEdge) {
                    this.callbacks.onToggleVrGame();
                }
            }

            if (this.configureRay(slot, src, xrFrame)) {
                const hits = this.raycaster.intersectObjects(targets, false);
                const cHit = hits.length > 0 ? hits[0] : null;
                slotHits[i] = cHit;
                slot.laserLine.scale.set(1, 1, cHit ? Math.max(0.15, Math.min(cHit.distance, 18)) : 14);
                slot.laserMat.opacity = cHit || slot.triggerValue > 0.2 ? 0.96 : 0.62;
            }
        }

        // Bimanual Two-Hand Pinch Scale & Twist
        if (this.hands[0].isHandTracking && this.hands[1].isHandTracking && this.hands[0].isPinching && this.hands[1].isPinching && dna) {
            const p0 = this.hands[0].pinchMidpointWorld;
            const p1 = this.hands[1].pinchMidpointWorld;
            const span = Math.max(0.04, p0.distanceTo(p1));
            const az = Math.atan2(p1.z - p0.z, p1.x - p0.x);
            if (!this.bimanualPinchActive) {
                this.bimanualPinchActive = true;
                this.bimanualStartDist = span;
                this.bimanualStartScale = dna.scale.x;
                this.bimanualStartAngle = az;
                this.bimanualStartRotY = dna.rotation.y;
                this.hands[0].isDraggingHelix = true;
                this.hands[1].isDraggingHelix = true;
                vrSound.playHoverTick();
            } else {
                const nextScale = THREE.MathUtils.clamp(this.bimanualStartScale * (span / this.bimanualStartDist), 0.045, 0.22);
                dna.scale.setScalar(nextScale);
                let da = az - this.bimanualStartAngle;
                if (da > Math.PI) da -= Math.PI * 2;
                if (da < -Math.PI) da += Math.PI * 2;
                dna.rotation.y = this.bimanualStartRotY - da * 1.35;
            }
            this.hands[0].gesture = 'bimanual_scale';
            this.hands[1].gesture = 'bimanual_scale';
        } else {
            this.bimanualPinchActive = false;
        }

        // Apply Grip grab & stick locomotion
        if (dna) {
            if (this.grabbedController) {
                this.grabbedController.getWorldPosition(this.scratchGrabPos);
                dna.rotation.y = this.grabStartHelixRotY + (this.scratchGrabPos.x - this.grabStartCtrlPos.x) * 4.2;
                dna.position.y = THREE.MathUtils.clamp(
                    this.grabStartHelixPosY + (this.scratchGrabPos.y - this.grabStartCtrlPos.y) * 1.4,
                    0.35,
                    3.1
                );
            }
            const ctrlCount = sources.length || 2;
            for (const slot of this.slots) {
                const axX = slot.axesNorm.primaryX;
                const axY = slot.axesNorm.primaryY;
                if (axX === 0 && axY === 0) continue;
                if (slot.handedness === 'left' && ctrlCount > 1) {
                    this.rigGroup.position.x = THREE.MathUtils.clamp(this.rigGroup.position.x + axX * 1.85 * dt, -4.5, 4.5);
                    this.rigGroup.position.z = THREE.MathUtils.clamp(this.rigGroup.position.z + axY * 1.85 * dt, -3.5, 4.5);
                } else {
                    if (Math.abs(axX) > 0.01) {
                        if (snapTurn) {
                            if (snapCooldownRef.val <= 0 && Math.abs(axX) > 0.58) {
                                dna.rotation.y -= Math.sign(axX) * THREE.MathUtils.degToRad(30);
                                snapCooldownRef.val = 280;
                            }
                        } else {
                            dna.rotation.y -= axX * 2.25 * dt;
                        }
                    }
                    if (Math.abs(axY) > 0.01) {
                        dna.position.y = THREE.MathUtils.clamp(dna.position.y - axY * 1.4 * dt, 0.35, 3.1);
                    }
                }
            }
        }

        const primary = this.activeDominantSlotIdx;
        const secondary = primary === 0 ? 1 : 0;
        const chosenIdx = slotHits[primary] ? primary : slotHits[secondary] ? secondary : primary;

        return {
            hit: slotHits[chosenIdx],
            chosenSlot: this.slots[chosenIdx],
            chosenHand: this.hands[chosenIdx],
            isDirectHand: slotDirect[chosenIdx],
            ctrlCount: sources.length || 2
        };
    }

    private updateHandSlot(
        slotIdx: number,
        slot: ControllerSlotState,
        src: XRInputSource,
        xrHand: any,
        xrFrame: XRFrame | undefined,
        targets: THREE.Object3D[],
        nowMs: number
    ): { hit: THREE.Intersection | null; isDirect: boolean } {
        const hs = this.hands[slotIdx];
        hs.isHandTracking = true;
        hs.wandGroup.visible = false;
        slot.runtimeProfile = 'vision_pro_hand';
        this.rigGroup.updateWorldMatrix(true, false);

        const refSpace = this.renderer.xr.getReferenceSpace();
        const getJointPoseFn = xrFrame && typeof (xrFrame as any).getJointPose === 'function'
            ? (xrFrame as any).getJointPose.bind(xrFrame)
            : null;
        const threeJoints = (hs.xrHandSpace as any)?.joints || null;

        let valid = 0;
        for (let j = 0; j < XR_HAND_JOINT_NAMES.length; j++) {
            const name = XR_HAND_JOINT_NAMES[j];
            let got = false;
            let rad = j === 0 ? 0.014 : 0.0075;
            if (getJointPoseFn && refSpace) {
                try {
                    const js = typeof xrHand.get === 'function' ? xrHand.get(name) : xrHand[name];
                    if (js) {
                        const pose = getJointPoseFn(js, refSpace);
                        if (pose?.transform) {
                            const p = pose.transform.position;
                            this.scratchJointLocalPos.set(p.x, p.y, p.z).applyMatrix4(this.rigGroup.matrixWorld);
                            hs.jointWorldPositions[j].copy(this.scratchJointLocalPos);
                            if (typeof pose.radius === 'number' && pose.radius > 0.002) rad = pose.radius * 1.12;
                            got = true;
                        }
                    }
                } catch {
                    // fallback
                }
            }
            if (!got && threeJoints?.[name]) {
                const tj = threeJoints[name] as THREE.Object3D & { jointRadius?: number };
                tj.updateWorldMatrix(true, false);
                tj.getWorldPosition(this.scratchJointLocalPos);
                if (this.scratchJointLocalPos.lengthSq() > 1e-5) {
                    hs.jointWorldPositions[j].copy(this.scratchJointLocalPos);
                    if (typeof tj.jointRadius === 'number' && tj.jointRadius > 0.002) rad = tj.jointRadius * 1.12;
                    got = true;
                }
            }
            hs.jointValid[j] = got;
            const jm = hs.visualRig.jointMeshes[j];
            jm.visible = got;
            if (got) {
                valid++;
                jm.position.copy(hs.jointWorldPositions[j]);
                jm.scale.setScalar(rad);
            }
        }

        if (valid < 4) {
            hs.visualRig.group.visible = false;
            return { hit: null, isDirect: false };
        }
        hs.visualRig.group.visible = true;

        const posAttr = hs.visualRig.boneGeo.attributes.position as THREE.BufferAttribute;
        for (let b = 0; b < XR_HAND_BONE_PAIRS.length; b++) {
            const [a, c] = XR_HAND_BONE_PAIRS[b];
            if (hs.jointValid[a] && hs.jointValid[c]) {
                const pa = hs.jointWorldPositions[a];
                const pc = hs.jointWorldPositions[c];
                posAttr.setXYZ(b * 2, pa.x, pa.y, pa.z);
                posAttr.setXYZ(b * 2 + 1, pc.x, pc.y, pc.z);
            } else {
                posAttr.setXYZ(b * 2, 0, 0, 0);
                posAttr.setXYZ(b * 2 + 1, 0, 0, 0);
            }
        }
        posAttr.needsUpdate = true;

        const thumbTip = hs.jointWorldPositions[4];
        const indexTip = hs.jointWorldPositions[9];
        const wristPos = hs.jointWorldPositions[0];
        const indexProx = hs.jointWorldPositions[6];

        const pinchDist = hs.jointValid[4] && hs.jointValid[9] ? thumbTip.distanceTo(indexTip) : 0.065;
        hs.pinchDistanceMm = Math.round(pinchDist * 1000);
        hs.pinchStrength = Number(THREE.MathUtils.clamp((0.068 - pinchDist) / 0.05, 0, 1).toFixed(2));
        slot.triggerValue = hs.pinchStrength;

        hs.pinchMidpointWorld.addVectors(thumbTip, indexTip).multiplyScalar(0.5);
        hs.visualRig.pinchOrbMesh.position.copy(hs.pinchMidpointWorld);
        hs.visualRig.pinchOrbMesh.scale.setScalar(0.65 + hs.pinchStrength * 0.95);
        // Properly billboard toward world camera position!
        hs.visualRig.pinchRingMesh.lookAt(this.scratchCamWorldPos);

        const rawPinch = hs.isPinching ? pinchDist < XrInputManager.PINCH_RELEASE : pinchDist <= XrInputManager.PINCH_ENGAGE;

        let hasRay = this.configureRay(slot, src, xrFrame);
        if (!hasRay && hs.jointValid[6]) {
            this.scratchHandAimDir.subVectors(hs.pinchMidpointWorld, indexProx).normalize();
            if (this.scratchHandAimDir.lengthSq() > 0.001) {
                this.raycaster.set(hs.pinchMidpointWorld, this.scratchHandAimDir);
                hasRay = true;
            }
        }

        let hit: THREE.Intersection | null = null;
        if (hasRay) {
            slot.laserLine.visible = true;
            const res = this.raycaster.intersectObjects(targets, false);
            if (res.length > 0) hit = res[0];
            slot.laserLine.scale.set(1, 1, hit ? Math.max(0.12, Math.min(hit.distance, 18)) : 12);
            slot.laserMat.opacity = hit || hs.pinchStrength > 0.35 ? 0.95 : 0.52;
        }
        const isDirect = Boolean(hit && hit.distance <= 0.14);
        const dna = this.callbacks.getDnaGroup();

        if (!hs.isPinching && rawPinch) {
            hs.isPinching = true;
            hs.isDraggingHelix = false;
            hs.isFistGrabbing = false;
            hs.pinchStartWorld.copy(hs.pinchMidpointWorld);
            if (dna) {
                hs.dragStartHelixRotY = dna.rotation.y;
                hs.dragStartHelixRotX = dna.rotation.x;
                hs.dragStartHelixPosY = dna.position.y;
            }
            hs.gesture = 'pinch_select';
            slot.lastActiveTimeMs = nowMs;
            this.activeDominantSlotIdx = slotIdx;
            hs.visualRig.pinchOrbMat.color.setHex(0xfbbf24);
            vrSound.playHoverTick();
        } else if (hs.isPinching && rawPinch) {
            this.scratchHandDragDelta.subVectors(hs.pinchMidpointWorld, hs.pinchStartWorld);
            if (this.scratchHandDragDelta.length() > XrInputManager.PINCH_DRAG_DZ || hs.isDraggingHelix) {
                hs.isDraggingHelix = true;
                hs.gesture = this.bimanualPinchActive ? 'bimanual_scale' : 'pinch_drag';
                hs.visualRig.pinchOrbMat.color.setHex(0x34d399);
                if (!this.bimanualPinchActive && dna) {
                    dna.rotation.y = hs.dragStartHelixRotY + this.scratchHandDragDelta.x * 4.85;
                    dna.rotation.x = THREE.MathUtils.clamp(hs.dragStartHelixRotX + this.scratchHandDragDelta.z * 1.45, -0.65, 0.65);
                    dna.position.y = THREE.MathUtils.clamp(hs.dragStartHelixPosY + this.scratchHandDragDelta.y * 1.55, 0.35, 3.1);
                }
            }
        } else if (hs.isPinching && !rawPinch) {
            if (!hs.isDraggingHelix) {
                this.executeSelection(slot, src, xrFrame, isDirect ? hit : null);
            }
            hs.isPinching = false;
            hs.isDraggingHelix = false;
            hs.gesture = 'open';
            hs.visualRig.pinchOrbMat.color.setHex(slotIdx === 0 ? 0x38bdf8 : 0x34d399);
        } else {
            hs.visualRig.pinchOrbMat.color.setHex(slotIdx === 0 ? 0x38bdf8 : 0x34d399);
            if (hs.jointValid[0] && hs.jointValid[9] && hs.jointValid[14] && hs.jointValid[19] && hs.jointValid[24]) {
                const dIdx = hs.jointWorldPositions[9].distanceTo(wristPos);
                const avg = (dIdx + hs.jointWorldPositions[14].distanceTo(wristPos) + hs.jointWorldPositions[19].distanceTo(wristPos) + hs.jointWorldPositions[24].distanceTo(wristPos)) * 0.25;
                const fist = hs.isFistGrabbing ? avg < XrInputManager.FIST_RELEASE : avg <= XrInputManager.FIST_ENGAGE;
                if (!hs.isFistGrabbing && fist && dna) {
                    hs.isFistGrabbing = true;
                    hs.fistStartWorld.copy(wristPos);
                    hs.dragStartHelixRotY = dna.rotation.y;
                    hs.dragStartHelixPosY = dna.position.y;
                    hs.gesture = 'fist_grab';
                } else if (hs.isFistGrabbing && fist && dna) {
                    dna.rotation.y = hs.dragStartHelixRotY + (wristPos.x - hs.fistStartWorld.x) * 4.5;
                    dna.position.y = THREE.MathUtils.clamp(hs.dragStartHelixPosY + (wristPos.y - hs.fistStartWorld.y) * 1.5, 0.35, 3.1);
                } else {
                    hs.isFistGrabbing = false;
                    hs.gesture = dIdx > 0.125 && avg < 0.105 ? 'point' : 'open';
                }
            }
        }
        return { hit, isDirect };
    }

    public dispose(): void {
        this.laserGeo.dispose();
        this.sharedHandJointGeo.dispose();
        this.sharedPinchOrbGeo.dispose();
        this.sharedPinchRingGeo.dispose();
        for (const s of this.slots) {
            s.laserMat.dispose();
            s.wandGroup.userData?.disposeResources?.();
        }
        for (const h of this.hands) {
            this.scene.remove(h.visualRig.group);
            h.visualRig.boneGeo.dispose();
            h.visualRig.boneMat.dispose();
            h.visualRig.jointMat.dispose();
            h.visualRig.tipMat.dispose();
            h.visualRig.pinchOrbMat.dispose();
            h.visualRig.pinchRingMat.dispose();
        }
    }
}
