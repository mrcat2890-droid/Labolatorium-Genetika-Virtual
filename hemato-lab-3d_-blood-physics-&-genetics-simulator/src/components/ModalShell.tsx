import React, { createContext, useContext, useEffect, useState } from 'react';
import { X, Minus, Maximize2, Smartphone, Monitor, Minimize2 } from 'lucide-react';

export type ModalDensityMode = 'minimal' | 'standard' | 'minimized';

interface ModalLayoutContextValue {
  density: ModalDensityMode;
  isMobileViewport: boolean;
  isCompactView: boolean;
}

const ModalLayoutContext = createContext<ModalLayoutContextValue>({
  density: 'standard',
  isMobileViewport: false,
  isCompactView: false
});

export const useModalLayout = () => useContext(ModalLayoutContext);

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  subHeader?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Adaptive Multi-Device Grid Modal Shell:
 * - Mobile (< 768px): Automatically defaults to 'minimal' mode (`max-h-[34vh]`, compact padding & segmented view)
 *   so 3D blood cell illustrations and animations remain 100% clear in the center/lower viewport.
 * - Tablet & Desktop (>= 768px): Docked sleek right-side inspector (`w-[360px] md:w-[390px] xl:w-[420px]`,
 *   `max-h-[min(66vh,510px)]`) paired with Three.js `camera.setViewOffset` so the 3D scene is framed
 *   to the left of the modal and never covered.
 */
export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  badge,
  subHeader,
  footer,
  maxWidthClass = 'md:w-[390px] xl:w-[430px]',
  children
}) => {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [density, setDensity] = useState<ModalDensityMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'minimal' : 'standard'
  );

  // Automatically adapt modal density & ratio when viewport resizes across mobile/desktop breakpoints
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobileViewport((prevMobile) => {
        if (prevMobile !== mobile) {
          setDensity(mobile ? 'minimal' : 'standard');
        }
        return mobile;
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (!isOpen) return null;

  const isMinimized = density === 'minimized';
  const isCompactView = density === 'minimal' || isMobileViewport;

  // Adaptive height & aspect ratio classes per device and density mode
  const sizeAndRatioClasses = isMinimized
    ? 'grid grid-rows-[auto] max-w-[320px] sm:max-w-[360px]'
    : density === 'minimal'
    ? 'grid grid-rows-[auto_auto_minmax(0,1fr)_auto] max-h-[min(35vh,290px)] sm:max-h-[min(46vh,360px)] w-full max-w-[94vw] sm:w-[350px] md:w-[370px]'
    : `grid grid-rows-[auto_auto_minmax(0,1fr)_auto] max-h-[min(48vh,380px)] sm:max-h-[min(64vh,490px)] lg:max-h-[min(68vh,520px)] w-full max-w-[95vw] ${maxWidthClass}`;

  return (
    <ModalLayoutContext.Provider value={{ density, isMobileViewport, isCompactView }}>
      <div className="fixed inset-x-2 top-12 bottom-20 z-40 pointer-events-none flex justify-end items-start md:inset-x-4 md:top-13">
        <section
          role="dialog"
          aria-modal="false"
          aria-label={title}
          className={`hud-surface rounded-2xl pointer-events-auto shadow-2xl border border-slate-700/80 overflow-hidden transition-all duration-200 ${sizeAndRatioClasses}`}
        >
          {/* Row 1: Compact Adaptive Grid Header */}
          <header className="grid grid-cols-[1fr_auto] items-center gap-1.5 px-3 py-1.5 sm:py-2 border-b border-slate-800 bg-[#12090e]">
            <div className="flex items-center gap-1.5 min-w-0">
              {icon && <div className="shrink-0">{icon}</div>}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-[11px] sm:text-xs font-display font-bold text-white tracking-wide truncate">
                    {title}
                  </h2>
                  {badge && <div className="shrink-0">{badge}</div>}
                </div>
                {!isMinimized && subtitle && (
                  <p className="text-[9px] sm:text-[10px] font-mono text-slate-400 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Adaptive Ratio & Density Controls: Minimalis | Standar | Minimize | Close */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() =>
                  setDensity((d) => (d === 'minimal' ? 'standard' : 'minimal'))
                }
                title={
                  density === 'minimal'
                    ? 'Beralih ke Rasio Detail (Desktop/Lengkap)'
                    : 'Beralih ke Rasio Minimalis (Hemat Ruang 3D)'
                }
                className={`px-1.5 py-1 rounded text-[9px] font-mono font-bold flex items-center gap-1 transition-colors cursor-pointer border ${
                  density === 'minimal'
                    ? 'bg-sky-600/30 text-sky-300 border-sky-500/40'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                {density === 'minimal' ? (
                  <>
                    <Smartphone className="w-2.5 h-2.5" /> Minimalis
                  </>
                ) : (
                  <>
                    <Monitor className="w-2.5 h-2.5" /> Detail
                  </>
                )}
              </button>

              <button
                onClick={() =>
                  setDensity((d) =>
                    d === 'minimized' ? (isMobileViewport ? 'minimal' : 'standard') : 'minimized'
                  )
                }
                title={isMinimized ? 'Perluas Panel' : 'Lipat ke Judul'}
                className="p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              >
                {isMinimized ? (
                  <Maximize2 className="w-3 h-3" />
                ) : density === 'minimal' ? (
                  <Minus className="w-3 h-3" />
                ) : (
                  <Minimize2 className="w-3 h-3" />
                )}
              </button>

              <button
                onClick={onClose}
                title="Tutup [Esc]"
                className="p-1 rounded-lg bg-slate-800/80 hover:bg-red-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </header>

          {/* Row 2: Optional Sticky Sub-Header / Filter Grid Bar */}
          {!isMinimized && (
            <div className="bg-[#0d070a] border-b border-slate-800/80">
              {subHeader ? <div className="px-2.5 py-1.5">{subHeader}</div> : null}
            </div>
          )}

          {/* Row 3: Scrollable Content Body (`minmax(0, 1fr)` + `overflow-y-auto overscroll-contain`) */}
          {!isMinimized && (
            <div className="p-2.5 overflow-y-auto overscroll-contain min-h-0">
              <div className="grid grid-cols-12 gap-2">{children}</div>
            </div>
          )}

          {/* Row 4: Optional Compact Pinned Footer */}
          {!isMinimized && (
            <div className="bg-[#12090e] border-t border-slate-800/80">
              {footer ? <div className="px-3 py-1.5">{footer}</div> : null}
            </div>
          )}
        </section>
      </div>
    </ModalLayoutContext.Provider>
  );
};

/**
 * Bounded Scrollable Content Box for longer text blocks, clinical explanations, or tables
 * inside a grid cell so text never blows out vertical modal height.
 */
export const ScrollableContentBox: React.FC<{
  maxHeightClass?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ maxHeightClass = 'max-h-24', className = '', children }) => (
  <div
    className={`${maxHeightClass} overflow-y-auto overscroll-contain pr-1.5 ${className}`}
  >
    {children}
  </div>
);
