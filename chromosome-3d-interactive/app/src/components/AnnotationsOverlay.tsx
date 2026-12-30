import React from 'react';
import type { ChromosomePartId, ScreenAnnotation } from '../types/chromosome';

import { getPartColorHex } from '../utils/palette';

interface AnnotationsOverlayProps {
  visible: boolean;
  annotations: ScreenAnnotation[];
  colorblindMode?: boolean;
  onSelectPart: (partId: ChromosomePartId) => void;
}

export const AnnotationsOverlay: React.FC<AnnotationsOverlayProps> = ({
  visible,
  annotations,
  colorblindMode = false,
  onSelectPart,
}) => {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-10 pointer-events-none hidden sm:block">
      {annotations
        .filter((a) => a.visible)
        .map((item) => (
          <button
            key={item.id}
            type="button"
            className="callout-pill hud-surface-subtle"
            style={{
              left: `${item.x}px`,
              top: `${item.y}px`,
              borderLeft: `3px solid ${getPartColorHex(item.id, colorblindMode)}`,
            }}
            onClick={() => onSelectPart(item.id)}
          >
            <span className="block font-bold">{item.title}</span>
            <span className="block text-[10px] hud-muted">{item.subtitle}</span>
          </button>
        ))}
    </div>
  );
};
