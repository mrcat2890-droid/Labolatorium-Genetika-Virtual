import React from 'react';
import {
    BloomPresetType,
    CameraControlMode,
    CameraStepAction,
    ClipPlaneState,
    LabDetailMode,
    PerformanceStats,
    QualityTierSetting,
    RenderPipelineTier,
    VrGameTelemetry,
    VrLocomotionMode,
    WebXrSupportStatus
} from '../../types/dna';
import { resolveRenderPipeline } from '../../three/renderTierConfig';

export const BLOOM_PRESETS: Record<Exclude<BloomPresetType, 'custom'>, { label: string; strength: number; threshold: number; desc: string }> = {
    subtle: { label: 'Subtle (Kristal Halus)', strength: 0.25, threshold: 0.92, desc: 'Pendaran tajam hanya pada ikatan hidrogen terkuat.' },
    cinematic: { label: 'Cinematic (Studio)', strength: 0.36, threshold: 0.82, desc: 'Keseimbangan studio antara aksen glow dan ketajaman PBR.' },
    extreme: { label: 'Extreme (Bioluminesensi)', strength: 0.72, threshold: 0.56, desc: 'Pendaran intens pada pita fosfat dan cincin basa.' }
};

interface OpticsTabProps {
    qualitySetting: QualityTierSetting;
    labDetailMode?: LabDetailMode;
    activePipeline?: RenderPipelineTier;
    showEnzymes?: boolean;
    perfStats: PerformanceStats;
    onChangeQualitySetting: (q: QualityTierSetting) => void;
    onChangeLabDetailMode?: (m: LabDetailMode) => void;
    onToggleEnzymes?: () => void;
    bloomEnabled: boolean;
    bloomStrength: number;
    bloomThreshold: number;
    onToggleBloom: () => void;
    onChangeBloomStrength: (v: number) => void;
    onChangeBloomThreshold: (v: number) => void;
    dofEnabled: boolean;
    dofAperture: number;
    envReflectionIntensity: number;
    onToggleDof: () => void;
    onChangeDofAperture: (v: number) => void;
    onChangeEnvReflectionIntensity: (v: number) => void;
    autoRotate: boolean;
    onToggleRotate: () => void;
    cameraControlMode: CameraControlMode;
    onSelectCameraMode: (m: CameraControlMode) => void;
    onCameraStep: (a: CameraStepAction) => void;
    onResetCamera: () => void;
    isVrModeActive: boolean;
    isStereoLensMode: boolean;
    webXrStatus: WebXrSupportStatus;
    vrLocomotionMode: VrLocomotionMode;
    isVrGameActive: boolean;
    isVrAudioMuted: boolean;
    vrGameTelemetry: VrGameTelemetry;
    onToggleVrMode: () => void;
    onToggleStereoLensMode: () => void;
    onChangeVrLocomotionMode: (m: VrLocomotionMode) => void;
    onToggleVrGame: () => void;
    onToggleVrAudioMute: () => void;
    colorblindMode?: boolean;
    onToggleColorblind?: () => void;
    clipPlane?: ClipPlaneState;
    onChangeClipPlane?: (next: ClipPlaneState) => void;
}

export const OpticsTab: React.FC<OpticsTabProps> = (props) => {
    const {
        qualitySetting, labDetailMode = 'auto', activePipeline = 'three_procedural', showEnzymes = true, perfStats, onChangeQualitySetting, onChangeLabDetailMode, onToggleEnzymes,
        bloomEnabled, bloomStrength, bloomThreshold, onToggleBloom, onChangeBloomStrength, onChangeBloomThreshold,
        dofEnabled, dofAperture, envReflectionIntensity, onToggleDof, onChangeDofAperture, onChangeEnvReflectionIntensity,
        autoRotate, onToggleRotate, cameraControlMode, onSelectCameraMode, onCameraStep, onResetCamera,
        isVrModeActive, isStereoLensMode, webXrStatus, vrLocomotionMode, isVrGameActive, isVrAudioMuted,
        vrGameTelemetry, onToggleVrMode, onToggleStereoLensMode, onChangeVrLocomotionMode, onToggleVrGame, onToggleVrAudioMute,
        colorblindMode = false, onToggleColorblind,
        clipPlane, onChangeClipPlane
    } = props;

    const currentPreset: BloomPresetType = (() => {
        const eps = 0.015;
        for (const k of ['subtle', 'cinematic', 'extreme'] as const) {
            if (Math.abs(bloomStrength - BLOOM_PRESETS[k].strength) < eps && Math.abs(bloomThreshold - BLOOM_PRESETS[k].threshold) < eps) return k;
        }
        return 'custom';
    })();

    return (
        <div className="panel-module">
            {/* 01. Cross-Device Quality & Performance Tier */}
            <div className="panel-section-header">
                <span className="panel-section-title">01. Kualitas Perangkat</span>
                <span className="panel-section-meta" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{perfStats.deviceFormFactor.toUpperCase()} · {perfStats.effectiveTier.toUpperCase()}</span>
            </div>
            <div className="conformation-segmented quality-segmented">
                {[
                    { key: 'auto', label: 'Auto', sub: 'Adaptif DPR' },
                    { key: 'high', label: 'Ultra', sub: 'Desktop' },
                    { key: 'medium', label: 'Sedang', sub: 'Tablet/HP' },
                    { key: 'low', label: 'Ringan', sub: 'Hemat Daya' }
                ].map(q => (
                    <button
                        key={q.key}
                        type="button"
                        className={`conf-seg-btn ${qualitySetting === q.key ? 'active' : ''}`}
                        onClick={() => onChangeQualitySetting(q.key as QualityTierSetting)}
                    >
                        <span className="conf-code">{q.label}</span>
                        <span className="conf-label">{q.sub}</span>
                    </button>
                ))}
            </div>
            <div className="seq-stats-badge" style={{ marginTop: '7px' }}>
                <div className="seq-stat-item"><span>FPS</span><b>{perfStats.fps}</b></div>
                <div className="seq-stat-item"><span>DPR</span><b>{perfStats.dpr}×</b></div>
                <div className="seq-stat-item"><span>Draw Call</span><b>{perfStats.drawCalls}</b></div>
                <div className="seq-stat-item"><span>GPU Frame</span><b>{perfStats.frameMs} ms</b></div>
            </div>

            {onChangeLabDetailMode && (() => {
                const pipeInfo = resolveRenderPipeline('lab', labDetailMode, perfStats.effectiveTier, isVrModeActive);
                const isBlenderActive = activePipeline === 'blender_hd';
                return (
                <div style={{ marginTop: '8px' }}>
                    <div className="panel-section-header" style={{ marginBottom: '5px' }}>
                        <span className="panel-section-title" style={{ fontSize: '0.62rem' }}>Jalur Aset 3D Mode Lab</span>
                        <span
                            className="panel-section-meta"
                            style={{
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                color: isBlenderActive ? '#7dd3fc' : '#94a3b8'
                            }}
                        >
                            {isBlenderActive ? 'BLENDER HD · HDR' : 'THREE.JS'}
                        </span>
                    </div>
                    <div className="camera-mode-tabs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                        {([
                            { key: 'auto', label: 'Auto' },
                            { key: 'standard', label: 'Three.js' },
                            { key: 'blender', label: 'Blender HD' }
                        ] as const).map(opt => (
                            <button
                                key={opt.key}
                                type="button"
                                className={`cam-seg-btn ${labDetailMode === opt.key ? 'active' : ''}`}
                                onClick={() => onChangeLabDetailMode(opt.key)}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                    <div style={{ fontSize: '0.57rem', color: '#94a3b8', marginTop: '4px', lineHeight: 1.3 }}>
                        {pipeInfo.reason}
                    </div>
                    {onToggleEnzymes && pipeInfo.wantsBlenderAssets && (
                        <div style={{ marginTop: '6px' }}>
                            <button type="button" className={`ctrl-btn ${showEnzymes ? 'active' : ''}`} onClick={onToggleEnzymes}>
                                <span className="ctrl-btn-label">Enzim Skematis (Helikase / Polimerase)</span>
                                <span className={`status-pill ${showEnzymes ? 'on' : 'off'}`}>{showEnzymes ? 'ON' : 'OFF'}</span>
                            </button>
                            <div style={{ fontSize: '0.56rem', color: '#94a3b8', marginTop: '3px', lineHeight: 1.28 }}>
                                Representasi skematis enzim pada replikasi/transkripsi — bukan peta kerapatan cryo-EM eksperimental.
                            </div>
                        </div>
                    )}
                </div>
                );
            })()}

            <div className="divider" />

            {/* 02. Post-processing & PBR */}
            <div className="panel-section-header">
                <span className="panel-section-title">02. Optik HDR (Bloom, Bokeh &amp; PBR)</span>
                <span className="panel-section-meta">PMREM</span>
            </div>
            <div className="toggle-group">
                <button type="button" className={`ctrl-btn ${bloomEnabled ? 'active' : ''}`} onClick={onToggleBloom}>
                    <span className="ctrl-btn-label">Unreal Bloom Glow</span>
                    <span className={`status-pill ${bloomEnabled ? 'on' : 'off'}`}>{bloomEnabled ? 'ON' : 'OFF'}</span>
                </button>
                {bloomEnabled && (
                    <div className="bloom-calibration-box">
                        <div className="bloom-row">
                            <label htmlFor="select-bloom-preset" className="bloom-label">Preset</label>
                            <select
                                id="select-bloom-preset"
                                value={currentPreset}
                                onChange={(e) => {
                                    const k = e.target.value;
                                    if (k === 'subtle' || k === 'cinematic' || k === 'extreme') {
                                        onChangeBloomStrength(BLOOM_PRESETS[k].strength);
                                        onChangeBloomThreshold(BLOOM_PRESETS[k].threshold);
                                    }
                                }}
                                className="bloom-select"
                            >
                                <option value="subtle">Subtle</option>
                                <option value="cinematic">Cinematic</option>
                                <option value="extreme">Extreme</option>
                                {currentPreset === 'custom' && <option value="custom">Custom</option>}
                            </select>
                        </div>
                        <div className="bloom-row">
                            <span className="bloom-label">Kekuatan <b className="mono-val">{Math.round(bloomStrength * 100)}%</b></span>
                            <input id="opt-bloom-strength" name="bloomStrength" type="range" min={0.1} max={1.0} step={0.05} value={bloomStrength} onChange={(e) => onChangeBloomStrength(Number(e.target.value))} className="bloom-slider" />
                        </div>
                        <div className="bloom-row">
                            <span className="bloom-label">Threshold <b className="mono-val">{bloomThreshold.toFixed(2)}</b></span>
                            <input id="opt-bloom-threshold" name="bloomThreshold" type="range" min={0.3} max={1.2} step={0.02} value={bloomThreshold} onChange={(e) => onChangeBloomThreshold(Number(e.target.value))} className="bloom-slider" />
                        </div>
                    </div>
                )}

                <button type="button" className={`ctrl-btn ${dofEnabled ? 'active' : ''}`} onClick={onToggleDof}>
                    <span className="ctrl-btn-label">Bokeh Depth of Field</span>
                    <span className={`status-pill ${dofEnabled ? 'on' : 'off'}`}>{dofEnabled ? 'ON' : 'OFF'}</span>
                </button>
                <div className="bloom-calibration-box">
                    {dofEnabled && (
                        <div className="bloom-row">
                            <span className="bloom-label">Bukaan <b className="mono-val">{(dofAperture * 10000).toFixed(1)}f</b></span>
                            <input id="opt-dof-aperture" name="dofAperture" type="range" min={0.00004} max={0.00045} step={0.00001} value={dofAperture} onChange={(e) => onChangeDofAperture(Number(e.target.value))} className="bloom-slider" />
                        </div>
                    )}
                    <div className="bloom-row">
                        <span className="bloom-label">Kilau PBR <b className="mono-val">{envReflectionIntensity.toFixed(2)}×</b></span>
                        <input id="opt-env-intensity" name="envReflectionIntensity" type="range" min={0.2} max={2.4} step={0.05} value={envReflectionIntensity} onChange={(e) => onChangeEnvReflectionIntensity(Number(e.target.value))} className="bloom-slider" />
                    </div>
                </div>
                {onToggleColorblind && (
                    <button type="button" className={`ctrl-btn ${colorblindMode ? 'active' : ''}`} onClick={onToggleColorblind}>
                        <span className="ctrl-btn-label">Palet Buta Warna (Okabe-Ito)</span>
                        <span className={`status-pill ${colorblindMode ? 'on' : 'off'}`}>{colorblindMode ? 'ON' : 'OFF'}</span>
                    </button>
                )}
            </div>

            <div className="divider" />

            {/* 03. Camera 6-DoF */}
            <div className="panel-section-header">
                <span className="panel-section-title">03. Navigasi Kamera 6-DoF</span>
                <span className="panel-section-meta">Sentuh &amp; Mouse</span>
            </div>
            <div className="camera-mode-tabs">
                <button type="button" className={`cam-seg-btn ${cameraControlMode === 'rotate' ? 'active' : ''}`} onClick={() => onSelectCameraMode('rotate')}>Rotasi Orbit</button>
                <button type="button" className={`cam-seg-btn ${cameraControlMode === 'pan' ? 'active' : ''}`} onClick={() => onSelectCameraMode('pan')}>Geser (Pan)</button>
            </div>
            <div className="dpad-matrix-card">
                <div>
                    <div className="dpad-label">PAN (X / Y)</div>
                    <div className="dpad-grid">
                        <span /><button type="button" className="dpad-btn" onClick={() => onCameraStep('pan_up')}>↑</button><span />
                        <button type="button" className="dpad-btn" onClick={() => onCameraStep('pan_left')}>←</button>
                        <button type="button" className="dpad-btn dpad-center" onClick={() => onCameraStep('center_pan')}>0,0</button>
                        <button type="button" className="dpad-btn" onClick={() => onCameraStep('pan_right')}>→</button>
                        <span /><button type="button" className="dpad-btn" onClick={() => onCameraStep('pan_down')}>↓</button><span />
                    </div>
                </div>
                <div>
                    <div className="dpad-label">ORBIT (15°)</div>
                    <div className="dpad-grid">
                        <span /><button type="button" className="dpad-btn" onClick={() => onCameraStep('rotate_up')}>⤒</button><span />
                        <button type="button" className="dpad-btn" onClick={() => onCameraStep('rotate_left')}>⟲</button>
                        <button type="button" className="dpad-btn dpad-center" onClick={() => onCameraStep('zoom_in')}>＋</button>
                        <button type="button" className="dpad-btn" onClick={() => onCameraStep('rotate_right')}>⟳</button>
                        <span /><button type="button" className="dpad-btn" onClick={() => onCameraStep('rotate_down')}>⤓</button>
                        <button type="button" className="dpad-btn dpad-center" onClick={() => onCameraStep('zoom_out')}>－</button>
                    </div>
                </div>
            </div>
            <div className="camera-controls">
                <button type="button" className={`ctrl-btn ${autoRotate ? 'active' : ''}`} onClick={onToggleRotate}>
                    <span className="ctrl-btn-label">Rotasi Otomatis</span>
                    <span className={`status-pill ${autoRotate ? 'on' : 'off'}`}>{autoRotate ? 'ON' : 'OFF'}</span>
                </button>
                <button type="button" className="ctrl-btn" onClick={onResetCamera}>
                    <span className="ctrl-btn-label">Reset Kamera</span>
                    <span className="status-pill neutral">DEFAULT</span>
                </button>
            </div>

            <div className="divider" />

            {/* 04. WebXR / VR & CRISPR Game */}
            <div className="panel-section-header">
                <span className="panel-section-title">04. VR Universal &amp; Game CRISPR</span>
                <span className="panel-section-meta">{webXrStatus === 'supported' ? 'WebXR Siap' : '360° / Pad'}</span>
            </div>
            <div className="toggle-group">
                <button type="button" className={`ctrl-btn ${isVrModeActive ? 'active' : ''}`} onClick={onToggleVrMode}>
                    <span className="ctrl-btn-label">Mode VR 360° / WebXR</span>
                    <span className={`status-pill ${isVrModeActive ? 'on' : 'off'}`}>{isVrModeActive ? 'ON' : 'OFF'}</span>
                </button>
                <button type="button" className={`ctrl-btn ${isVrGameActive ? 'active' : ''}`} onClick={onToggleVrGame}>
                    <span className="ctrl-btn-label">Game CRISPR (Rekor: {vrGameTelemetry.highScore})</span>
                    <span className={`status-pill ${isVrGameActive ? 'on' : 'off'}`}>{isVrGameActive ? `${vrGameTelemetry.score} PTS` : 'MULAI'}</span>
                </button>
                <div className="camera-mode-tabs">
                    <button type="button" className={`cam-seg-btn ${vrLocomotionMode === 'snap' ? 'active' : ''}`} onClick={() => onChangeVrLocomotionMode('snap')}>Snap 30°</button>
                    <button type="button" className={`cam-seg-btn ${vrLocomotionMode === 'smooth' ? 'active' : ''}`} onClick={() => onChangeVrLocomotionMode('smooth')}>Smooth</button>
                </div>
                <button type="button" className={`ctrl-btn ${!isVrAudioMuted ? 'active' : ''}`} onClick={onToggleVrAudioMute}>
                    <span className="ctrl-btn-label">Audio Synth &amp; Haptik</span>
                    <span className={`status-pill ${!isVrAudioMuted ? 'on' : 'off'}`}>{!isVrAudioMuted ? 'ON' : 'BISU'}</span>
                </button>
                {isVrModeActive && (
                    <button type="button" className={`ctrl-btn ${isStereoLensMode ? 'active' : ''}`} onClick={onToggleStereoLensMode}>
                        <span className="ctrl-btn-label">Proyeksi Lensa</span>
                        <span className="status-pill neutral">{isStereoLensMode ? 'SBS DUAL' : 'MONO 360°'}</span>
                    </button>
                )}
            </div>

            {clipPlane && onChangeClipPlane && (
                <>
                    <div className="divider" />
                    <div className="panel-section-header">
                        <span className="panel-section-title">05. Potongan Penampang 3D</span>
                        <span className="panel-section-meta">THREE.Plane</span>
                    </div>
                    <div className="toggle-group">
                        <button
                            type="button"
                            className={`ctrl-btn ${clipPlane.enabled ? 'active' : ''}`}
                            onClick={() => onChangeClipPlane({ ...clipPlane, enabled: !clipPlane.enabled })}
                        >
                            <span className="ctrl-btn-label">Aktifkan Irisan 3D</span>
                            <span className={`status-pill ${clipPlane.enabled ? 'on' : 'off'}`}>{clipPlane.enabled ? 'ON' : 'OFF'}</span>
                        </button>
                        {clipPlane.enabled && (
                            <div className="bloom-calibration-box">
                                <div className="measure-mode-row">
                                    {([
                                        { key: 'y', label: 'Aksial (Y)' },
                                        { key: 'x', label: 'Sagital (X)' },
                                        { key: 'z', label: 'Koronal (Z)' }
                                    ] as const).map(ax => (
                                        <button
                                            key={ax.key}
                                            type="button"
                                            className={`measure-seg-btn ${clipPlane.axis === ax.key ? 'active' : ''}`}
                                            onClick={() => onChangeClipPlane({ ...clipPlane, axis: ax.key })}
                                        >
                                            {ax.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="bloom-row">
                                    <span className="bloom-label">Posisi Irisan <b className="mono-val">{clipPlane.position}%</b></span>
                                    <input
                                        id="opt-clip-position"
                                        name="clipPosition"
                                        type="range"
                                        min={5}
                                        max={95}
                                        step={1}
                                        value={clipPlane.position}
                                        onChange={(e) => onChangeClipPlane({ ...clipPlane, position: Number(e.target.value) })}
                                        className="bloom-slider"
                                    />
                                </div>
                                <div className="camera-mode-tabs">
                                    <button
                                        type="button"
                                        className={`cam-seg-btn ${clipPlane.flipped ? 'active' : ''}`}
                                        onClick={() => onChangeClipPlane({ ...clipPlane, flipped: !clipPlane.flipped })}
                                    >
                                        {clipPlane.flipped ? 'Sisi: Dibalik' : 'Balik Sisi'}
                                    </button>
                                    <button
                                        type="button"
                                        className="cam-seg-btn"
                                        onClick={() => onChangeClipPlane({ ...clipPlane, position: 50, flipped: false })}
                                    >
                                        Reset 50%
                                    </button>
                                </div>
                                <span style={{ fontSize: '0.58rem', color: '#94a3b8', lineHeight: 1.3 }}>
                                    Iris melintang untuk melihat tumpukan basa π–π atau rongga dalam struktur kristal .PDB.
                                </span>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};
