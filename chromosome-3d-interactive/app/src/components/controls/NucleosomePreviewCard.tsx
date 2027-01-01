import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Loader2, RotateCcw } from 'lucide-react';
import type { RenderPipelineTier } from '../../three/renderTierConfig';

interface NucleosomePreviewCardProps {
  activePipeline: RenderPipelineTier;
  colorblindMode: boolean;
  onLoadNucleosome?: () => Promise<boolean>;
  onRenderNucleosome?: (canvas: HTMLCanvasElement, yawRad: number, pitchRad: number) => boolean;
}

const SUBUNIT_LEGEND = [
  { label: 'H2A', color: '#fbbf24', cbColor: '#E69F00' },
  { label: 'H2B', color: '#f43f5e', cbColor: '#CC79A7' },
  { label: 'H3', color: '#38bdf8', cbColor: '#56B4E9' },
  { label: 'H4', color: '#34d399', cbColor: '#009E73' },
  { label: 'DNA', color: '#818cf8', cbColor: '#0072B2' },
];

/**
 * Lazy on-demand schematic 11 nm nucleosome 360° preview (Paket D, ref. PDB:1AOI).
 * Zero network request until the user clicks "Muat Pratinjau 3D".
 * Zero extra WebGLRenderer: ChromosomeScene renders via setScissor and blits into the 2D canvas.
 */
export const NucleosomePreviewCard: React.FC<NucleosomePreviewCardProps> = ({
  activePipeline,
  colorblindMode,
  onLoadNucleosome,
  onRenderNucleosome,
}) => {
  const [opened, setOpened] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poseRef = useRef({ yaw: 0.42, pitch: 0.28 });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const paint = useCallback(() => {
    const cvs = canvasRef.current;
    if (!cvs || !onRenderNucleosome) return;
    onRenderNucleosome(cvs, poseRef.current.yaw, poseRef.current.pitch);
  }, [onRenderNucleosome]);

  useEffect(() => {
    if (ready && opened) {
      // Wait one animation frame after canvas mounts or colorblindMode updates
      const id = requestAnimationFrame(paint);
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [ready, opened, colorblindMode, paint]);

  const handleOpenAndLoad = async () => {
    if (!onLoadNucleosome) return;
    setOpened(true);
    if (ready) {
      requestAnimationFrame(paint);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const ok = await onLoadNucleosome();
      if (ok) {
        setReady(true);
      } else {
        setError('Aset nukleosom 3D tidak tersedia (offline atau gagal dimuat).');
      }
    } catch {
      setError('Gagal memuat model nukleosom 11 nm.');
    } finally {
      setLoading(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    poseRef.current.yaw += dx * 0.014;
    poseRef.current.pitch = Math.max(-1.15, Math.min(1.15, poseRef.current.pitch + dy * 0.012));
    paint();
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleReset = () => {
    poseRef.current = { yaw: 0.42, pitch: 0.28 };
    paint();
  };

  return (
    <div className="hud-card rounded-xl p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-[10.5px] font-bold flex items-center gap-1.5">
          <Box className="w-3.5 h-3.5 text-emerald-400" />
          Inti Nukleosom ~11 nm
        </strong>
        <span className="font-mono-num text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
          PDB:1AOI
        </span>
      </div>

      {activePipeline !== 'blender_hd' ? (
        <p className="text-[10px] hud-muted leading-snug">
          Pratinjau 3D oktamer histon (H2A–H2B–H3–H4) &amp; DNA ~147 bp tersedia di jalur{' '}
          <strong>Mode Lab (Blender HD)</strong>. Jalur Three.js tetap ringan (+0 KB).
        </p>
      ) : !opened || (!ready && !loading && error) ? (
        <div className="space-y-1.5">
          <p className="text-[10px] hud-muted leading-snug">
            Oktamer histon (8 subunit) dibalut ~1,65 lilitan DNA (~147 bp). Dimuat{' '}
            <em>on-demand</em> (~85 KB gz) melalui 1 WebGLRenderer.
          </p>
          {error && <p className="text-[9.5px] text-amber-300">{error}</p>}
          <button
            type="button"
            onClick={handleOpenAndLoad}
            className="w-full py-1.5 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer transition-colors"
          >
            Muat Pratinjau 3D (11 nm)
          </button>
        </div>
      ) : loading ? (
        <div className="h-[150px] rounded-lg bg-slate-950/60 flex flex-col items-center justify-center gap-1.5 text-[10px] hud-muted">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          Memuat model nukleosom…
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="relative rounded-lg overflow-hidden border border-indigo-400/25 bg-[#090d24]">
            <canvas
              ref={canvasRef}
              width={264}
              height={164}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="w-full h-[164px] block cursor-grab active:cursor-grabbing touch-none"
              aria-label="Pratinjau 3D Nukleosom 11 nm — seret untuk memutar 360 derajat"
            />
            <span className="absolute left-1.5 bottom-1.5 px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] text-slate-200 pointer-events-none">
              Seret 360°
            </span>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset sudut pratinjau nukleosom"
              className="absolute right-1.5 bottom-1.5 p-1 rounded bg-slate-950/80 hover:bg-indigo-600 text-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[9px]">
            {SUBUNIT_LEGEND.map((s) => (
              <span key={s.label} className="inline-flex items-center gap-1 font-mono-num">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: colorblindMode ? s.cbColor : s.color }}
                />
                {s.label}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="text-[9px] hud-muted leading-snug italic border-t border-indigo-400/15 pt-1.5">
        Representasi skematis inti nukleosom ~11 nm (referensi PDB:1AOI / Luger et al. 1997) — bukan
        peta kerapatan kristal atomik.
      </p>
    </div>
  );
};
