import React from 'react';
import { FlaskConical } from 'lucide-react';
import { BT_ORDER, BloodType } from '../../data/bloodSystem';
import { soundEngine } from '../../utils/soundEngine';

interface LabBloodTabProps {
  bloodType: BloodType;
  donorBloodType: BloodType | null;
  activeReagents: { antiA: boolean; antiB: boolean; antiD: boolean };
  onSelectBloodType: (bt: BloodType) => void;
  onToggleReagent: (key: 'antiA' | 'antiB' | 'antiD') => void;
  onRunForwardTypingTest: () => void;
  onClearSample: () => void;
}

export const LabBloodTab: React.FC<LabBloodTabProps> = ({
  bloodType,
  donorBloodType,
  activeReagents,
  onSelectBloodType,
  onToggleReagent,
  onRunForwardTypingTest,
  onClearSample,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-xs font-mono text-slate-400 mr-1">Darah:</span>
        {BT_ORDER.map((bt) => (
          <button
            key={bt}
            type="button"
            onClick={() => onSelectBloodType(bt)}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
              bloodType === bt
                ? 'bg-red-600 text-white shadow-sm scale-105'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            {bt}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            onToggleReagent('antiA');
            soundEngine.playDropSound(0);
          }}
          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
            activeReagents.antiA
              ? 'bg-sky-600 text-white border-sky-400'
              : 'bg-slate-900 text-sky-400 border-slate-800 hover:border-sky-500/50'
          }`}
        >
          {activeReagents.antiA ? '✓ Serum Anti-A' : '+ Serum Anti-A'}
        </button>

        <button
          type="button"
          onClick={() => {
            onToggleReagent('antiB');
            soundEngine.playDropSound(0);
          }}
          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
            activeReagents.antiB
              ? 'bg-amber-500 text-slate-950 border-amber-300'
              : 'bg-slate-900 text-amber-400 border-slate-800 hover:border-amber-500/50'
          }`}
        >
          {activeReagents.antiB ? '✓ Serum Anti-B' : '+ Serum Anti-B'}
        </button>

        <button
          type="button"
          onClick={() => {
            onToggleReagent('antiD');
            soundEngine.playDropSound(0);
          }}
          className={`reagent-d-chip px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
            activeReagents.antiD
              ? 'is-active bg-emerald-600 text-white border-emerald-400'
              : 'bg-slate-900 text-emerald-400 border-slate-800 hover:border-emerald-500/50'
          }`}
        >
          {activeReagents.antiD ? '✓ Serum Anti-D' : '+ Serum Anti-D'}
        </button>

        <button
          type="button"
          onClick={onRunForwardTypingTest}
          className="px-3 sm:px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-display font-bold tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" /> Uji Aglutinasi 3-Sumur
        </button>

        {(activeReagents.antiA || activeReagents.antiB || activeReagents.antiD || donorBloodType) && (
          <button
            type="button"
            onClick={onClearSample}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
          >
            Bersihkan
          </button>
        )}
      </div>
    </div>
  );
};
