import React from 'react';
import { Dna, Sparkles } from 'lucide-react';
import { AboGenotype, RhGenotype } from '../../data/bloodSystem';
import {
  ABO_GENOTYPE_OPTIONS,
  AboRhdMutationResult,
  RH_GENOTYPE_OPTIONS,
  evaluateAboRhdGenotype,
} from '../../data/studyContent';

interface AboMutationLabProps {
  aboGeno: AboGenotype;
  rhGeno: RhGenotype;
  onChangeGenotype: (res: AboRhdMutationResult) => void;
  onFocusEpitopes: () => void;
}

/**
 * Interactive mini-lab letting SMA students swap ABO (Iᴬ/Iᴮ/i) and RHD (DD/Dd/dd) alleles
 * and immediately observe the resulting glycosyltransferase, terminal sugar, and 3D epitopes.
 */
export const AboMutationLab: React.FC<AboMutationLabProps> = ({
  aboGeno,
  rhGeno,
  onChangeGenotype,
  onFocusEpitopes,
}) => {
  const result = evaluateAboRhdGenotype(aboGeno, rhGeno);

  const pickAbo = (next: AboGenotype) => {
    onChangeGenotype(evaluateAboRhdGenotype(next, rhGeno));
  };

  const pickRh = (next: RhGenotype) => {
    onChangeGenotype(evaluateAboRhdGenotype(aboGeno, next));
  };

  return (
    <div
      data-testid="abo-mutation-lab"
      className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-stretch"
    >
      {/* Left: Allele switches */}
      <div className="md:col-span-6 space-y-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
              <Dna className="w-3 h-3 text-sky-400" aria-hidden="true" />
              GEN ABO (Kromosom 9q34.2)
            </span>
            <span className="text-sky-300">{result.aboDisplay}</span>
          </div>
          <div className="grid grid-cols-6 gap-1">
            {ABO_GENOTYPE_OPTIONS.map((opt) => {
              const active = aboGeno === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-abo-geno={opt.id}
                  aria-pressed={active}
                  onClick={() => pickAbo(opt.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white border-sky-400'
                      : 'bg-slate-900/70 text-slate-300 border-slate-700/70 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono font-semibold text-slate-300 whitespace-nowrap">
              GEN RHD (1p36.11):
            </span>
            {RH_GENOTYPE_OPTIONS.map((opt) => {
              const active = rhGeno === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-rh-geno={opt.id}
                  aria-pressed={active}
                  onClick={() => pickRh(opt.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : 'bg-slate-900/70 text-slate-300 border-slate-700/70 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="mutation-focus-epitope"
            onClick={onFocusEpitopes}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10.5px] font-bold cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>Zoom Epitop 10.000×</span>
          </button>
        </div>
      </div>

      {/* Right: Enzyme -> Sugar -> Blood type readout */}
      <div className="md:col-span-6 hud-card rounded-xl px-3 py-2 flex flex-col justify-between gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-slate-200 leading-tight">
            {result.enzymeLabel}
          </div>
          <span
            data-testid="mutation-phenotype-badge"
            className="px-2 py-0.5 rounded-full font-mono text-[11px] font-bold bg-red-600/25 border border-red-400/45 text-red-200 whitespace-nowrap"
          >
            Fenotipe: {result.bloodType}
          </span>
        </div>

        <p className="text-[10.5px] leading-snug text-slate-300">
          {result.molecularNote}
        </p>

        <div className="flex flex-wrap items-center gap-1">
          {result.hgvsTags.map((tag) => (
            <span
              key={tag}
              className="px-1.5 py-0.5 rounded font-mono text-[9.5px] bg-white/10 border border-white/15 text-slate-300"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
