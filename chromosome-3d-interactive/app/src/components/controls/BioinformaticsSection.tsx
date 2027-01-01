import React, { useState } from 'react';
import { Crosshair, Database, ExternalLink, RefreshCw } from 'lucide-react';
import {
  MORPHOLOGY_CONFIGS,
  calculateArmRatio,
  calculateCentromereIndex,
} from '../../data/chromosomeData';
import {
  CHROMATIN_PROTEINS,
  type LiveProteinAnnotation,
  fetchUniProtSummary,
  readCachedAnnotation,
} from '../../science/bioinformatics';
import type { RenderPipelineTier } from '../../three/renderTierConfig';
import type { ChromosomePartId, MorphologyId } from '../../types/chromosome';
import { NucleosomePreviewCard } from './NucleosomePreviewCard';

interface BioinformaticsSectionProps {
  morphology: MorphologyId;
  activePipeline?: RenderPipelineTier;
  colorblindMode?: boolean;
  onFocusPart?: (partId: ChromosomePartId) => void;
  onLoadNucleosome?: () => Promise<boolean>;
  onRenderNucleosome?: (canvas: HTMLCanvasElement, yawRad: number, pitchRad: number) => boolean;
}

const PROTEIN_FOCUS_PART: Record<string, ChromosomePartId> = {
  cenpa: 'centromere',
  terf2: 'telomere',
  smc2: 'parm',
  ncp: 'bands',
};

/**
 * Verified chromatin protein & structure catalog (1:1 parity with DNA 3D BioinformaticsSection.tsx):
 * Stacked p/q/G+ proportion bar, KPI chips, on-demand UniProt/PDB TTL 24h client,
 * and direct "Fokus 3D" links into ChromosomeScene.
 */
export const BioinformaticsSection: React.FC<BioinformaticsSectionProps> = ({
  morphology,
  activePipeline = 'three_procedural',
  colorblindMode = false,
  onFocusPart,
  onLoadNucleosome,
  onRenderNucleosome,
}) => {
  const [annotations, setAnnotations] = useState<Record<string, LiveProteinAnnotation>>(() => {
    const init: Record<string, LiveProteinAnnotation> = {};
    for (const p of CHROMATIN_PROTEINS) {
      const c = readCachedAnnotation(p.uniprotId);
      if (c) init[p.uniprotId] = c;
    }
    return init;
  });
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const morph = MORPHOLOGY_CONFIGS[morphology];
  const ci = calculateCentromereIndex(morph.pLength, morph.qLength);
  const ratio = calculateArmRatio(morph.pLength, morph.qLength);
  const allBands = [...morph.pBands, ...morph.qBands];
  const gPosSpan = allBands
    .filter((b) => b.stain !== 'gneg')
    .reduce((acc, b) => acc + Math.max(0, b.tEnd - b.tStart), 0);
  // Both arms span [0, 1] each (total normalized length = 2.0)
  const gPosPct = Math.min(100, Math.round((gPosSpan / 2.0) * 100));

  const handleLoad = async (uniprotId: string) => {
    setLoadingId(uniprotId);
    setErrorMsg(null);
    try {
      const res = await fetchUniProtSummary(uniprotId);
      setAnnotations((prev) => ({ ...prev, [uniprotId]: res }));
    } catch {
      setErrorMsg(`Tidak dapat memuat ${uniprotId} (offline atau dibatasi).`);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-bold uppercase tracking-wider hud-muted flex items-center gap-1">
          <Database className="w-3 h-3" /> Bioinformatika (TTL 24j)
        </span>
      </div>

      {/* Stacked p / q Arm Proportion Bar + Cytogenetic KPIs */}
      <div className="hud-card rounded-xl p-2 space-y-1.5">
        <div
          className="h-2.5 w-full rounded-full overflow-hidden flex"
          aria-label={`Proporsi lengan p ${ci.toFixed(0)}% dan lengan q ${(100 - ci).toFixed(0)}%`}
        >
          <div className="bg-indigo-500" style={{ width: `${ci}%` }} title={`Lengan p: ${ci.toFixed(1)}%`} />
          <div className="bg-violet-400" style={{ width: `${100 - ci}%` }} title={`Lengan q: ${(100 - ci).toFixed(1)}%`} />
        </div>
        <div className="grid grid-cols-3 gap-1 text-center text-[9.5px] font-mono-num">
          <div>
            <span className="block hud-muted">CI (p)</span>
            <strong className="text-indigo-300">{ci.toFixed(1)}%</strong>
          </div>
          <div>
            <span className="block hud-muted">q / p</span>
            <strong>{ratio.toFixed(2)}</strong>
          </div>
          <div>
            <span className="block hud-muted">Pita G+</span>
            <strong className="text-sky-300">{gPosPct}%</strong>
          </div>
        </div>
      </div>

      {errorMsg && (
        <p className="text-[10px] text-amber-300 bg-amber-500/15 rounded-lg px-2 py-1">
          {errorMsg}
        </p>
      )}

      <div className="space-y-1.5">
        {CHROMATIN_PROTEINS.map((p) => {
          const live = annotations[p.uniprotId];
          const focusTarget = PROTEIN_FOCUS_PART[p.id];
          return (
            <div key={p.id} className="hud-card rounded-xl p-2 text-[10.5px] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[11px]">{p.symbol}</strong>
                <div className="flex items-center gap-1 font-mono-num text-[9.5px]">
                  <a
                    href={p.uniprotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-400 hover:underline flex items-center gap-0.5"
                  >
                    {p.uniprotId} <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  {p.pdbId && p.pdbUrl && (
                    <a
                      href={p.pdbUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:underline"
                    >
                      PDB:{p.pdbId}
                    </a>
                  )}
                </div>
              </div>
              <p className="text-[10px] hud-muted leading-snug">{p.role}</p>
              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                <span className="text-[9.5px] hud-muted truncate flex-1">
                  {live
                    ? `${live.sequenceLength ?? '?'} aa · ${live.source === 'cache' ? 'cache' : 'live'}`
                    : p.reference}
                </span>
                {onFocusPart && focusTarget && (
                  <button
                    type="button"
                    onClick={() => onFocusPart(focusTarget)}
                    className="px-1.5 py-0.5 rounded-md bg-slate-700/80 hover:bg-indigo-600/80 text-white text-[9px] font-bold flex items-center gap-0.5 cursor-pointer shrink-0"
                    title={`Fokus 3D ke lokasi ${p.symbol}`}
                  >
                    <Crosshair className="w-2.5 h-2.5" /> 3D
                  </button>
                )}
                <button
                  type="button"
                  disabled={loadingId === p.uniprotId}
                  onClick={() => handleLoad(p.uniprotId)}
                  className="px-1.5 py-0.5 rounded-md bg-indigo-600/80 hover:bg-indigo-500 text-white text-[9.5px] font-bold flex items-center gap-0.5 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-2.5 h-2.5 ${loadingId === p.uniprotId ? 'animate-spin' : ''}`} />
                  {live ? 'Perbarui' : 'Muat'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <NucleosomePreviewCard
        activePipeline={activePipeline}
        colorblindMode={colorblindMode}
        onLoadNucleosome={onLoadNucleosome}
        onRenderNucleosome={onRenderNucleosome}
      />
    </div>
  );
};
