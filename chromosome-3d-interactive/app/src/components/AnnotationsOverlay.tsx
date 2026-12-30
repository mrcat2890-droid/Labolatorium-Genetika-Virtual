import React from 'react';
import type { ChromosomePartId, ScreenAnnotation } from '../types/chromosome';

interface AnnotationsOverlayProps {
  visible: boolean;
  annotations: ScreenAnnotation[];
  onSelectPart: (partId: ChromosomePartId) => void;
}

export const AnnotationsOverlay: React.FC<AnnotationsOverlayProps> = ({
  visible,
  annotations,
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
              borderLeft: `3px solid ${item.colorHex}`,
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
