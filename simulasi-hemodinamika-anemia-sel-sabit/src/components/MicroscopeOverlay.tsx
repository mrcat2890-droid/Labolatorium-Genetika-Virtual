import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { X, ZoomIn } from 'lucide-react';
import type {
  MicroscopeHoverCursor,
  SelectedCellInfo,
} from '../scene/BloodVesselScene';
import { SICKLED_DEFORMATION_THRESHOLD } from '../simulation/morphology';

export interface MicroscopeOverlayHandle {
  updateCursor: (cursor: MicroscopeHoverCursor) => void;
  updateCellAndScale: (cell: SelectedCellInfo | null, scaleBarMicrons: number) => void;
}

export const MICROSCOPE_ZOOM_LEVELS = [2, 3.5, 5] as const;
export type MicroscopeZoom = (typeof MICROSCOPE_ZOOM_LEVELS)[number];

const SICKLED_THRESHOLD_PERCENT = SICKLED_DEFORMATION_THRESHOLD * 100;

interface MicroscopeOverlayProps {
  zoom: MicroscopeZoom;
  initialScaleMicrons?: number;
  onZoomChange: (zoom: MicroscopeZoom) => void;
  onClose: () => void;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
}

export const MicroscopeOverlay = forwardRef<
  MicroscopeOverlayHandle,
  MicroscopeOverlayProps
>(function MicroscopeOverlay(
  { zoom, initialScaleMicrons, onZoomChange, onClose, onCanvasReady },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef<MicroscopeZoom>(zoom);
  zoomRef.current = zoom;

  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(false);
  const isCompactRef = useRef<boolean>(false);
  isCompactRef.current = isCompactViewport;

  const [hoveredCell, setHoveredCell] = useState<SelectedCellInfo | null>(null);
  const [scaleBarMicrons, setScaleBarMicrons] = useState<number | null>(
    initialScaleMicrons ?? null,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateSize = () => {
      setIsCompactViewport(window.innerWidth < 640);
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cssSize = isCompactViewport ? 104 : 204;
    const dpr =
      typeof window !== 'undefined'
        ? Math.min(window.devicePixelRatio || 1, 2)
        : 1;
    const backingSize = Math.round(cssSize * dpr);
    if (canvas.width !== backingSize || canvas.height !== backingSize) {
      canvas.width = backingSize;
      canvas.height = backingSize;
    }
  }, [isCompactViewport]);

  useEffect(() => {
    onCanvasReady(canvasRef.current);
    return () => {
      onCanvasReady(null);
    };
  }, [onCanvasReady]);

  useImperativeHandle(
    ref,
    () => ({
      updateCursor: (cursor: MicroscopeHoverCursor) => {
        const el = reticleRef.current;
        if (!el) return;
        if (!cursor.insideViewport) {
          el.style.display = 'none';
          return;
        }
        const lensCssSize = isCompactRef.current ? 104 : 204;
        const captureDiameter = Math.max(
          36,
          Math.round(lensCssSize / zoomRef.current),
        );
        el.style.display = 'block';
        el.style.left = `${cursor.x - captureDiameter / 2}px`;
        el.style.top = `${cursor.y - captureDiameter / 2}px`;
        el.style.width = `${captureDiameter}px`;
        el.style.height = `${captureDiameter}px`;
      },
      updateCellAndScale: (cell: SelectedCellInfo | null, nextScaleMicrons: number) => {
        setHoveredCell(cell);
        if (Number.isFinite(nextScaleMicrons) && nextScaleMicrons > 0) {
          setScaleBarMicrons(nextScaleMicrons);
        }
      },
    }),
    [],
  );

  const scaleLabel =
    scaleBarMicrons !== null ? `${scaleBarMicrons.toFixed(1)} µm` : '… µm';

  return (
    <>
      {/* Imperatively positioned live optical capture ring tracking pointer/touch over 3D viewport */}
      <div
        ref={reticleRef}
        aria-hidden="true"
        data-testid="microscope-reticle"
        style={{ display: 'none' }}
        className="fixed z-10 pointer-events-none rounded-full border border-sky-300/75 shadow-[0_0_0_1px_rgba(9,10,15,0.8)] transition-[width,height] duration-150"
      >
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-sky-300/85" />
      </div>

      {/* Docked Precision Frosted Glass 'Mikroskopis' Instrument Panel */}
      <aside
        aria-label="Panel Overlay Mikroskopis"
        data-testid="microscope-panel"
        className="panel-enter glass-surface glass-surface-sky relative z-20 pointer-events-auto w-full sm:w-[296px] xl:fixed xl:top-[calc(68px+env(safe-area-inset-top))] xl:right-6 xl:z-20 rounded-2xl overflow-hidden"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-0.5 sm:py-2 border-b border-white/[0.16] bg-gradient-to-b from-white/[0.12] via-white/[0.03] to-transparent">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white whitespace-nowrap">
            <ZoomIn className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
            <span>Mikroskopis</span>
          </div>

          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Tingkat perbesaran lensa"
              className="glass-rail inline-flex items-center gap-0.5 p-0.5 rounded-lg"
            >
              {MICROSCOPE_ZOOM_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => onZoomChange(level)}
                  aria-pressed={zoom === level}
                  className={`min-h-[44px] min-w-[36px] lg:min-h-0 lg:min-w-0 px-1.5 py-1 lg:py-0.5 text-[10px] font-mono font-medium rounded-md transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                    zoom === level
                      ? 'bg-sky-500/24 text-sky-100 shadow-[inset_0_1px_0_rgba(186,230,253,0.3),inset_0_0_0_1px_rgba(56,189,248,0.48)]'
                      : 'text-slate-200/85 hover:text-white'
                  }`}
                >
                  {level}×
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Panel Mikroskopis"
              className="min-h-[44px] min-w-[44px] lg:min-h-0 lg:min-w-0 inline-flex items-center justify-center p-1 text-slate-300/80 hover:text-white hover:bg-white/[0.10] rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Circular Optical Viewport Housing + Live Micro-Diagnostics */}
        <div className="px-2.5 py-1.5 sm:px-3 sm:py-2.5 flex flex-row sm:block items-center gap-2.5">
          <div className="relative shrink-0 sm:mx-auto w-[110px] h-[110px] sm:w-[212px] sm:h-[212px] rounded-full p-[2px] sm:p-1 bg-gradient-to-b from-white/35 via-sky-200/18 to-white/[0.06] shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.34),inset_0_-2px_10px_rgba(0,0,0,0.65),0_0_24px_-6px_rgba(56,189,248,0.42)]">
            <div className="relative w-full h-full rounded-full overflow-hidden border border-sky-200/45 bg-[#08090e] shadow-[inset_0_0_24px_rgba(0,0,0,0.85)]">
              <canvas
                ref={canvasRef}
                width={isCompactViewport ? 104 : 204}
                height={isCompactViewport ? 104 : 204}
                data-testid="microscope-canvas"
                className="w-[104px] h-[104px] sm:w-[204px] sm:h-[204px] block"
              />

              {/* Precision Optical Crosshair & Measurement Reticle */}
              <svg
                viewBox="0 0 204 204"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <circle
                  cx="102"
                  cy="102"
                  r="76"
                  fill="none"
                  stroke="rgba(186, 230, 253, 0.22)"
                  strokeWidth="1"
                  strokeDasharray="2 4"
                />
                <circle
                  cx="102"
                  cy="102"
                  r="26"
                  fill="none"
                  stroke="rgba(125, 211, 252, 0.36)"
                  strokeWidth="1"
                />
                <line
                  x1="102"
                  y1="14"
                  x2="102"
                  y2="84"
                  stroke="rgba(125, 211, 252, 0.30)"
                  strokeWidth="1"
                />
                <line
                  x1="102"
                  y1="120"
                  x2="102"
                  y2="190"
                  stroke="rgba(125, 211, 252, 0.30)"
                  strokeWidth="1"
                />
                <line
                  x1="14"
                  y1="102"
                  x2="84"
                  y2="102"
                  stroke="rgba(125, 211, 252, 0.30)"
                  strokeWidth="1"
                />
                <line
                  x1="120"
                  y1="102"
                  x2="190"
                  y2="102"
                  stroke="rgba(125, 211, 252, 0.30)"
                  strokeWidth="1"
                />
              </svg>

              {/* Calibrated 45%-Width Micrometer Scale Bar */}
              <div className="absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 w-full px-1.5 sm:px-2 pointer-events-none flex flex-col items-center">
                <div className="w-[45%] flex flex-col items-center" data-testid="microscope-scale-bar">
                  <div className="w-full h-[3px] border-x border-b border-sky-200/90 shadow-[0_1px_4px_rgba(0,0,0,0.85)]" />
                </div>
              </div>
            </div>
            {/* Scale Readout Pill Placed Below Circular Frame so Text Never Clips */}
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 pointer-events-none z-10">
              <span
                data-testid="microscope-scale"
                className="font-mono text-[8px] sm:text-[9px] text-sky-100 bg-[#080b12]/95 border border-sky-300/35 px-2 py-0.5 rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.65)] whitespace-nowrap"
              >
                {zoom}× · {scaleLabel}
              </span>
            </div>
          </div>

          {/* Live Hovered Erythrocyte Micro-Diagnostics */}
          <div
            data-testid="microscope-readout"
            className="min-w-0 flex-1 sm:mt-4 sm:pt-2 sm:border-t sm:border-white/[0.15] text-[11px]"
          >
            {hoveredCell ? (
              <div className="space-y-1 sm:space-y-1.5 xl:space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-white truncate">
                    {hoveredCell.stuck
                      ? 'Sel Sabit Tersangkut'
                      : hoveredCell.deformation >= SICKLED_THRESHOLD_PERCENT
                        ? 'Eritrosit Sabit (HbS)'
                        : 'Eritrosit Normal (HbA)'}
                  </span>
                  <span className="font-mono text-[10px] text-slate-300 shrink-0">
                    ID #{hoveredCell.id + 1}
                  </span>
                </div>
                <div className="glass-well grid grid-cols-2 divide-x divide-white/[0.14] rounded-xl py-1 sm:py-1.5 xl:py-2">
                  <div className="px-2 sm:px-2.5">
                    <div className="text-[9px] text-slate-300">Deformasi</div>
                    <div className="font-mono text-xs sm:text-[13px] font-semibold text-rose-300 mt-0.5">
                      {hoveredCell.deformation}%
                    </div>
                  </div>
                  <div className="px-2 sm:px-2.5">
                    <div className="text-[9px] text-slate-300">Oksigen O₂</div>
                    <div className="font-mono text-xs sm:text-[13px] font-semibold text-emerald-300 mt-0.5">
                      {hoveredCell.oxygen}%
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-[10.5px] sm:text-[11px] text-slate-200/85 leading-snug sm:leading-relaxed">
                  Arahkan kursor atau sentuh sel darah merah pada viewport 3D untuk mengamati deformasi membran secara mendetail.
                </p>
                <div className="sm:hidden inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 border border-sky-300/25 px-2 py-0.5 font-mono text-[9.5px] text-sky-100">
                  <span>Skala Lensa</span>
                  <span>{zoom}× · {scaleLabel}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
});
