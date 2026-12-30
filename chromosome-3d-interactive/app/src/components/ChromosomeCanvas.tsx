import React, { useState } from 'react';
import { AlertTriangle, RotateCcw, UploadCloud } from 'lucide-react';

interface ChromosomeCanvasProps {
  hostRef: React.RefObject<HTMLDivElement | null>;
  contextLost?: boolean;
  onDropFile?: (file: File) => void;
}

/**
 * Isolated WebGL canvas mount wrapper with Drag-and-Drop .PDB / .JSON overlay
 * and WebGL context-lost recovery card (1:1 parity with DNA 3D DnaCanvas.tsx).
 */
export const ChromosomeCanvas: React.FC<ChromosomeCanvasProps> = ({
  hostRef,
  contextLost = false,
  onDropFile,
}) => {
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
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
        >
          <div className="hud-surface max-w-sm w-full rounded-2xl p-5 text-center space-y-3">
            <AlertTriangle className="w-9 h-9 mx-auto text-amber-400" />
            <h2 className="text-sm font-extrabold">Konteks WebGL Terputus</h2>
            <p className="text-[11.5px] hud-muted leading-relaxed">
              GPU perangkat sedang memulihkan memori grafis. Tunggu beberapa saat atau muat ulang
              aplikasi.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Muat Ulang
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
