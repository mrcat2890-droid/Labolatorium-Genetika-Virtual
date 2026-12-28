import React, { useMemo, useState } from 'react';
import {
  AboGenotype,
  aboAlleles,
  BloodType,
  calculateInheritance,
  formatAlleleMarkup,
  rhAlleles,
  RhGenotype
} from '../data/bloodSystem';
import { AlertTriangle, ShieldCheck, Play, Dna } from 'lucide-react';
import { ModalShell, ScrollableContentBox, useModalLayout } from './ModalShell';
import { calibrateHdnRisk } from '../utils/rheologyAndCrossmatch';

interface GeneticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSimulateOffspringIn3D: (bloodType: BloodType) => void;
}

const ABO_GENOS: AboGenotype[] = ['IAIA', 'IAi', 'IBIB', 'IBi', 'IAIB', 'ii'];
const RH_GENOS: RhGenotype[] = ['DD', 'Dd', 'dd'];

type GeneticsViewTab = 'parents' | 'offspring' | 'punnett' | 'hdn';

const GeneticsModalInner: React.FC<{
  fatherAbo: AboGenotype;
  setFatherAbo: (g: AboGenotype) => void;
  fatherRh: RhGenotype;
  setFatherRh: (g: RhGenotype) => void;
  motherAbo: AboGenotype;
  setMotherAbo: (g: AboGenotype) => void;
  motherRh: RhGenotype;
  setMotherRh: (g: RhGenotype) => void;
  activeTab: GeneticsViewTab;
  analysis: ReturnType<typeof calculateInheritance>;
  onSimulateOffspringIn3D: (bt: BloodType) => void;
}> = ({
  fatherAbo,
  setFatherAbo,
  fatherRh,
  setFatherRh,
  motherAbo,
  setMotherAbo,
  motherRh,
  setMotherRh,
  activeTab,
  analysis,
  onSimulateOffspringIn3D
}) => {
  const { isCompactView } = useModalLayout();

  const fAboGametes = aboAlleles(fatherAbo);
  const mAboGametes = aboAlleles(motherAbo);
  const fRhGametes = rhAlleles(fatherRh);
  const mRhGametes = rhAlleles(motherRh);

  const showParents = !isCompactView || activeTab === 'parents';
  const showOffspring = !isCompactView || activeTab === 'offspring';
  const showPunnett = !isCompactView || activeTab === 'punnett';
  const showHdn = !isCompactView || activeTab === 'hdn';

  return (
    <>
      {showParents && (
        <>
          {/* Father Genotype Selector (6 cols) */}
          <div className="col-span-6 hud-card rounded-xl p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-display font-bold text-sky-400">AYAH (♂)</span>
              <span className="px-1.5 py-0.5 rounded bg-sky-950/80 border border-sky-500/30 text-[10px] font-mono font-bold text-white">
                Gol. {analysis.fatherPheno}
              </span>
            </div>

            <div>
              <span className="text-[9px] font-mono text-slate-400 block mb-0.5">
                ABO (9q34.2):
              </span>
              <div className="grid grid-cols-3 gap-1">
                {ABO_GENOS.map((g) => (
                  <button
                    key={g}
                    onClick={() => setFatherAbo(g)}
                    className={`py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                      fatherAbo === g
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {formatAlleleMarkup(g)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[9px] font-mono text-slate-400 block mb-0.5">
                Rhesus (1p36.11):
              </span>
              <div className="grid grid-cols-3 gap-1">
                {RH_GENOS.map((g) => (
                  <button
                    key={g}
                    onClick={() => setFatherRh(g)}
                    className={`py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                      fatherRh === g
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mother Genotype Selector (6 cols) */}
          <div className="col-span-6 hud-card rounded-xl p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-display font-bold text-rose-400">IBU (♀)</span>
              <span className="px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-500/30 text-[10px] font-mono font-bold text-white">
                Gol. {analysis.motherPheno}
              </span>
            </div>

            <div>
              <span className="text-[9px] font-mono text-slate-400 block mb-0.5">
                ABO (9q34.2):
              </span>
              <div className="grid grid-cols-3 gap-1">
                {ABO_GENOS.map((g) => (
                  <button
                    key={g}
                    onClick={() => setMotherAbo(g)}
                    className={`py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                      motherAbo === g
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {formatAlleleMarkup(g)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[9px] font-mono text-slate-400 block mb-0.5">
                Rhesus (1p36.11):
              </span>
              <div className="grid grid-cols-3 gap-1">
                {RH_GENOS.map((g) => (
                  <button
                    key={g}
                    onClick={() => setMotherRh(g)}
                    className={`py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                      motherRh === g
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {showOffspring && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] font-display font-bold text-white">
              Probabilitas Keturunan F₁ (16 Gamet)
            </h3>
            <span className="text-[9px] font-mono text-slate-400">Klik untuk uji 3D</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {analysis.sortedProbabilities.map((item) => (
              <div
                key={item.bloodType}
                className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-red-500/50 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-[9px] font-mono text-slate-400">
                    <span>{item.count}/16</span>
                    <span className="text-amber-300 font-bold">
                      {item.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-xs font-display font-black text-white my-0.5">
                    Gol. {item.bloodType}
                  </div>
                  <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mb-1">
                    <div
                      className="h-full bg-red-500"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
                <button
                  onClick={() => onSimulateOffspringIn3D(item.bloodType)}
                  className="w-full py-0.5 px-1 rounded bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white text-[9px] font-semibold flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                >
                  <Play className="w-2.5 h-2.5" /> 3D
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {showPunnett && (
        <>
          {/* ABO Punnett Square (6 cols) */}
          <div className="col-span-6 hud-card rounded-xl p-2 flex flex-col justify-between">
            <div>
              <h3 className="text-[9px] font-mono text-red-400 font-bold mb-1 uppercase">
                Punnett ABO (9q34.2)
              </h3>
              <table className="w-full text-center border-separate border-spacing-0.5 text-[10px] font-mono">
                <thead>
                  <tr>
                    <th className="p-0.5 text-slate-500 text-[8px]">♂\♀</th>
                    <th className="p-0.5 rounded bg-rose-950/60 text-rose-300">
                      ♀{formatAlleleMarkup(mAboGametes[0])}
                    </th>
                    <th className="p-0.5 rounded bg-rose-950/60 text-rose-300">
                      ♀{formatAlleleMarkup(mAboGametes[1])}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1].map((rIdx) => (
                    <tr key={rIdx}>
                      <th className="p-0.5 rounded bg-sky-950/60 text-sky-300">
                        ♂{formatAlleleMarkup(fAboGametes[rIdx])}
                      </th>
                      {[0, 1].map((cIdx) => {
                        const cell = analysis.aboCross[rIdx * 2 + cIdx];
                        return (
                          <td
                            key={cIdx}
                            className="p-1 rounded bg-slate-900/90 border border-slate-800"
                          >
                            <div className="text-[10px] font-bold text-white">
                              {formatAlleleMarkup(cell.genotype)}
                            </div>
                            <div className="text-[8px] text-amber-400">
                              Gol. {cell.phenotype}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[9px] text-slate-400 mt-1 leading-tight">
              Iᴬ & Iᴮ kodominan; dominan atas i.
            </p>
          </div>

          {/* Rh Punnett Square (6 cols) */}
          <div className="col-span-6 hud-card rounded-xl p-2 flex flex-col justify-between">
            <div>
              <h3 className="text-[9px] font-mono text-emerald-400 font-bold mb-1 uppercase">
                Punnett Rh (1p36.11)
              </h3>
              <table className="w-full text-center border-separate border-spacing-0.5 text-[10px] font-mono">
                <thead>
                  <tr>
                    <th className="p-0.5 text-slate-500 text-[8px]">♂\♀</th>
                    <th className="p-0.5 rounded bg-rose-950/60 text-rose-300">
                      ♀{mRhGametes[0]}
                    </th>
                    <th className="p-0.5 rounded bg-rose-950/60 text-rose-300">
                      ♀{mRhGametes[1]}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1].map((rIdx) => (
                    <tr key={rIdx}>
                      <th className="p-0.5 rounded bg-sky-950/60 text-sky-300">
                        ♂{fRhGametes[rIdx]}
                      </th>
                      {[0, 1].map((cIdx) => {
                        const cell = analysis.rhCross[rIdx * 2 + cIdx];
                        return (
                          <td
                            key={cIdx}
                            className="p-1 rounded bg-slate-900/90 border border-slate-800"
                          >
                            <div className="text-[10px] font-bold text-white">
                              {cell.genotype}
                            </div>
                            <div
                              className={`text-[8px] ${
                                cell.phenotype === '+' ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              Rh{cell.phenotype}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[9px] text-slate-400 mt-1 leading-tight">
              Alel D dominan penuh atas d.
            </p>
          </div>
        </>
      )}

      {showHdn && (() => {
        const hdnCal = calibrateHdnRisk(analysis.motherPheno.endsWith('-'), fatherRh);
        return (
          <div
            data-testid="hdn-calibrated-card"
            className={`col-span-12 rounded-xl p-2.5 border space-y-2 ${
              analysis.erythroblastosisRisk.hasRisk
                ? 'bg-red-950/40 border-red-500/40'
                : 'bg-emerald-950/30 border-emerald-500/30'
            }`}
          >
            <div className="flex items-start gap-2">
              {analysis.erythroblastosisRisk.hasRisk ? (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`text-[10px] font-display font-bold ${
                      analysis.erythroblastosisRisk.hasRisk ? 'text-red-300' : 'text-emerald-300'
                    }`}
                  >
                    {analysis.erythroblastosisRisk.hasRisk
                      ? `Risiko Eritroblastosis Fetalis (${hdnCal.level} · Janin Rh+ ${hdnCal.scorePct}%)`
                      : 'STATUS MATERNAL-FETAL: Aman dari Inkompatibilitas Rhesus'}
                  </h4>
                  <span className="text-[9.5px] font-mono font-bold text-white">
                    {hdnCal.scorePct}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-900/90 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      hdnCal.level === 'HIGH'
                        ? 'bg-red-500'
                        : hdnCal.level === 'MODERATE'
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${Math.max(4, hdnCal.scorePct)}%` }}
                  />
                </div>
                <ScrollableContentBox maxHeightClass="max-h-24" className="space-y-1">
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    {hdnCal.antiDNote}
                  </p>
                  <div className="space-y-0.5 pt-0.5">
                    {hdnCal.milestones.map((ms) => (
                      <div key={ms.timing} className="text-[9.5px] font-mono text-slate-200 flex gap-1.5">
                        <span className="text-sky-300 font-bold shrink-0">{ms.timing}:</span>
                        <span className="text-slate-300 font-sans">{ms.action}</span>
                      </div>
                    ))}
                  </div>
                </ScrollableContentBox>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};

export const GeneticsModal: React.FC<GeneticsModalProps> = ({
  isOpen,
  onClose,
  onSimulateOffspringIn3D
}) => {
  const [fatherAbo, setFatherAbo] = useState<AboGenotype>('IAi');
  const [fatherRh, setFatherRh] = useState<RhGenotype>('Dd');
  const [motherAbo, setMotherAbo] = useState<AboGenotype>('IBi');
  const [motherRh, setMotherRh] = useState<RhGenotype>('Dd');
  const [activeTab, setActiveTab] = useState<GeneticsViewTab>('parents');

  const analysis = useMemo(
    () => calculateInheritance(fatherAbo, fatherRh, motherAbo, motherRh),
    [fatherAbo, fatherRh, motherAbo, motherRh]
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Pewarisan Genetik Mendel"
      subtitle={`♂ Gol. ${analysis.fatherPheno} × ♀ Gol. ${analysis.motherPheno} · 16 Kombinasi`}
      icon={<Dna className="w-3.5 h-3.5 text-red-400" />}
      badge={
        <span
          onClick={() => setActiveTab('hdn')}
          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold cursor-pointer ${
            analysis.erythroblastosisRisk.hasRisk
              ? 'bg-red-950/90 text-red-300 border border-red-500/40'
              : 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30'
          }`}
        >
          {analysis.erythroblastosisRisk.hasRisk
            ? `⚠ HDN ${analysis.erythroblastosisRisk.fetusRhPosChancePct}%`
            : '✓ Rh Aman'}
        </span>
      }
      subHeader={
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: 'parents', label: '1. Orang Tua' },
              { id: 'offspring', label: '2. Anak F₁' },
              { id: 'punnett', label: '3. Punnett' },
              { id: 'hdn', label: '4. Klinis HDN' }
            ] as { id: GeneticsViewTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`py-1 px-1 rounded text-[10px] font-display font-bold tracking-wide transition-colors cursor-pointer truncate ${
                activeTab === t.id
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      <GeneticsModalInner
        fatherAbo={fatherAbo}
        setFatherAbo={setFatherAbo}
        fatherRh={fatherRh}
        setFatherRh={setFatherRh}
        motherAbo={motherAbo}
        setMotherAbo={setMotherAbo}
        motherRh={motherRh}
        setMotherRh={setMotherRh}
        activeTab={activeTab}
        analysis={analysis}
        onSimulateOffspringIn3D={onSimulateOffspringIn3D}
      />
    </ModalShell>
  );
};
