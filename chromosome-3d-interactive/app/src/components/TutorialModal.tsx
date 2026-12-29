import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { TUTORIAL_SLIDES } from '../data/chromosomeData';

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ open, onClose }) => {
  const [index, setIndex] = useState(0);
  if (!open) return null;

  const slide = TUTORIAL_SLIDES[index];
  const isFirst = index === 0;
  const isLast = index === TUTORIAL_SLIDES.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Anatomi Kromosom"
      onClick={onClose}
    >
      <div
        className="tutorial-card-surface w-full max-w-xl rounded-2xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-indigo-400/20">
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-indigo-500">
              Panduan Sitogenetika · ISCN 2020
            </span>
            <h2 className="text-base sm:text-lg font-bold mt-0.5">{slide.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="w-8 h-8 rounded-full flex items-center justify-center hud-card hover:opacity-80 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm leading-relaxed mt-3.5 hud-muted">{slide.lead}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          {slide.cards.map((card) => (
            <div key={card.title} className="hud-card rounded-xl p-3.5">
              <strong className="text-xs sm:text-sm font-bold block mb-1">{card.title}</strong>
              <p className="text-[11.5px] leading-relaxed hud-muted">{card.body}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 mt-5 pt-3 border-t border-indigo-400/20">
          <div className="flex items-center gap-1.5">
            {TUTORIAL_SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${s.id}`}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === index ? 'w-6 bg-indigo-500' : 'w-2 bg-slate-400/50'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setIndex((v) => Math.max(0, v - 1))}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold hud-card disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => (isLast ? onClose() : setIndex((v) => v + 1))}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1 cursor-pointer"
            >
              {isLast ? 'Selesai' : 'Lanjut'}
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
