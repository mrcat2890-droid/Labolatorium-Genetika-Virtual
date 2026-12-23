import * as THREE from 'three';

export interface CameraController {
    sphericalCurrent: THREE.Spherical;
    sphericalTarget: THREE.Spherical;
    panCurrent: THREE.Vector3;
    panTarget: THREE.Vector3;
    minDistance: number;
    maxDistance: number;
    minPolarAngle: number;
    maxPolarAngle: number;
    panLimit: number;
    dampingFactor: number;
    applyRotateDelta: (deltaAzimuthRad: number, deltaPolarRad: number) => void;
    applyScreenPanDelta: (deltaPixelsX: number, deltaPixelsY: number, viewportHeight: number) => void;
    applyZoomScale: (scaleFactor: number) => void;
    focusOnWorldPoint: (worldCenter: THREE.Vector3, dnaGroup: THREE.Group, desiredRadius: number) => void;
    resetToDefault: (aspect: number, instant?: boolean) => void;
    update: () => void;
}

export function getDefaultCameraPose(aspect: number): { fov: number; position: THREE.Vector3 } {
    if (aspect < 0.6) {
        // Portrait smartphone
        return { fov: 56, position: new THREE.Vector3(-8, 7, 62) };
    } else if (aspect < 0.85) {
        // Large phone / portrait tablet
        return { fov: 50, position: new THREE.Vector3(-12, 9, 54) };
    } else if (aspect < 1.15) {
        // Square / landscape tablet
        return { fov: 45, position: new THREE.Vector3(-14, 10, 48) };
    } else if (aspect < 1.7) {
        return { fov: 42, position: new THREE.Vector3(-16, 11, 44) };
    } else {
        return { fov: 40, position: new THREE.Vector3(-16, 11, 42) };
    }
}

export function createCameraController(
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
    onManualPan: () => void
): CameraController {
    const pose = getDefaultCameraPose(camera.aspect);
    const sphericalCurrent = new THREE.Spherical().setFromVector3(pose.position);
    const sphericalTarget = sphericalCurrent.clone();
    const panCurrent = new THREE.Vector3(0, 0, 0);
    const panTarget = new THREE.Vector3(0, 0, 0);

    const tempOffset = new THREE.Vector3();
    const rightAxis = new THREE.Vector3();
    const upAxisCam = new THREE.Vector3();

    const ctrl: CameraController = {
        sphericalCurrent,
        sphericalTarget,
        panCurrent,
        panTarget,
        minDistance: 6,
        maxDistance: 150,
        minPolarAngle: 0.08,
        maxPolarAngle: Math.PI - 0.08,
        panLimit: 48,
        dampingFactor: isSoftwareGl ? 0.35 : 0.13,

        applyRotateDelta: (deltaAzimuthRad: number, deltaPolarRad: number) => {
            ctrl.sphericalTarget.theta -= deltaAzimuthRad;
            ctrl.sphericalTarget.phi = THREE.MathUtils.clamp(
                ctrl.sphericalTarget.phi - deltaPolarRad,
                ctrl.minPolarAngle,
                ctrl.maxPolarAngle
            );
        },

        applyScreenPanDelta: (deltaPixelsX: number, deltaPixelsY: number, viewportHeight: number) => {
            onManualPan();
            const safeH = Math.max(viewportHeight, 1);
            const vFovRad = THREE.MathUtils.degToRad(camera.fov);
            const unitsPerPx = (2 * ctrl.sphericalCurrent.radius * Math.tan(vFovRad * 0.5)) / safeH;

            camera.updateMatrixWorld();
            rightAxis.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
            upAxisCam.setFromMatrixColumn(camera.matrixWorld, 1).normalize();

            ctrl.panTarget.addScaledVector(rightAxis, -deltaPixelsX * unitsPerPx);
            ctrl.panTarget.addScaledVector(upAxisCam, deltaPixelsY * unitsPerPx);
            ctrl.panTarget.x = THREE.MathUtils.clamp(ctrl.panTarget.x, -ctrl.panLimit, ctrl.panLimit);
            ctrl.panTarget.y = THREE.MathUtils.clamp(ctrl.panTarget.y, -ctrl.panLimit, ctrl.panLimit);
            ctrl.panTarget.z = THREE.MathUtils.clamp(ctrl.panTarget.z, -ctrl.panLimit, ctrl.panLimit);
        },

        applyZoomScale: (scaleFactor: number) => {
            ctrl.sphericalTarget.radius = THREE.MathUtils.clamp(
                ctrl.sphericalTarget.radius * scaleFactor,
                ctrl.minDistance,
                ctrl.maxDistance
            );
        },

        focusOnWorldPoint: (worldCenter: THREE.Vector3, dnaGroup: THREE.Group, desiredRadius: number) => {
            ctrl.panTarget.set(
                THREE.MathUtils.clamp(worldCenter.x, -ctrl.panLimit, ctrl.panLimit),
                THREE.MathUtils.clamp(worldCenter.y, -ctrl.panLimit, ctrl.panLimit),
                THREE.MathUtils.clamp(worldCenter.z, -ctrl.panLimit, ctrl.panLimit)
            );

            const localInDna = dnaGroup.worldToLocal(worldCenter.clone());
            const axisWorld = dnaGroup.localToWorld(new THREE.Vector3(0, localInDna.y, 0));
            const radial = new THREE.Vector3().subVectors(worldCenter, axisWorld);
            const rXZ = Math.hypot(radial.x, radial.z);
            if (rXZ > 0.35) {
                // Orient camera cleanly on the outward face of the tapped component (small 8° perspective offset)
                const targetTheta = Math.atan2(radial.x, radial.z) + 0.14;
                const twoPi = Math.PI * 2;
                const diff = ((targetTheta - ctrl.sphericalCurrent.theta + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
                ctrl.sphericalCurrent.theta = targetTheta - diff;
                ctrl.sphericalTarget.theta = targetTheta;
            }
            // Match viewing elevation slightly above/below straight-on toward the clicked point
            ctrl.sphericalTarget.phi = THREE.MathUtils.clamp(Math.PI * 0.48, ctrl.minPolarAngle, ctrl.maxPolarAngle);
            ctrl.sphericalTarget.radius = THREE.MathUtils.clamp(desiredRadius, ctrl.minDistance, ctrl.maxDistance);
        },

        resetToDefault: (aspect: number, instant = false) => {
            const p = getDefaultCameraPose(aspect);
            camera.aspect = aspect;
            camera.fov = p.fov;
            camera.updateProjectionMatrix();

            const targetSph = new THREE.Spherical().setFromVector3(p.position);
            const twoPi = Math.PI * 2;
            const diff = ((targetSph.theta - ctrl.sphericalCurrent.theta + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
            ctrl.sphericalCurrent.theta = targetSph.theta - diff;
            ctrl.sphericalTarget.copy(targetSph);
            ctrl.panTarget.set(0, 0, 0);

            if (instant) {
                ctrl.sphericalCurrent.copy(targetSph);
                ctrl.panCurrent.set(0, 0, 0);
            }
            ctrl.update();
        },

        update: () => {
            const a = ctrl.dampingFactor;
            ctrl.sphericalCurrent.radius += (ctrl.sphericalTarget.radius - ctrl.sphericalCurrent.radius) * a;
            ctrl.sphericalCurrent.phi += (ctrl.sphericalTarget.phi - ctrl.sphericalCurrent.phi) * a;
            ctrl.sphericalCurrent.theta += (ctrl.sphericalTarget.theta - ctrl.sphericalCurrent.theta) * a;
            ctrl.panCurrent.lerp(ctrl.panTarget, a);

            tempOffset.setFromSpherical(ctrl.sphericalCurrent);
            camera.position.copy(ctrl.panCurrent).add(tempOffset);
            camera.lookAt(ctrl.panCurrent);
        }
    };

    ctrl.resetToDefault(camera.aspect, true);
    return ctrl;
}
