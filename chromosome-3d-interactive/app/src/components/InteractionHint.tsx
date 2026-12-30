import React from 'react';

interface InteractionHintProps {
  visible: boolean;
}

export const InteractionHint: React.FC<InteractionHintProps> = ({ visible }) => {
  if (!visible) return null;
  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-10 hidden lg:block pointer-events-none">
      <div className="hud-surface-subtle rounded-full px-3.5 py-1 text-[10.5px] hud-muted flex items-center gap-2 whitespace-nowrap">
        <span>Geser: Rotasi 360°</span>
        <span>·</span>
        <span>Scroll: Zoom</span>
        <span>·</span>
        <span>Ketuk Kromosom: Inspeksi Anatomi</span>
      </div>
    </div>
  );
};
