import React from 'react';
import { DNA_DATA } from '../data/dnaData';
import {
    VrGameTelemetry,
    VrHeadsetTelemetry,
    VrLocomotionMode,
    VrPointerTelemetry
} from '../types/dna';

interface VrHudOverlayProps {
    isVrModeActive: boolean;
    isStereoLensMode: boolean;
    isVrGameActive: boolean;
    isVrAudioMuted: boolean;
    vrLocomotionMode: VrLocomotionMode;
    vrTelemetry: VrHeadsetTelemetry;
    vrPointer: VrPointerTelemetry;
    vrGameTelemetry: VrGameTelemetry;
    selectedComponentName: string | null;
    onToggleVrGame: () => void;
    onToggleLocomotion: () => void;
    onToggleAudio: () => void;
    onToggleStereo: () => void;
    onExitVr: () => void;
}

const RUNTIME_BADGES: Record<string, string> = {
    meta_quest: 'META QUEST',
    pico_xr: 'PICO XR',
    valve_index: 'VALVE INDEX',
    htc_vive: 'HTC VIVE',
    wmr: 'WINDOWS MR',
    vision_pro_hand: 'VISION PRO / HAND',
    generic_xr: 'WEBXR 6-DOF'
};

const GESTURE_LABELS: Record<string, string> = {
    pinch_select: 'CUBIT PILIH',
    pinch_drag: 'GESER PUTAR',
    bimanual_scale: 'SKALA 2 TANGAN',
    fist_grab: 'KEPAL GENGGAM',
    point: 'TUNJUK',
    open: 'TERBUKA',
    none: 'SIAP'
};

export const VrHudOverlay: React.FC<VrHudOverlayProps> = ({
    isStereoLensMode,
    isVrGameActive,
    isVrAudioMuted,
    vrLocomotionMode,
    vrTelemetry,
    vrPointer,
    vrGameTelemetry,
    selectedComponentName,
    onToggleVrGame,
    onToggleLocomotion,
    onToggleAudio,
    onToggleStereo,
    onExitVr
}) => {
    const hoveredName = vrPointer.hoveredKey ? DNA_DATA[vrPointer.hoveredKey]?.name || vrPointer.hoveredKey : null;
    const handSuffix = vrPointer.activeHand === 'right' ? ' · KANAN' : vrPointer.activeHand === 'left' ? ' · KIRI' : '';

    const deviceProfileLabel =
        vrPointer.activeDeviceProfile === 'webxr_6dof'
            ? vrPointer.isHandTracking
                ? `HAND API 25 SENDI${handSuffix}`
                : `${(vrPointer.runtimeProfile && RUNTIME_BADGES[vrPointer.runtimeProfile]) || 'WEBXR 6-DOF'}${handSuffix}`
            : vrPointer.activeDeviceProfile === 'gamepad_6dof'
                ? 'GAMEPAD XR'
                : vrPointer.activeDeviceProfile === 'gyro_3dof'
                    ? 'GYRO 3-DOF'
                    : 'UNIVERSAL 360°';

    const latencyState: 'optimal' | 'nominal' | 'high' =
        vrTelemetry.latencyMs <= 16.5 ? 'optimal' : vrTelemetry.latencyMs <= 26 ? 'nominal' : 'high';
    const batteryState: 'optimal' | 'low' | 'critical' =
        vrTelemetry.batteryPercent > 25 ? 'optimal' : vrTelemetry.batteryPercent > 12 ? 'low' : 'critical';
    const fillW = Math.max(2, Math.round((vrTelemetry.batteryPercent / 100) * 12));

    return (
        <div id="vr-hud-overlay" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 18 }}>
            {isStereoLensMode && (
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: '50%',
                        width: '1px',
                        transform: 'translateX(-50%)',
                        background: 'linear-gradient(to bottom, transparent, rgba(56, 189, 248, 0.65), transparent)'
                    }}
                />
            )}

            <div className={`vr-gaze-reticle ${vrPointer.hoveredKey ? 'is-locked' : ''}`} aria-hidden="true">
                <svg width="44" height="44" viewBox="0 0 44 44">
                    <circle
                        cx="22"
                        cy="22"
                        r="14"
                        fill="none"
                        stroke={isVrGameActive ? 'rgba(251, 191, 36, 0.38)' : 'rgba(56, 189, 248, 0.28)'}
                        strokeWidth="1.5"
                    />
                    {vrPointer.dwellProgress > 0.02 && (
                        <circle
                            cx="22"
                            cy="22"
                            r="14"
                            fill="none"
                            stroke={isVrGameActive ? '#fbbf24' : '#38bdf8'}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray={88}
                            strokeDashoffset={88 * (1 - vrPointer.dwellProgress)}
                            transform="rotate(-90 22 22)"
                        />
                    )}
                    <circle
                        cx="22"
                        cy="22"
                        r={vrPointer.hoveredKey ? 3.2 : 2.2}
                        fill={vrPointer.hoveredKey ? (isVrGameActive ? '#fbbf24' : '#38bdf8') : 'rgba(248, 250, 252, 0.75)'}
                    />
                </svg>
                {hoveredName && (
                    <div className="vr-gaze-label">
                        <span>{hoveredName}</span>
                        <span className="vr-gaze-pct">{Math.round(vrPointer.dwellProgress * 100)}%</span>
                    </div>
                )}
            </div>

            <div className="vr-hud-bar" role="status" aria-label="Status Performa & Misi WebXR">
                <span className="vr-hud-status">{deviceProfileLabel}</span>
                <span className="vr-hud-sep" aria-hidden="true">·</span>

                <div id="vr-hud-battery" className={`vr-hud-telemetry vr-telemetry-${batteryState}`}>
                    <svg width="18" height="12" viewBox="0 0 22 14" fill="none" aria-hidden="true" className="vr-hud-icon">
                        <rect x="1" y="2" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="1.6" />
                        <path d="M19 5V9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        <rect x="3" y="4" width={fillW} height="6" rx="1" fill="currentColor" />
                    </svg>
                    <span className="vr-hud-metric-val">{vrTelemetry.batteryPercent}%</span>
                </div>

                <span className="vr-hud-sep" aria-hidden="true">·</span>

                <div id="vr-hud-latency" className={`vr-hud-telemetry vr-telemetry-${latencyState}`}>
                    <span className="vr-hud-metric-val">{vrTelemetry.latencyMs.toFixed(1)} ms</span>
                    <span className="vr-hud-metric-sub">{vrTelemetry.fps} FPS</span>
                </div>

                <span className="vr-hud-sep" aria-hidden="true">·</span>

                <div id="vr-hud-pointer" className="vr-hud-telemetry">
                    <span className="vr-hud-metric-val">
                        {hoveredName || selectedComponentName || 'SIAP BIDIK'}
                    </span>
                    {vrPointer.isHandTracking && (
                        <span className="vr-hud-metric-sub">
                            {GESTURE_LABELS[vrPointer.handGesture || 'open'] || 'TERBUKA'} · {vrPointer.pinchDistanceMm ?? 65}mm
                        </span>
                    )}
                </div>

                {isVrGameActive && (
                    <>
                        <span className="vr-hud-sep" aria-hidden="true">·</span>
                        <div id="vr-hud-game-score" className="vr-hud-telemetry vr-game-badge">
                            <span className="vr-hud-metric-label">CRISPR</span>
                            <span className="vr-hud-metric-val">
                                #{vrGameTelemetry.targetPairIndex + 1} ({vrGameTelemetry.targetBaseType}⇄{vrGameTelemetry.complementBaseType})
                            </span>
                            <span className="vr-hud-metric-sub">
                                {vrGameTelemetry.score} PTS · x{vrGameTelemetry.combo} · {Math.ceil(vrGameTelemetry.timeRemainingSec)}d
                            </span>
                        </div>
                    </>
                )}

                <span className="vr-hud-sep" aria-hidden="true">·</span>
                <button type="button" className={`vr-hud-btn ${isVrGameActive ? 'active' : ''}`} onClick={onToggleVrGame}>
                    {isVrGameActive ? `Skor ${vrGameTelemetry.score}` : 'CRISPR'}
                </button>
                <button type="button" className="vr-hud-btn" onClick={onToggleLocomotion}>
                    {vrLocomotionMode === 'snap' ? 'Snap 30°' : 'Smooth'}
                </button>
                <button type="button" className={`vr-hud-btn ${!isVrAudioMuted ? 'active' : ''}`} onClick={onToggleAudio}>
                    {!isVrAudioMuted ? 'Audio' : 'Bisu'}
                </button>
                <button type="button" className={`vr-hud-btn ${isStereoLensMode ? 'active' : ''}`} onClick={onToggleStereo}>
                    {isStereoLensMode ? 'SBS' : '360°'}
                </button>
                <button type="button" className="vr-hud-btn vr-hud-exit" onClick={onExitVr}>
                    Keluar
                </button>
            </div>
        </div>
    );
};
