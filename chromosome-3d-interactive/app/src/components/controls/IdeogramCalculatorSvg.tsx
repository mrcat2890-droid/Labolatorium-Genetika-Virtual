import React, { useState } from 'react';
import {
  calculateArmRatio,
  calculateCentromereIndex,
  classifyLevanMorphology,
} from '../../data/chromosomeData';
import type { MorphologyId } from '../../types/chromosome';

interface IdeogramCalculatorSvgProps {
  onApplyPresetMorphology: (morph: MorphologyId) => void;
}

const LEVAN_ID: Record<string, { label: string; group: string; preset: MorphologyId }> = {
  metacentric: { label: 'Metasentris', group: 'Grup A / E / F (Chr 1, 3, 16, 19, 20)', preset: 'metacentric' },
  submetacentric: { label: 'Submetasentris', group: 'Grup B / C (Chr 2, 4, 5, 7, X)', preset: 'submetacentric' },
  subtelocentric: { label: 'Subtelosentris', group: 'Antara B/C dan D/G (CI 12,5–25,0%)', preset: 'submetacentric' },
  acrocentric: { label: 'Akrosentris', group: 'Grup D / G (Chr 13, 14, 15, 21, 22; Y tanpa NOR)', preset: 'acrocentric' },
  telocentric: { label: 'Telosentris', group: 'Tidak ada pada kromosom normal manusia', preset: 'acrocentric' },
};

/**
 * Interactive SVG ISCN 2020 Idiogram & Centromere Index Calculator (Levan et al. 1964).
 */
export const IdeogramCalculatorSvg: React.FC<IdeogramCalculatorSvgProps> = ({
  onApplyPresetMorphology,
}) => {
  const [pPercent, setPPercent] = useState(48);
  const pLen = pPercent;
  const qLen = 100 - pPercent;
  const ci = calculateCentromereIndex(pLen, qLen);
  const ratio = calculateArmRatio(pLen, qLen);
  const cls = classifyLevanMorphology(pLen, qLen);
  const meta = LEVAN_ID[cls];

  // SVG vertical geometry (height 156px; total arm bar 124px)
  const barTop = 18;
  const barTotal = 120;
  const pH = Math.max(8, (pPercent / 100) * barTotal);
  const cenY = barTop + pH;
  const qH = Math.max(8, barTotal - pH);
  const showNor = ci < 12.5;

  return (
    <div className="hud-card rounded-xl p-2.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-bold">Ideogram &amp; Kalkulator CI</span>
        <span className="font-mono-num text-[10px] font-bold text-indigo-400">
          {ci.toFixed(1)}%
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Stylized vertical ISCN ideogram */}
        <svg
          width="46"
          height="154"
          viewBox="0 0 46 154"
          role="img"
          aria-label={`Ideogram ${meta.label} CI ${ci.toFixed(1)} persen`}
          className="shrink-0"
        >
          {showNor && (
            <>
              <line x1="23" y1="7" x2="23" y2={barTop} stroke="#10b981" strokeWidth="2.5" />
              <circle cx="23" cy="6" r="4" fill="#34d399" />
            </>
          )}
          {/* p-arm */}
          <rect
            x="13"
            y={barTop}
            width="20"
            height={Math.max(4, pH - 2)}
            rx="8"
            fill="#56B4E9"
            stroke="#0284c7"
            strokeWidth="1"
          />
          {pH > 18 && (
            <rect x="13" y={barTop + pH * 0.35} width="20" height="5" fill="#1e293b" opacity="0.6" />
          )}
          {/* Centromere pinch */}
          <ellipse cx="23" cy={cenY} rx="7" ry="4" fill="#f59e0b" />
          {/* q-arm */}
          <rect
            x="13"
            y={cenY + 2}
            width="20"
            height={Math.max(4, qH - 2)}
            rx="8"
            fill="#3b82f6"
            stroke="#1d4ed8"
            strokeWidth="1"
          />
          {qH > 28 && (
            <>
              <rect x="13" y={cenY + qH * 0.25} width="20" height="7" fill="#0f172a" opacity="0.6" />
              <rect x="13" y={cenY + qH * 0.62} width="20" height="9" fill="#0f172a" opacity="0.6" />
            </>
          )}
          <text x="38" y={barTop + pH / 2 + 3} fontSize="8" fill="#cbd5e1" fontFamily="monospace">
            p
          </text>
          <text x="38" y={cenY + qH / 2 + 4} fontSize="8" fill="#cbd5e1" fontFamily="monospace">
            q
          </text>
        </svg>

        <div className="min-w-0 flex-1 space-y-1.5 text-[10px]">
          <div>
            <strong className="text-[11px] block">{meta.label}</strong>
            <span className="hud-muted block leading-snug">{meta.group}</span>
          </div>
          <div className="font-mono-num flex justify-between">
            <span className="hud-muted">Rasio q/p:</span>
            <strong>{ratio.toFixed(2)}</strong>
          </div>
          <label className="block hud-muted" htmlFor="ci-slider">
            Lengan p: <strong className="font-mono-num">{pPercent}%</strong>
          </label>
          <input
            id="ci-slider"
            type="range"
            min={8}
            max={50}
            step={1}
            value={pPercent}
            onChange={(e) => setPPercent(Number(e.target.value))}
            className="w-full accent-indigo-500 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => onApplyPresetMorphology(meta.preset)}
            className="w-full py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] cursor-pointer"
          >
            Terapkan Preset 3D
          </button>
        </div>
      </div>
    </div>
  );
};
