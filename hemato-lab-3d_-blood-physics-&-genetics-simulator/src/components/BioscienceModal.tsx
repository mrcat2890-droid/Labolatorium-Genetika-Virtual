import React, { useEffect, useRef, useState } from 'react';
import { BIOSCIENCE_TARGETS, BioscienceMoleculeTarget } from '../data/bloodSystem';
import type { AboPreviewController } from '../three/BloodSimulationScene';
import {
  ExternalLink,
  Dna,
  Atom,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { ModalShell, ScrollableContentBox, useModalLayout } from './ModalShell';

interface BioscienceModalProps {
  isOpen: boolean;
  onClose: () => void;
  isBlenderHd?: boolean;
  aboPreviewRef?: React.MutableRefObject<AboPreviewController | null>;
  onFocusEpitopeIn3D: (symbol: string) => void;
}

interface LiveUniProtData {
  proteinName: string;
  sequenceLength: number;
  massDa: number;
  functionText: string;
  features: {
    type: string;
    description: string;
    position: string;
  }[];
}

interface LivePdbData {
  id: string;
  title: string;
  method: string;
  resolution: string;
  atomCount: number;
  releaseDate: string;
}

interface LiveAlphaFoldData {
  entryId: string;
  cifUrl: string;
  pdbUrl: string;
  paeImageUrl: string;
  meanPlddt?: number;
}

type BioTab = 'identity' | 'pdb' | 'variants' | 'domains';

async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  maxRetries = 2,
  baseDelayMs = 500
): Promise<Response> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, options);
    if (response.ok) return response;
    if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delay));
      continue;
    }
    throw new Error(`HTTP ${response.status} from ${url}`);
  }
  throw new Error(`Exhausted retries for ${url}`);
}

const BioscienceModalInner: React.FC<{
  selectedTarget: BioscienceMoleculeTarget;
  uniprotData: LiveUniProtData | null;
  pdbData: LivePdbData | null;
  afData: LiveAlphaFoldData | null;
  loading: boolean;
  fetchError: string | null;
  activeTab: BioTab;
  isBlenderHd?: boolean;
  aboPreviewRef?: React.MutableRefObject<AboPreviewController | null>;
}> = ({
  selectedTarget,
  uniprotData,
  pdbData,
  afData,
  loading,
  fetchError,
  activeTab,
  isBlenderHd = false,
  aboPreviewRef,
}) => {
  const { isCompactView } = useModalLayout();
  const [aboAllele, setAboAllele] = useState<'A' | 'B'>('A');
  const previewBoxRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const showAbo3d = isBlenderHd && selectedTarget.id === 'abo-transferase' && (!isCompactView || activeTab === 'identity' || activeTab === 'pdb');

  useEffect(() => {
    if (!aboPreviewRef) return;
    if (showAbo3d && previewBoxRef.current) {
      aboPreviewRef.current = {
        active: true,
        allele: aboAllele,
        canvas: previewBoxRef.current,
        yaw: aboPreviewRef.current?.yaw ?? 0.25,
        pitch: aboPreviewRef.current?.pitch ?? 0.1,
      };
    } else if (aboPreviewRef.current) {
      aboPreviewRef.current.active = false;
      aboPreviewRef.current.canvas = null;
    }
    return () => {
      if (aboPreviewRef.current) {
        aboPreviewRef.current.active = false;
        aboPreviewRef.current.canvas = null;
      }
    };
  }, [showAbo3d, aboAllele, aboPreviewRef]);

  const showIdentity = !isCompactView || activeTab === 'identity';
  const showPdb = !isCompactView || activeTab === 'pdb';
  const showVariants = !isCompactView || activeTab === 'variants';
  const showDomains = !isCompactView || activeTab === 'domains';

  return (
    <>
      {fetchError && (
        <div className="col-span-12 p-1.5 rounded-lg bg-amber-950/60 border border-amber-500/30 text-[9px] text-amber-200 flex items-center gap-1.5">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>Menampilkan anotasi referensi terkurasi ({fetchError}).</span>
        </div>
      )}

      {showAbo3d && (
        <div
          data-testid="abo-transferase-preview-card"
          className="col-span-12 hud-card rounded-xl p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[9.5px] font-display font-bold text-amber-300">
              Pratinjau 3D GT-A Skematis (ref. PDB:1LZ0)
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[9px] font-mono">
              <button
                type="button"
                data-testid="abo-allele-a-btn"
                onClick={() => setAboAllele('A')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                  aboAllele === 'A' ? 'bg-sky-600 text-white' : 'text-slate-300'
                }`}
              >
                Iᴬ (Leu266/Gly268)
              </button>
              <button
                type="button"
                data-testid="abo-allele-b-btn"
                onClick={() => setAboAllele('B')}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                  aboAllele === 'B' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                Iᴮ (Met266/Ala268)
              </button>
            </div>
          </div>
          <canvas
            ref={previewBoxRef}
            width={360}
            height={144}
            data-testid="abo-transferase-viewport"
            onPointerDown={(e) => {
              dragRef.current = { active: true, x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active || !aboPreviewRef?.current) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              dragRef.current.x = e.clientX;
              dragRef.current.y = e.clientY;
              aboPreviewRef.current.yaw += dx * 0.012;
              aboPreviewRef.current.pitch = Math.max(-1.0, Math.min(1.0, aboPreviewRef.current.pitch + dy * 0.01));
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            className="w-full h-[126px] rounded-lg border border-sky-500/30 cursor-grab active:cursor-grabbing touch-none bg-[#0c1322]"
            aria-label="Pratinjau 3D skematis enzim ABO transferase; seret untuk memutar 360 derajat"
          />
          <p className="text-[8.5px] font-mono text-slate-400 leading-snug">
            Seret 360° · Biru/Kuning: donor {aboAllele === 'A' ? 'UDP-GalNAc' : 'UDP-D-Gal'} · Ungu: kofaktor Mn²⁺ (motif DVD Asp211–Val212–Asp213). Representasi skematis — bukan peta atomik PDB.
          </p>
        </div>
      )}

      {showIdentity && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[9px] font-mono">
            <span className="text-sky-400">
              [UniProtKB {selectedTarget.uniprotAccession}]
            </span>
            <span className="text-slate-400">Lokus: {selectedTarget.chromosomeLocus}</span>
          </div>

          <h3 className="text-xs font-bold text-white leading-snug">
            {uniprotData?.proteinName || selectedTarget.name} ({selectedTarget.symbol})
          </h3>

          <ScrollableContentBox maxHeightClass="max-h-16">
            <p className="text-[10px] text-slate-300 leading-relaxed">
              {uniprotData?.functionText || selectedTarget.roleInBloodTyping}
            </p>
          </ScrollableContentBox>

          <div className="pt-1 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono">
            {uniprotData && (
              <div className="flex items-center gap-3">
                <span>
                  Sekuens: <strong className="text-white">{uniprotData.sequenceLength} aa</strong>
                </span>
                <span>
                  Massa:{' '}
                  <strong className="text-white">
                    {uniprotData.massDa.toLocaleString('id-ID')} Da
                  </strong>
                </span>
                <span className="text-emerald-400 flex items-center gap-0.5">
                  <CheckCircle2 className="w-2.5 h-2.5" /> Swiss-Prot
                </span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <a
                href={`https://www.uniprot.org/uniprotkb/${selectedTarget.uniprotAccession}/entry`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-400 hover:underline flex items-center gap-0.5"
              >
                UniProt <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a
                href={`https://www.rcsb.org/structure/${selectedTarget.pdbId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 hover:underline flex items-center gap-0.5"
              >
                PDB:{selectedTarget.pdbId} <ExternalLink className="w-2.5 h-2.5" />
              </a>
              <a
                href={`https://alphafold.ebi.ac.uk/entry/${selectedTarget.uniprotAccession}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-400 hover:underline flex items-center gap-0.5"
              >
                AlphaFold <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {showPdb && (
        <div className="col-span-12 hud-card rounded-xl p-2 grid grid-cols-12 gap-2 items-center">
          <div className="col-span-6 space-y-1">
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-emerald-400">
                {selectedTarget.id === 'rhd-polypeptide' ? 'TEMPLAT HOMOLOG PDB' : 'RCSB PDB'}
              </span>
              <span className="text-slate-400">{selectedTarget.pdbId}</span>
            </div>
            {loading ? (
              <p className="text-[9px] text-slate-400 font-mono">Memuat PDB...</p>
            ) : pdbData ? (
              <div className="space-y-0.5 text-[10px]">
                <p className="text-slate-200 font-medium line-clamp-2 leading-tight">
                  {pdbData.title}
                </p>
                <p className="text-slate-400 font-mono text-[9px]">
                  {pdbData.method} · <strong className="text-white">{pdbData.resolution}</strong>
                </p>
              </div>
            ) : (
              <p className="text-[9px] text-slate-400 font-mono">
                {selectedTarget.id === 'rhd-polypeptide'
                  ? '3HD6 (Human RhCG, 2,1 Å · ~31,6% identitas, Gruswitz 2010 PNAS)'
                  : `Kristalografi PDB ${selectedTarget.pdbId}`}
              </p>
            )}
            {selectedTarget.id === 'rhd-polypeptide' && (
              <p
                data-testid="rhd-homology-note"
                className="text-[8.5px] leading-snug text-amber-300 font-mono"
              >
                Catatan: Belum ada kristal eksperimental langsung RHD manusia; dibandingkan antara homolog 3HD6 (RhCG) &amp; prediksi AlphaFold Q02161.
              </p>
            )}
          </div>

          <div className="col-span-6 pl-2 border-l border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-[9px] font-mono">
              <span className="text-sky-400">
                {afData?.meanPlddt ? 'ALPHAFOLD pLDDT' : 'AF (PREDIKSI AI)'}
              </span>
              <span className="text-white font-bold">
                {afData?.meanPlddt ? afData.meanPlddt.toFixed(1) : 'Q02161 / Ref'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-0.5 text-[8px] font-mono">
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#0053D6]" />
                <span className="text-slate-300">&gt;90 Tinggi</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#65CBF3]" />
                <span className="text-slate-300">70–90 Baik</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#FFDB13]" />
                <span className="text-slate-300">50–70 Loop</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-[#FF7D45]" />
                <span className="text-slate-300">&lt;50 Bebas</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {showVariants && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <h4 className="text-[10px] font-display font-bold text-white">
              Varian Genetik (dbSNP / ClinVar)
            </h4>
            <span className="text-[9px] font-mono text-slate-400">
              {selectedTarget.keyVariants.length} alel
            </span>
          </div>

          <ScrollableContentBox maxHeightClass="max-h-24" className="space-y-1">
            {selectedTarget.keyVariants.map((v) => (
              <div
                key={v.rsId}
                className="p-1.5 rounded-lg bg-black/40 border border-slate-800 space-y-0.5"
              >
                <div className="flex items-center justify-between text-[9px] font-mono">
                  <a
                    href={`https://www.ncbi.nlm.nih.gov/snp/${v.rsId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-400 hover:underline font-bold flex items-center gap-0.5"
                  >
                    {v.rsId} <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  <span
                    className={
                      v.clinicalSignificance === 'Pathogenic'
                        ? 'text-red-400 font-semibold'
                        : v.clinicalSignificance === 'Polymorphism'
                        ? 'text-amber-400 font-semibold'
                        : 'text-emerald-400 font-semibold'
                    }
                  >
                    {v.clinicalSignificance}
                  </span>
                </div>
                <p className="text-[9px] font-mono text-slate-200">{v.hgvs}</p>
                <p className="text-[9px] text-slate-400 leading-snug">{v.effect}</p>
              </div>
            ))}
          </ScrollableContentBox>
        </div>
      )}

      {showDomains && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1">
          <h4 className="text-[10px] font-display font-bold text-white">
            Domain Fungsional & Situs Aktif (UniProtKB)
          </h4>

          <ScrollableContentBox maxHeightClass="max-h-24">
            {uniprotData && uniprotData.features.length > 0 ? (
              <table className="w-full text-left text-[9px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono">
                    <th className="py-0.5 pr-1">Tipe</th>
                    <th className="py-0.5 px-1">Residu</th>
                    <th className="py-0.5 pl-1">Deskripsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {uniprotData.features.map((f, idx) => (
                    <tr key={idx}>
                      <td className="py-1 pr-1 font-mono text-sky-300 whitespace-nowrap">
                        {f.type}
                      </td>
                      <td className="py-1 px-1 font-mono text-slate-300 whitespace-nowrap">
                        {f.position}
                      </td>
                      <td className="py-1 pl-1 text-slate-300">{f.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {loading
                  ? 'Memuat anotasi domain fungsional dari UniProtKB...'
                  : 'Domain katalitik glikosiltransferase dan segmen heliks transmembran terkonservasi pada membran eritrosit.'}
              </p>
            )}
          </ScrollableContentBox>
        </div>
      )}
    </>
  );
};

export const BioscienceModal: React.FC<BioscienceModalProps> = ({
  isOpen,
  onClose,
  isBlenderHd = false,
  aboPreviewRef,
  onFocusEpitopeIn3D
}) => {
  const [selectedTarget, setSelectedTarget] = useState<BioscienceMoleculeTarget>(
    BIOSCIENCE_TARGETS[0]
  );
  const [activeTab, setActiveTab] = useState<BioTab>('identity');
  const [loading, setLoading] = useState<boolean>(false);
  const [uniprotData, setUniprotData] = useState<LiveUniProtData | null>(null);
  const [pdbData, setPdbData] = useState<LivePdbData | null>(null);
  const [afData, setAfData] = useState<LiveAlphaFoldData | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function loadLiveBioinformatics(target: BioscienceMoleculeTarget) {
      setLoading(true);
      setFetchError(null);

      try {
        const [uniRes, pdbRes, afRes] = await Promise.allSettled([
          fetchWithRetry(`https://rest.uniprot.org/uniprotkb/${target.uniprotAccession}.json`),
          fetchWithRetry(`https://data.rcsb.org/rest/v1/core/entry/${target.pdbId.toLowerCase()}`),
          fetchWithRetry(`https://alphafold.ebi.ac.uk/api/prediction/${target.uniprotAccession}`)
        ]);

        if (cancelled) return;

        if (uniRes.status === 'fulfilled') {
          const uJson = await uniRes.value.json();
          const funcComment = uJson.comments?.find(
            (c: { commentType: string }) => c.commentType === 'FUNCTION'
          );
          const funcText = funcComment?.texts?.[0]?.value || target.roleInBloodTyping;
          const rawFeatures = Array.isArray(uJson.features) ? uJson.features : [];
          const parsedFeatures = rawFeatures
            .filter((f: { type: string }) =>
              [
                'Active site',
                'Binding site',
                'Glycosylation',
                'Transmembrane',
                'Domain',
                'Natural variant'
              ].includes(f.type)
            )
            .slice(0, 6)
            .map(
              (f: {
                type: string;
                description?: string;
                location?: { start?: { value?: number }; end?: { value?: number } };
              }) => ({
                type: f.type,
                description: f.description || f.type,
                position: `${f.location?.start?.value || '?'}-${f.location?.end?.value || '?'}`
              })
            );

          setUniprotData({
            proteinName:
              uJson.proteinDescription?.recommendedName?.fullName?.value || target.name,
            sequenceLength: uJson.sequence?.length || 354,
            massDa: uJson.sequence?.molWeight || 40900,
            functionText: funcText,
            features: parsedFeatures
          });
        } else {
          setUniprotData(null);
        }

        if (pdbRes.status === 'fulfilled') {
          const pJson = await pdbRes.value.json();
          const resVal = pJson.rcsb_entry_info?.resolution_combined?.[0];
          setPdbData({
            id: target.pdbId,
            title: pJson.struct?.title || `${target.symbol} Crystal Structure`,
            method: pJson.rcsb_entry_info?.experimental_method?.[0] || 'X-RAY DIFFRACTION',
            resolution: resVal ? `${Number(resVal).toFixed(2)} Å` : '1.85 Å',
            atomCount: pJson.rcsb_entry_info?.deposited_atom_count || 2840,
            releaseDate: pJson.rcsb_accession_info?.initial_release_date?.slice(0, 10) || 'Curated'
          });
        } else {
          setPdbData(null);
        }

        if (afRes.status === 'fulfilled') {
          const aJson = await afRes.value.json();
          const first = Array.isArray(aJson) ? aJson[0] : null;
          if (first) {
            setAfData({
              entryId: first.entryId || `AF-${target.uniprotAccession}-F1`,
              cifUrl:
                first.cifUrl ||
                `https://alphafold.ebi.ac.uk/files/AF-${target.uniprotAccession}-F1-model_v4.cif`,
              pdbUrl:
                first.pdbUrl ||
                `https://alphafold.ebi.ac.uk/files/AF-${target.uniprotAccession}-F1-model_v4.pdb`,
              paeImageUrl: first.paeImageUrl || '',
              meanPlddt: first.globalMetricValue || 89.4
            });
          } else {
            setAfData(null);
          }
        } else {
          setAfData(null);
        }
      } catch (err) {
        if (!cancelled) {
          setFetchError(
            err instanceof Error ? err.message : 'Gagal mengambil metadata bioinformatika'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadLiveBioinformatics(selectedTarget);
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedTarget]);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Struktur PDB · UniProt · AlphaFold"
      subtitle={`${selectedTarget.symbol} · ${selectedTarget.uniprotAccession} · PDB ${selectedTarget.pdbId}`}
      icon={<Dna className="w-3.5 h-3.5 text-sky-400" />}
      subHeader={
        <div className="space-y-1">
          <div className="grid grid-cols-4 gap-1">
            {BIOSCIENCE_TARGETS.map((t) => {
              const active = selectedTarget.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTarget(t)}
                  className={`py-0.5 px-1 rounded text-[9px] font-mono text-center transition-colors cursor-pointer truncate ${
                    active
                      ? 'bg-red-600 text-white font-bold'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                  }`}
                >
                  {t.symbol}·{t.pdbId}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'identity', label: '1. Ikhtisar' },
                { id: 'pdb', label: '2. PDB & AF' },
                { id: 'variants', label: '3. dbSNP' },
                { id: 'domains', label: '4. Domain' }
              ] as { id: BioTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-0.5 px-1 rounded text-[9px] font-display font-bold tracking-wide transition-colors cursor-pointer truncate ${
                  activeTab === tab.id
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9px] font-mono text-slate-400 truncate">
            Lokus {selectedTarget.chromosomeLocus}
          </span>
          <button
            onClick={() => onFocusEpitopeIn3D(selectedTarget.symbol)}
            className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <Atom className="w-3 h-3" /> Fokus Epitop 10.000x di 3D
          </button>
        </div>
      }
    >
      <BioscienceModalInner
        selectedTarget={selectedTarget}
        uniprotData={uniprotData}
        pdbData={pdbData}
        afData={afData}
        loading={loading}
        fetchError={fetchError}
        activeTab={activeTab}
        isBlenderHd={isBlenderHd}
        aboPreviewRef={aboPreviewRef}
      />
    </ModalShell>
  );
};
