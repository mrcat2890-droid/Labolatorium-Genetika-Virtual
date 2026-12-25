import React, { useMemo, useState } from 'react';
import { ArrowRight, Dna } from 'lucide-react';
import {
  HBB_MUTATION_PRESETS,
  HbbMutationResult,
  evaluateHbbCodonMutation,
} from '../../data/studyContent';

const BASES = ['A', 'T', 'G', 'C'] as const;

interface HbbMutationLabProps {
  onApplyMutation: (result: HbbMutationResult) => void;
  onOpenFullGenetics?: () => void;
}

export const HbbMutationLab: React.FC<HbbMutationLabProps> = ({
  onApplyMutation,
  onOpenFullGenetics,
}) => {
  const [codon, setCodon] = useState<string>('GAG');
  const [selectedPos, setSelectedPos] = useState<number>(1); // default middle base 'A' -> classic HbS c.20A>T

  const result = useMemo(() => evaluateHbbCodonMutation(codon), [codon]);

  const setBaseAt = (pos: number, base: string) => {
    const arr = codon.split('');
    arr[pos] = base;
    const next = arr.join('');
    setCodon(next);
    onApplyMutation(evaluateHbbCodonMutation(next));
  };

  const applyPreset = (coding: string) => {
    setCodon(coding);
    onApplyMutation(evaluateHbbCodonMutation(coding));
  };

  const toneBadgeClass =
    result.tone === 'rose'
      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
      : result.tone === 'amber'
        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
        : result.tone === 'sky'
          ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
          : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200';

  const activePresetClass =
    result.tone === 'rose'
      ? 'bg-rose-500/24 border-rose-400/60 text-rose-100'
      : result.tone === 'amber'
        ? 'bg-amber-500/22 border-amber-400/60 text-amber-100'
        : result.tone === 'sky'
          ? 'bg-sky-500/24 border-sky-400/60 text-sky-100'
          : 'bg-emerald-500/22 border-emerald-400/60 text-emerald-100';

  return (
    <div data-testid="hbb-mutation-lab" className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
      {/* Left: Interactive Codon Editor + Quick Variant Presets */}
      <div className="md:col-span-5 glass-well rounded-xl p-3 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-100">
            <Dna className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
            Kodon 6/7 Gen HBB
          </span>
          <span className="font-mono text-[9.5px] text-slate-300">
            Ref: GAG
          </span>
        </div>

        {/* 3 Clickable Nucleotide Slots */}
        <div className="flex items-center justify-center gap-2">
          {codon.split('').map((b, idx) => {
            const changed = b !== 'GAG'[idx];
            const active = selectedPos === idx;
            return (
              <button
                key={idx}
                type="button"
                data-codon-slot={idx}
                onClick={() => setSelectedPos(idx)}
                className={`w-12 h-11 rounded-xl font-mono text-lg font-bold border transition-all ${
                  active
                    ? 'border-sky-400 bg-sky-500/20 text-sky-100 scale-105'
                    : changed
                      ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                      : 'border-white/20 bg-white/10 text-slate-100'
                }`}
                aria-label={`Pilih basa ke-${idx + 1} (${b})`}
              >
                {b}
              </button>
            );
          })}
        </div>

        {/* Base Replacer Buttons */}
        <div className="grid grid-cols-4 gap-1.5">
          {BASES.map((b) => {
            const isCurrent = codon[selectedPos] === b;
            return (
              <button
                key={b}
                type="button"
                data-mutate-base={b}
                onClick={() => setBaseAt(selectedPos, b)}
                className={`min-h-[34px] rounded-lg font-mono text-xs font-bold border transition-colors ${
                  isCurrent
                    ? 'bg-sky-500/30 border-sky-400 text-sky-100'
                    : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
                }`}
              >
                {b}
              </button>
            );
          })}
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap gap-1">
          {HBB_MUTATION_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              data-hbb-preset={p.id}
              onClick={() => applyPreset(p.coding)}
              className={`px-2 py-1 rounded-full text-[10px] font-semibold border transition-colors whitespace-nowrap ${
                codon === p.coding
                  ? activePresetClass
                  : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
              }`}
              title={p.shortDesc}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Right: Transcription -> Translation -> Phenotype Impact */}
      <div className="md:col-span-7 glass-well rounded-xl p-3 flex flex-col justify-between gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${toneBadgeClass}`}>
            {result.mutationType}
          </span>
          <span className="font-mono text-[9.5px] text-slate-300">
            {result.hgvsLabel}
          </span>
        </div>

        {/* Central Dogma Mini Pipeline */}
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg px-2 py-1.5 bg-white/10 border border-white/15">
            <div className="text-[9px] text-slate-300">Coding / Template</div>
            <div className="font-mono text-[11px] font-bold text-slate-100 whitespace-nowrap">
              {result.codingDna} <span className="opacity-65">({result.templateDna})</span>
            </div>
          </div>
          <div className="rounded-lg px-2 py-1.5 bg-white/10 border border-white/15">
            <div className="text-[9px] text-slate-300">mRNA</div>
            <div className="font-mono text-xs font-bold text-sky-300">
              5&prime;-{result.mrnaCodon}-3&prime;
            </div>
          </div>
          <div className="rounded-lg px-2 py-1.5 bg-white/10 border border-white/15">
            <div className="text-[9px] text-slate-300">Asam Amino</div>
            <div className="font-mono text-xs font-bold text-amber-300">
              {result.aaShort}
            </div>
          </div>
        </div>

        <p className="text-[11.5px] leading-relaxed text-slate-100">
          {result.summary}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] text-slate-300">
            {result.clinicalNote}
          </span>
          {onOpenFullGenetics && (
            <button
              type="button"
              onClick={onOpenFullGenetics}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap"
            >
              <span>Sekuens Lengkap</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
