import React from 'react';
import { CameraControlMode } from '../types/dna';

interface InteractionHintProps {
    cameraControlMode: CameraControlMode;
    onSelectCameraMode: (mode: CameraControlMode) => void;
    onResetCamera: () => void;
}

export const InteractionHint: React.FC<InteractionHintProps> = ({
    cameraControlMode,
    onSelectCameraMode,
    onResetCamera
}) => {
    return (
        <footer id="interaction-hint">
            <div className="hint-pill">
                <div className="hint-mode-group">
                    <button
                        type="button"
                        className={`hint-mode-btn ${cameraControlMode === 'rotate' ? 'active' : ''}`}
                        onClick={() => onSelectCameraMode('rotate')}
                    >
                        Rotasi
                    </button>
                    <button
                        type="button"
                        className={`hint-mode-btn ${cameraControlMode === 'pan' ? 'active' : ''}`}
                        onClick={() => onSelectCameraMode('pan')}
                    >
                        Pan
                    </button>
                    <button type="button" className="hint-mode-btn" onClick={onResetCamera}>
                        Reset (R)
                    </button>
                </div>
                <span className="hint-divider">·</span>
                <span><b>1/2/3:</b> B/A/Z</span>
                <span className="hint-divider">·</span>
                <span><b>Spasi:</b> Putar</span>
                <span className="hint-divider">·</span>
                <span><b>Drag/Pinch:</b> Orbit</span>
                <span className="hint-divider">·</span>
                <span><b>Drop .PDB:</b> Muat Kristal</span>
            </div>
        </footer>
    );
};
