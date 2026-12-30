import React from 'react';

interface ChromosomeCanvasProps {
  hostRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Thin React host wrapper for the Three.js WebGL canvas (mirrors DnaCanvas.tsx).
 */
export const ChromosomeCanvas: React.FC<ChromosomeCanvasProps> = ({ hostRef }) => (
  <div ref={hostRef} className="fixed inset-0 z-0" aria-label="Kanvas Kromosom 3D Interaktif" />
);
