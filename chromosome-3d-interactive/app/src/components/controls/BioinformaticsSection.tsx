import React, { useState } from 'react';
import { Database, ExternalLink, RefreshCw } from 'lucide-react';
import {
  CHROMATIN_PROTEINS,
  type LiveProteinAnnotation,
  fetchUniProtSummary,
  readCachedAnnotation,
} from '../../science/bioinformatics';

/**
 * Verified chromatin protein & structure catalog (mirrors DNA 3D BioinformaticsSection.tsx).
 * Zero external requests happen automatically — users click "Muat Live" on demand (24h TTL cache).
 */
export const BioinformaticsSection: React.FC = () => {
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

      {errorMsg && (
        <p className="text-[10px] text-amber-300 bg-amber-500/15 rounded-lg px-2 py-1">
          {errorMsg}
        </p>
      )}

      <div className="space-y-1.5">
        {CHROMATIN_PROTEINS.map((p) => {
          const live = annotations[p.uniprotId];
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
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[9.5px] hud-muted truncate">
                  {live
                    ? `${live.sequenceLength ?? '?'} aa · ${live.source === 'cache' ? 'cache' : 'live'}`
                    : p.reference}
                </span>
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
    </div>
  );
};
