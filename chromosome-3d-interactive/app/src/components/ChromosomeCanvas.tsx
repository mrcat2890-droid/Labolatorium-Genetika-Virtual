import React, { useState } from 'react';
import { UploadCloud } from 'lucide-react';

interface ChromosomeCanvasProps {
  hostRef: React.RefObject<HTMLDivElement | null>;
  onDropFile?: (file: File) => void;
}

/**
 * Isolated WebGL canvas mount wrapper with Drag-and-Drop .PDB / .JSON overlay
 * (mirrors DNA 3D DnaCanvas.tsx).
 */
export const ChromosomeCanvas: React.FC<ChromosomeCanvasProps> = ({ hostRef, onDropFile }) => {
  const [dragging, setDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!onDropFile) return;
    setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && onDropFile) {
      onDropFile(file);
    }
  };

  return (
    <div
      className="fixed inset-0 z-0"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div
        ref={hostRef}
        className="w-full h-full"
        aria-label="Kanvas Kromosom 3D Interaktif"
      />
      {dragging && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center bg-indigo-950/60 backdrop-blur-sm">
          <div className="rounded-3xl border-2 border-dashed border-indigo-300 bg-slate-900/90 px-8 py-6 text-center text-indigo-100 shadow-2xl">
            <UploadCloud className="w-10 h-10 mx-auto mb-2 text-sky-400" />
            <p className="text-sm font-extrabold">Lepas file .PDB atau .JSON</p>
            <p className="text-[11px] text-indigo-200/80 mt-1">
              Muat struktur kristal nukleosom/CENP-A (.pdb) atau laporan kariotipe KROMO-LAB (.json)
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
