import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Dna, Play, XCircle } from 'lucide-react';
import { BloodRenderPipelineTier } from '../scene/renderTierConfig';
import {
  ValidationComparisonRow,
  buildScientificValidationReport,
} from '../simulation/validationBaseline';

interface GeneticsReferenceViewProps {
  mode: 'genetics' | 'inheritance';
  activePipeline?: BloodRenderPipelineTier;
  onTetramerCanvasReady?: (
    canvas: HTMLCanvasElement | null,
    variant: 'HbAA' | 'HbSS',
  ) => void;
  onRotateTetramer?: (deltaX: number, deltaY: number) => void;
  onBackTo3D: () => void;
}

const GENE_DATA = {
  normal: {
    coding: ['ATG', 'GTG', 'CAC', 'CTG', 'ACT', 'CCT', 'GAG', 'GAA'],
    template: ['TAC', 'CAC', 'GTG', 'GAC', 'TGA', 'GGA', 'CTC', 'CTT'],
    mRNA: ['AUG', 'GUG', 'CAC', 'CUG', 'ACU', 'CCU', 'GAG', 'GAA'],
    aaShort: ['Met', 'Val', 'His', 'Leu', 'Thr', 'Pro', 'Glu', 'Glu'],
    aaFull: [
      'Metionin',
      'Valin',
      'Histidin',
      'Leusin',
      'Treonin',
      'Prolin',
      'Asam Glutamat',
      'Asam Glutamat',
    ],
    prop: [
      'Start (Terbelah)',
      'Nonpolar',
      'Polar+',
      'Nonpolar',
      'Polar',
      'Nonpolar',
      'Hidrofilik (-)',
      'Hidrofilik (-)',
    ],
  },
  mutant: {
    coding: ['ATG', 'GTG', 'CAC', 'CTG', 'ACT', 'CCT', 'GTG', 'GAA'],
    template: ['TAC', 'CAC', 'GTG', 'GAC', 'TGA', 'GGA', 'CAC', 'CTT'],
    mRNA: ['AUG', 'GUG', 'CAC', 'CUG', 'ACU', 'CCU', 'GUG', 'GAA'],
    aaShort: ['Met', 'Val', 'His', 'Leu', 'Thr', 'Pro', 'Val', 'Glu'],
    aaFull: [
      'Metionin',
      'Valin',
      'Histidin',
      'Leusin',
      'Treonin',
      'Prolin',
      'Valin',
      'Asam Glutamat',
    ],
    prop: [
      'Start (Terbelah)',
      'Nonpolar',
      'Polar+',
      'Nonpolar',
      'Polar',
      'Nonpolar',
      'Hidrofobik',
      'Hidrofilik (-)',
    ],
  },
  mutationIndex: 6,
};

type ParentGenotype = 'HbAA' | 'HbAS' | 'HbSS';
const PARENT_GENOTYPES: ReadonlyArray<ParentGenotype> = ['HbAA', 'HbAS', 'HbSS'];

const PUNNETT_PRESETS: Array<{ label: string; p1: ParentGenotype; p2: ParentGenotype }> = [
  { label: 'Carrier × Carrier (HbAS × HbAS)', p1: 'HbAS', p2: 'HbAS' },
  { label: 'Carrier × Normal (HbAS × HbAA)', p1: 'HbAS', p2: 'HbAA' },
  { label: 'Carrier × SCA (HbAS × HbSS)', p1: 'HbAS', p2: 'HbSS' },
  { label: 'SCA × SCA (HbSS × HbSS)', p1: 'HbSS', p2: 'HbSS' },
];

function getGametes(g: ParentGenotype): [string, string] {
  if (g === 'HbAA') return ['A', 'A'];
  if (g === 'HbAS') return ['A', 'S'];
  return ['S', 'S'];
}

function getGenotypeMeta(code: string) {
  if (code === 'AA') {
    return {
      label: 'HbAA',
      desc: 'Homozigot Normal',
      className: 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200',
    };
  }
  if (code === 'AS') {
    return {
      label: 'HbAS',
      desc: 'Heterozigot (Carrier)',
      className: 'bg-amber-950/70 border-amber-500/40 text-amber-200',
    };
  }
  return {
    label: 'HbSS',
    desc: 'Anemia Sel Sabit',
    className: 'bg-rose-950/80 border-rose-500/50 text-rose-200',
  };
}

export const GeneticsReferenceView: React.FC<GeneticsReferenceViewProps> = ({
  mode,
  activePipeline = 'three_procedural',
  onTetramerCanvasReady,
  onRotateTetramer,
  onBackTo3D,
}) => {
  const [selectedCodonIdx, setSelectedCodonIdx] = useState<number>(
    GENE_DATA.mutationIndex,
  );
  const [polymerActive, setPolymerActive] = useState<boolean>(true);
  const [tetramerVariant, setTetramerVariant] = useState<'HbAA' | 'HbSS'>('HbSS');
  const tetramerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tetramerDragRef = useRef<{ x: number; y: number } | null>(null);
  const isBlenderHd = activePipeline === 'blender_hd';

  useEffect(() => {
    if (!onTetramerCanvasReady) return;
    if (mode === 'genetics' && isBlenderHd) {
      onTetramerCanvasReady(tetramerCanvasRef.current, tetramerVariant);
    } else {
      onTetramerCanvasReady(null, tetramerVariant);
    }
    return () => {
      onTetramerCanvasReady(null, tetramerVariant);
    };
  }, [mode, isBlenderHd, tetramerVariant, onTetramerCanvasReady]);
  const [parents, setParents] = useState<{ p1: ParentGenotype; p2: ParentGenotype }>({
    p1: 'HbAS',
    p2: 'HbAS',
  });

  const validationRows: ValidationComparisonRow[] = useMemo(
    () => buildScientificValidationReport(),
    [],
  );
  const passedCount = useMemo(
    () => validationRows.filter((row) => row.passed).length,
    [validationRows],
  );

  const g1 = getGametes(parents.p1);
  const g2 = getGametes(parents.p2);
  const outcomes = [
    [g1[0], g2[0]].sort().join(''),
    [g1[0], g2[1]].sort().join(''),
    [g1[1], g2[0]].sort().join(''),
    [g1[1], g2[1]].sort().join(''),
  ];

  const counts: Record<string, number> = {};
  for (const out of outcomes) {
    counts[out] = (counts[out] || 0) + 1;
  }

  const allelePool = [...g1, ...g2];
  const alleleACount = allelePool.filter((a) => a === 'A').length;
  const alleleSCount = allelePool.filter((a) => a === 'S').length;

  return (
    <div
      data-testid="genetics-reference-view"
      className="fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top))] bottom-0 z-30 bg-[#0b0508] overflow-y-auto px-4 sm:px-8 py-6 pb-[calc(3rem+env(safe-area-inset-bottom))] select-text"
      role="region"
      aria-label={
        mode === 'genetics'
          ? 'Analisis Molekuler Gen HBB'
          : 'Pewarisan Genetik dan Resistensi Malaria'
      }
    >
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-rose-500/20">
          <div>
            <p className="text-xs font-mono text-rose-400 mb-1">
              Gen HBB · Kromosom 11p15.4 · Referensi Biologi Molekuler
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
              {mode === 'genetics'
                ? 'Mutasi Titik DNA, Transkripsi & Polimerisasi HbS'
                : 'Pola Pewarisan Autosomal Resesif & Keunggulan Heterozigot'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onBackTo3D}
            className="min-h-[44px] lg:min-h-0 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Simulasi 3D</span>
          </button>
        </div>

        {mode === 'genetics' ? (
          <>
            {/* 01. Interactive DNA (Coding + Template) & mRNA Codon Alignment */}
            <section className="bg-[#13090e] border border-rose-500/20 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-display font-semibold text-white">
                  01. Perbandingan Untai DNA (Coding &amp; Template) &amp; Transkripsi mRNA (HbA vs HbS)
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  Klik kodon untuk inspeksi detail asam amino
                </span>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                Substitusi tunggal satu pasangan basa (<span className="font-mono text-rose-300">c.20A&gt;T</span>) mengubah kodon{' '}
                <span className="font-mono text-emerald-300">GAG</span> (template{' '}
                <span className="font-mono text-sky-300">3&prime;-CTC-5&prime;</span>) menjadi{' '}
                <span className="font-mono text-rose-300">GTG</span> (template{' '}
                <span className="font-mono text-amber-300">3&prime;-CAC-5&prime;</span>, mRNA{' '}
                <span className="font-mono text-rose-300">5&prime;-GUG-3&prime;</span>), sehingga asam amino hidrofilik{' '}
                <strong>Asam Glutamat (Glu)</strong> tergantikan oleh <strong>Valin (Val)</strong> yang hidrofobik.
              </p>

              {/* Explicit HGVS p.Glu7Val vs Mature-Chain Glu6Val Explanation */}
              <div
                data-testid="hgvs-nomenclature-note"
                className="rounded-lg border border-sky-500/25 bg-sky-950/25 px-4 py-3 text-xs text-slate-200 leading-relaxed"
              >
                <span className="font-mono font-semibold text-sky-300">
                  Nomenklatur HGVS p.Glu7Val (c.20A&gt;T) vs Rantai Matang Glu6Val (β6):
                </span>{' '}
                Penomoran HGVS resmi menghitung dari kodon inisiasi translasi <span className="font-mono text-white">ATG (Met1)</span>, sehingga substitusi berada pada <strong>kodon ke-7</strong> (<span className="font-mono text-sky-200">p.Glu7Val</span>). Setelah translasi, residu <em>Metionin inisiator (Met1)</em> dipotong secara enzimatik (N-terminal cleavage), sehingga pada rantai <strong>β-globin dewasa</strong> yang berfungsi di eritrosit, mutasi ini menempati posisi ke-6 (<strong>Glu6Val / β6</strong>).
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="grid grid-cols-8 gap-2 min-w-[740px]">
                  {GENE_DATA.normal.coding.map((normCodon, i) => {
                    const mutCodon = GENE_DATA.mutant.coding[i];
                    const normTemplate = GENE_DATA.normal.template[i];
                    const mutTemplate = GENE_DATA.mutant.template[i];
                    const normMrna = GENE_DATA.normal.mRNA[i];
                    const mutMrna = GENE_DATA.mutant.mRNA[i];
                    const isMut = i === GENE_DATA.mutationIndex;
                    const isSel = i === selectedCodonIdx;
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={isSel}
                        onClick={() => setSelectedCodonIdx(i)}
                        className={`text-left p-2.5 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                          isSel
                            ? 'bg-rose-500/15 border-rose-400'
                            : isMut
                              ? 'bg-amber-500/10 border-amber-500/40 hover:border-amber-300'
                              : 'bg-[#0b0508] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="text-[10px] font-mono text-slate-400 mb-1.5">
                          {i === 0 ? 'K1 · Met1' : `K${i + 1} · β${i}`}
                        </div>
                        <div className="space-y-0.5 font-mono text-[11px]">
                          <div className="flex justify-between gap-1">
                            <span className="text-slate-500">C5&prime;</span>
                            <span>
                              <span className="text-emerald-300">{normCodon}</span>
                              {isMut && <span className="text-rose-400">/{mutCodon}</span>}
                            </span>
                          </div>
                          <div className="flex justify-between gap-1">
                            <span className="text-slate-500">T3&prime;</span>
                            <span>
                              <span className="text-sky-300">{normTemplate}</span>
                              {isMut && <span className="text-amber-300">/{mutTemplate}</span>}
                            </span>
                          </div>
                          <div className="flex justify-between gap-1">
                            <span className="text-slate-500">m5&prime;</span>
                            <span>
                              <span className="text-slate-300">{normMrna}</span>
                              {isMut && <span className="text-rose-300">/{mutMrna}</span>}
                            </span>
                          </div>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-1.5 pt-1 border-t border-white/10">
                          {GENE_DATA.normal.aaShort[i]} →{' '}
                          <span className={isMut ? 'text-amber-300 font-semibold' : ''}>
                            {GENE_DATA.mutant.aaShort[i]}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Codon Molecular Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0b0508] border border-white/10 rounded-lg p-4">
                <div>
                  <div className="text-xs text-slate-400 mb-1">
                    Posisi Terpilih (
                    {selectedCodonIdx === 0
                      ? 'Kodon 1 · Start Met1'
                      : `Kodon ${selectedCodonIdx + 1} · Rantai Dewasa β${selectedCodonIdx}`}
                    )
                  </div>
                  <div className="font-mono text-xs text-white space-y-1">
                    <div>
                      Coding (5&prime;→3&prime;):{' '}
                      <span className="text-emerald-300">
                        {GENE_DATA.normal.coding[selectedCodonIdx]}
                      </span>{' '}
                      →{' '}
                      <span className="text-rose-300">
                        {GENE_DATA.mutant.coding[selectedCodonIdx]}
                      </span>
                    </div>
                    <div>
                      Template (3&prime;→5&prime;):{' '}
                      <span className="text-sky-300">
                        {GENE_DATA.normal.template[selectedCodonIdx]}
                      </span>{' '}
                      →{' '}
                      <span className="text-amber-300">
                        {GENE_DATA.mutant.template[selectedCodonIdx]}
                      </span>
                    </div>
                    <div className="text-slate-300">
                      mRNA (5&prime;→3&prime;):{' '}
                      <span>{GENE_DATA.normal.mRNA[selectedCodonIdx]}</span> →{' '}
                      <span className="text-rose-200">
                        {GENE_DATA.mutant.mRNA[selectedCodonIdx]}
                      </span>
                    </div>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400 mb-1">Translasi Asam Amino</div>
                  <div className="text-sm font-medium text-white">
                    {GENE_DATA.normal.aaFull[selectedCodonIdx]} →{' '}
                    <span
                      className={
                        selectedCodonIdx === GENE_DATA.mutationIndex
                          ? 'text-rose-300 font-semibold'
                          : 'text-slate-200'
                      }
                    >
                      {GENE_DATA.mutant.aaFull[selectedCodonIdx]}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Sifat: {GENE_DATA.normal.prop[selectedCodonIdx]} →{' '}
                    {GENE_DATA.mutant.prop[selectedCodonIdx]}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400 mb-1">Dampak Struktural</div>
                  <div className="text-xs text-slate-200 leading-relaxed">
                    {selectedCodonIdx === GENE_DATA.mutationIndex
                      ? 'Mutasi missense c.20A>T (p.Glu7Val / β6 Glu6Val) menciptakan bercak hidrofobik (sticky patch) yang berikatan pada kantong β-globin molekul deoxy-HbS tetangga.'
                      : 'Tidak terjadi mutasi pada lokus ini; sekuens coding, template, dan asam amino identik antara HbA normal dan HbS.'}
                  </div>
                </div>
              </div>
            </section>

            {/* 02. Hemoglobin Tetramer & 03. Wishner-Love Polymerization SVG */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-[#13090e] border border-rose-500/20 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-display font-semibold text-white">
                    02. Struktur Kuartener Hemoglobin (α₂β₂ vs α₂βS₂)
                  </h3>
                  <div
                    role="group"
                    aria-label="Pilih varian tetramer hemoglobin"
                    className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0b0508] border border-white/15"
                  >
                    <button
                      type="button"
                      data-testid="tetramer-btn-hbaa"
                      aria-pressed={tetramerVariant === 'HbAA'}
                      onClick={() => setTetramerVariant('HbAA')}
                      className={`px-2.5 py-1 text-[11px] font-mono rounded-md transition-colors ${
                        tetramerVariant === 'HbAA'
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/45'
                          : 'text-slate-300 hover:text-white border border-transparent'
                      }`}
                    >
                      HbAA (Glu6−)
                    </button>
                    <button
                      type="button"
                      data-testid="tetramer-btn-hbss"
                      aria-pressed={tetramerVariant === 'HbSS'}
                      onClick={() => setTetramerVariant('HbSS')}
                      className={`px-2.5 py-1 text-[11px] font-mono rounded-md transition-colors ${
                        tetramerVariant === 'HbSS'
                          ? 'bg-rose-500/25 text-rose-200 border border-rose-400/45'
                          : 'text-slate-300 hover:text-white border border-transparent'
                      }`}
                    >
                      HbSS (Val6)
                    </button>
                  </div>
                </div>

                {/* Interactive Blender HD alpha2-beta2 tetramer canvas (1 shared WebGLRenderer) */}
                <div
                  data-testid="hbb-tetramer-card"
                  className="bg-[#0b0508] border border-white/10 rounded-lg p-2.5 space-y-2"
                >
                  <div className="relative h-[168px] rounded-md overflow-hidden border border-white/10 bg-[#0b0508] flex items-center justify-center">
                    {isBlenderHd ? (
                      <>
                        <canvas
                          ref={tetramerCanvasRef}
                          width={460}
                          height={178}
                          data-testid="hbb-tetramer-canvas"
                          aria-label={`Pratinjau 3D interaktif skematis tetramer hemoglobin ${tetramerVariant}`}
                          className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
                          onPointerDown={(e) => {
                            tetramerDragRef.current = { x: e.clientX, y: e.clientY };
                            e.currentTarget.setPointerCapture(e.pointerId);
                          }}
                          onPointerMove={(e) => {
                            if (!tetramerDragRef.current || !onRotateTetramer) return;
                            const dx = e.clientX - tetramerDragRef.current.x;
                            const dy = e.clientY - tetramerDragRef.current.y;
                            tetramerDragRef.current = { x: e.clientX, y: e.clientY };
                            onRotateTetramer(dx, dy);
                          }}
                          onPointerUp={() => {
                            tetramerDragRef.current = null;
                          }}
                          onPointerCancel={() => {
                            tetramerDragRef.current = null;
                          }}
                        />
                        <span className="pointer-events-none absolute top-1.5 right-2 px-1.5 py-0.5 rounded font-mono text-[9px] font-semibold bg-amber-500/15 border border-amber-400/35 text-amber-200">
                          SKEMATIS · Seret 360°
                        </span>
                      </>
                    ) : (
                      <p className="text-xs text-slate-400 text-center px-4 leading-relaxed">
                        Aktifkan <span className="font-mono text-sky-300">Mode Lab (BLENDER HD)</span> untuk pratinjau 3D interaktif tetramer kuartener α₂β₂ (HbAA vs HbSS).
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#4e83a6]" aria-hidden="true" />
                      α₁/α₂
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          tetramerVariant === 'HbSS' ? 'bg-[#a13347]' : 'bg-[#24806b]'
                        }`}
                        aria-hidden="true"
                      />
                      β₁/β₂
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-red-600" aria-hidden="true" />
                      4 Heme Fe²⁺
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          tetramerVariant === 'HbSS' ? 'bg-amber-400' : 'bg-sky-400'
                        }`}
                        aria-hidden="true"
                      />
                      {tetramerVariant === 'HbSS' ? 'β6 Val (hidrofobik)' : 'β6 Glu− (hidrofilik)'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full border border-amber-400" aria-hidden="true" />
                      Kantong EF (Phe85/Leu88)
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-snug">
                    Skema kuartener α₂β₂ (Wishner et al. 1975 / Perutz) — bukan model atomik PDB.
                  </p>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  Hemoglobin dewasa tersusun dari 2 rantai α-globin dan 2 rantai β-globin dengan 4
                  gugus heme Fe²⁺. Pada konformasi T (deoxy-HbS), residu Valin β6 menempel kuat pada
                  cekungan hidrofobik (heliks EF: <strong>Phe85 / Leu88 / Ala70</strong>) molekul HbS tetangga.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="bg-[#0b0508] border border-emerald-500/25 rounded-lg p-3.5">
                    <div className="font-mono text-xs text-emerald-300 mb-1">HbA Normal</div>
                    <div className="text-xs text-slate-300 space-y-1">
                      <div>Permukaan β6 bermuatan negatif hidrofilik (Glu).</div>
                      <div>Molekul tetap larut bebas meski SpO₂ turun.</div>
                    </div>
                  </div>
                  <div className="bg-[#0b0508] border border-rose-500/30 rounded-lg p-3.5">
                    <div className="font-mono text-xs text-rose-300 mb-1">HbS Mutan</div>
                    <div className="text-xs text-slate-300 space-y-1">
                      <div>Permukaan β6 hidrofobik nonpolar (Val).</div>
                      <div>Membentuk serat heliks 14-untai Wishner-Love saat hipoksia.</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#13090e] border border-rose-500/20 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-display font-semibold text-white">
                    03. Polimerisasi Serat Deoxy-HbS
                  </h3>
                  <button
                    type="button"
                    aria-pressed={polymerActive}
                    onClick={() => setPolymerActive((v) => !v)}
                    className="min-h-[44px] lg:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 hover:bg-rose-500 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60"
                  >
                    {polymerActive ? (
                      <>
                        <Dna className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lihat HbA Larut</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Simulasikan Serat 14-Untai</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Annotated Molecular Polymerization SVG Diagram */}
                <div
                  data-testid="polymerization-svg-container"
                  className="bg-[#0b0508] border border-white/10 rounded-lg p-3 overflow-hidden"
                >
                  <svg
                    viewBox="0 0 460 192"
                    className="w-full h-auto block"
                    role="img"
                    aria-label={
                      polymerActive
                        ? 'Diagram polimerisasi tetramer deoxy-HbS melalui bercak hidrofobik Val6 membentuk serat heliks 14-untai Wishner-Love'
                        : 'Diagram tetramer HbA normal larut dengan residu Glu6 hidrofilik yang tidak berpolimerisasi'
                    }
                  >
                    <defs>
                      <linearGradient id="hbsTetramerGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.88" />
                        <stop offset="100%" stopColor="#9f1239" stopOpacity="0.92" />
                      </linearGradient>
                      <linearGradient id="hbaTetramerGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#34d399" stopOpacity="0.82" />
                        <stop offset="100%" stopColor="#047857" stopOpacity="0.90" />
                      </linearGradient>
                      <linearGradient id="fiberCoreGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#be123c" />
                        <stop offset="50%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#e11d48" />
                      </linearGradient>
                    </defs>

                    {polymerActive ? (
                      <>
                        {/* Top row: Val6 Sticky Patch docking into Beta-Globin Pocket */}
                        <text x="12" y="16" fill="#fda4af" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                          Docking Hidrofobik Deoxy-HbS (Konformasi T · SpO₂ rendah)
                        </text>

                        {[0, 1, 2].map((idx) => {
                          const x0 = 26 + idx * 124;
                          return (
                            <g key={idx}>
                              {/* Tetramer body (alpha2 betaS2) */}
                              <rect
                                x={x0}
                                y={30}
                                width={86}
                                height={48}
                                rx={14}
                                fill="url(#hbsTetramerGrad)"
                                stroke="rgba(253,164,175,0.45)"
                                strokeWidth="1.2"
                              />
                              {/* Beta pocket indentation on left */}
                              <circle cx={x0 + 6} cy={54} r={7} fill="#0b0508" stroke="#fbbf24" strokeWidth="1.2" />
                              {/* Val6 hydrophobic sticky patch protruding on right */}
                              <circle cx={x0 + 92} cy={54} r={7} fill="#fbbf24" stroke="#fef3c7" strokeWidth="1.2" />
                              <text
                                x={x0 + 44}
                                y={52}
                                textAnchor="middle"
                                fill="#ffffff"
                                fontSize="10"
                                fontWeight="600"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                α₂βS₂
                              </text>
                              <text
                                x={x0 + 44}
                                y={66}
                                textAnchor="middle"
                                fill="#fecdd3"
                                fontSize="8"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                Val6 Patch
                              </text>
                            </g>
                          );
                        })}

                        {/* Callout annotations */}
                        <text x="120" y="95" fill="#fbbf24" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                          ▲ Val6 menempel di kantong hidrofobik β-globin
                        </text>

                        {/* Bottom row: 14-Strand Helical Wishner-Love Fiber */}
                        <text x="12" y="116" fill="#fde68a" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                          Perakitan Serat Heliks 14-Untai (Wishner-Love Fiber)
                        </text>
                        {[0, 1, 2, 3, 4].map((strand) => (
                          <path
                            key={strand}
                            d={`M 16 ${128 + strand * 7.5} Q 130 ${122 + (strand % 2) * 12}, 235 ${130 + strand * 6.5} T 444 ${128 + strand * 7.5}`}
                            fill="none"
                            stroke="url(#fiberCoreGrad)"
                            strokeWidth="3.2"
                            strokeLinecap="round"
                            opacity={0.75 + (strand % 2) * 0.2}
                          />
                        ))}
                        <text x="444" y="183" textAnchor="end" fill="#94a3b8" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                          Membran eritrosit terdistorsi menjadi sabit kaku
                        </text>
                      </>
                    ) : (
                      <>
                        <text x="12" y="16" fill="#6ee7b7" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                          HbA Normal Larut (Residu Glu6 Hidrofilik Bermuatan Negatif)
                        </text>
                        {[0, 1, 2].map((idx) => {
                          const x0 = 28 + idx * 142;
                          return (
                            <g key={idx}>
                              <rect
                                x={x0}
                                y={38}
                                width={88}
                                height={52}
                                rx={16}
                                fill="url(#hbaTetramerGrad)"
                                stroke="rgba(167,243,208,0.45)"
                                strokeWidth="1.2"
                              />
                              <circle cx={x0 + 88} cy={64} r={6} fill="#38bdf8" />
                              <text
                                x={x0 + 44}
                                y={62}
                                textAnchor="middle"
                                fill="#ffffff"
                                fontSize="10"
                                fontWeight="600"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                α₂β₂
                              </text>
                              <text
                                x={x0 + 44}
                                y={76}
                                textAnchor="middle"
                                fill="#d1fae5"
                                fontSize="8"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                Glu6 (-)
                              </text>
                            </g>
                          );
                        })}
                        <text x="230" y="124" textAnchor="middle" fill="#a7f3d0" fontSize="9.5" fontFamily="Plus Jakarta Sans, sans-serif">
                          Muatan negatif Glu6 menolak antar-tetramer → tetap larut bebas tanpa serat kaku
                        </text>
                        <text x="230" y="146" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                          Eritrosit mempertahankan bentuk cakram bikonkaf elastis
                        </text>
                      </>
                    )}
                  </svg>
                </div>

                <p className="text-xs text-slate-400">
                  Pemicu klinis utama: hipoksia jaringan (SpO₂ rendah), asidosis (pH rendah),
                  dehidrasi seluler (MCHC tinggi), dan perlambatan aliran mikrovaskular.
                </p>
              </div>
            </section>
          </>
        ) : (
          <>
            {/* Interactive Punnett Square with Preset & Individual Parent Selectors */}
            <section className="bg-[#13090e] border border-rose-500/20 rounded-xl p-5 space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-display font-semibold text-white">
                  01. Kalkulator Diagram Punnett Autosomal Resesif
                </h3>
                <p className="text-sm text-slate-300">
                  Pilih preset cepat atau atur genotipe Ayah (♂) dan Ibu (♀) secara terpisah untuk
                  menghitung probabilitas alel dan fenotipe keturunan pada lokus HBB kromosom 11.
                </p>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-2">
                {PUNNETT_PRESETS.map((preset) => {
                  const active =
                    parents.p1 === preset.p1 && parents.p2 === preset.p2;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setParents({ p1: preset.p1, p2: preset.p2 })}
                      className={`min-h-[44px] lg:min-h-0 px-3 py-2 text-xs font-medium rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                        active
                          ? 'bg-rose-600 border-rose-400 text-white'
                          : 'bg-[#0b0508] border-white/15 text-slate-300 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Individual Parental Genotype Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="bg-[#0b0508] border border-white/10 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-sky-200">Genotipe Ayah (♂)</span>
                  <div role="group" aria-label="Genotipe Ayah" className="inline-flex gap-1.5">
                    {PARENT_GENOTYPES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={parents.p1 === g}
                        onClick={() => setParents((prev) => ({ ...prev, p1: g }))}
                        className={`min-h-[44px] lg:min-h-0 px-2.5 py-1 text-xs font-mono rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 ${
                          parents.p1 === g
                            ? 'bg-sky-600/30 border-sky-400 text-white'
                            : 'bg-[#13090e] border-white/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="bg-[#0b0508] border border-white/10 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-rose-200">Genotipe Ibu (♀)</span>
                  <div role="group" aria-label="Genotipe Ibu" className="inline-flex gap-1.5">
                    {PARENT_GENOTYPES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={parents.p2 === g}
                        onClick={() => setParents((prev) => ({ ...prev, p2: g }))}
                        className={`min-h-[44px] lg:min-h-0 px-2.5 py-1 text-xs font-mono rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60 ${
                          parents.p2 === g
                            ? 'bg-rose-600/30 border-rose-400 text-white'
                            : 'bg-[#13090e] border-white/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center pt-2">
                {/* 3x3 Punnett Table */}
                <div className="grid grid-cols-3 gap-2 max-w-xs mx-auto w-full font-mono text-sm">
                  <div className="p-3 text-center text-xs text-slate-400">
                    ♂ {parents.p1} × ♀ {parents.p2}
                  </div>
                  <div className="p-3 text-center rounded-lg bg-[#1c0d16] border border-white/10 text-rose-200">
                    ♀ {g2[0]}
                  </div>
                  <div className="p-3 text-center rounded-lg bg-[#1c0d16] border border-white/10 text-rose-200">
                    ♀ {g2[1]}
                  </div>

                  <div className="p-3 text-center rounded-lg bg-[#1c0d16] border border-white/10 text-sky-200">
                    ♂ {g1[0]}
                  </div>
                  {[outcomes[0], outcomes[1]].map((code, idx) => {
                    const info = getGenotypeMeta(code);
                    return (
                      <div
                        key={idx}
                        className={`p-3 text-center rounded-lg border ${info.className}`}
                      >
                        <div className="font-semibold">{info.label}</div>
                        <div className="text-[10px] opacity-80">{info.desc}</div>
                      </div>
                    );
                  })}

                  <div className="p-3 text-center rounded-lg bg-[#1c0d16] border border-white/10 text-sky-200">
                    ♂ {g1[1]}
                  </div>
                  {[outcomes[2], outcomes[3]].map((code, idx) => {
                    const info = getGenotypeMeta(code);
                    return (
                      <div
                        key={idx}
                        className={`p-3 text-center rounded-lg border ${info.className}`}
                      >
                        <div className="font-semibold">{info.label}</div>
                        <div className="text-[10px] opacity-80">{info.desc}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Probability Breakdown */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                    <span>Distribusi Probabilitas Keturunan</span>
                    <span className="text-slate-300">
                      Alel A {(alleleACount / 4) * 100}% · Alel S {(alleleSCount / 4) * 100}%
                    </span>
                  </div>
                  {(['AA', 'AS', 'SS'] as const).map((code) => {
                    const count = counts[code] || 0;
                    const pct = (count / 4) * 100;
                    const info = getGenotypeMeta(code);
                    return (
                      <div
                        key={code}
                        className="flex items-center justify-between gap-4 p-3 rounded-lg bg-[#0b0508] border border-white/10"
                      >
                        <div>
                          <div className="font-mono text-sm font-semibold text-white">
                            {info.label} · {info.desc}
                          </div>
                          <div className="text-xs text-slate-400">
                            {code === 'AA' && 'Eritrosit normal bikonkaf, rentan malaria berat.'}
                            {code === 'AS' && 'Umumnya sehat asimtomatik, terlindungi terhadap malaria.'}
                            {code === 'SS' && 'Risiko krisis vaso-oklusi & anemia hemolitik kronis.'}
                          </div>
                        </div>
                        <div className="font-mono text-lg font-semibold text-white shrink-0">
                          {pct}%
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Heterozygote Advantage */}
            <section className="bg-[#13090e] border border-rose-500/20 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-display font-semibold text-white">
                02. Keunggulan Heterozigot (Resistensi Malaria Falciparum)
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Frekuensi alel HbS tetap tinggi di wilayah endemik malaria (Afrika sub-Sahara,
                Mediterania, India) karena individu heterozigot (<strong>HbAS</strong>) memiliki
                keunggulan selektif evolusioner. Parasit <em>Plasmodium falciparum</em> gagal
                berkembang optimal pada eritrosit yang mengandung campuran HbA dan HbS, sehingga
                sel terinfeksi lebih cepat difagositosis oleh limpa.
              </p>
              <div className="text-xs font-mono text-slate-400 pt-2 border-t border-white/10">
                Referensi Ilmiah: Pauling et al. (1949) · Ingram (1956) · NIH / NCBI Gene HBB
              </div>
            </section>
          </>
        )}

        {/* Visual Before-vs-After Scientific Validation Comparison */}
        <section
          data-testid="scientific-validation-comparison"
          className="bg-[#13090e] border border-rose-500/20 rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-display font-semibold text-white">
                Validasi Ilmiah Model: Sebelum vs Sesudah Perbaikan
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Perbandingan langsung parameter fisika, reologi Quemada/Fahraeus-Lindqvist, kurva Hill,
                dan akustik terhadap standar literatur fisiologis.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/15 border border-emerald-400/35 text-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              <span>
                {passedCount}/{validationRows.length} Metrik Tervalidasi
              </span>
            </span>
          </div>

          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {validationRows.map((row) => (
              <div
                key={row.id}
                data-validation-row={row.id}
                className="bg-[#0b0508] border border-white/10 rounded-lg p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono text-rose-300/90">{row.category}</div>
                    <div className="text-xs font-semibold text-white">
                      {row.metricLabel} {row.unit ? `(${row.unit})` : ''}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 ${
                      row.passed
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {row.passed ? (
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-3 h-3" aria-hidden="true" />
                    )}
                    {row.passed ? 'LULUS' : 'GAGAL'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono text-[11px]">
                  <div>
                    <div className="text-[9px] text-slate-500">Sebelum</div>
                    <div className="text-rose-300/90 break-words">{row.beforeValue}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">Sesudah</div>
                    <div className="text-emerald-300 font-semibold break-words">{row.afterValue}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">Target</div>
                    <div className="text-sky-300 break-words">{row.theoreticalTarget}</div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{row.notes}</p>
              </div>
            ))}
          </div>

          {/* Tablet / Desktop Responsive Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/15 text-[11px] font-mono text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Kategori &amp; Metrik</th>
                  <th className="py-2.5 px-3 font-medium">Sebelum</th>
                  <th className="py-2.5 px-3 font-medium">Sesudah</th>
                  <th className="py-2.5 px-3 font-medium">Target Teoretis</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {validationRows.map((row) => (
                  <tr key={row.id} data-validation-row={row.id} className="align-top">
                    <td className="py-3 pr-3">
                      <div className="text-[10px] font-mono text-rose-300/90">{row.category}</div>
                      <div className="font-semibold text-white">
                        {row.metricLabel}
                        {row.unit && (
                          <span className="font-mono text-[11px] font-normal text-slate-400 ml-1">
                            ({row.unit})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                        {row.notes}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-rose-300/90 whitespace-nowrap">
                      {row.beforeValue}
                    </td>
                    <td className="py-3 px-3 font-mono text-emerald-300 font-semibold whitespace-nowrap">
                      {row.afterValue}
                    </td>
                    <td className="py-3 px-3 font-mono text-sky-300 whitespace-nowrap">
                      {row.theoreticalTarget}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono ${
                          row.passed
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {row.passed ? (
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                        )}
                        {row.passed ? 'LULUS' : 'GAGAL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
