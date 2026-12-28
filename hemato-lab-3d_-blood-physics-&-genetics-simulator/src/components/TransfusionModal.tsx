import React, { useMemo, useState } from 'react';
import {
  BLOOD_DATA,
  BloodType,
  BT_ORDER,
  getTransfusionConflicts,
  isTransfusionCompatible
} from '../data/bloodSystem';
import { CheckCircle2, ShieldAlert, Play, Droplets, RotateCcw } from 'lucide-react';
import { ModalShell, ScrollableContentBox, useModalLayout } from './ModalShell';
import { ColorPaletteMode } from '../utils/palette';
import { computeTypingConfirmation } from '../utils/rheologyAndCrossmatch';

interface TransfusionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRecipient: BloodType;
  currentDonor: BloodType | null;
  colorPalette?: ColorPaletteMode;
  onRun3DTransfusion: (donor: BloodType, recipient: BloodType, compatible: boolean) => void;
}

type TransfusionTab = 'matrix' | 'analysis';

const TransfusionModalInner: React.FC<{
  selectedDonor: BloodType;
  setSelectedDonor: (bt: BloodType) => void;
  selectedRecipient: BloodType;
  setSelectedRecipient: (bt: BloodType) => void;
  compatible: boolean;
  conflicts: string[];
  activeTab: TransfusionTab;
  colorPalette?: ColorPaletteMode;
  reverseOverride: { cellA1?: boolean; cellB?: boolean; cellOControl?: boolean };
  onToggleReverseCell: (key: 'cellA1' | 'cellB' | 'cellOControl') => void;
  onResetReverse: () => void;
}> = ({
  selectedDonor,
  setSelectedDonor,
  selectedRecipient,
  setSelectedRecipient,
  compatible,
  conflicts,
  activeTab,
  colorPalette = 'default',
  reverseOverride,
  onToggleReverseCell,
  onResetReverse,
}) => {
  const { isCompactView } = useModalLayout();
  const donorSpec = BLOOD_DATA[selectedDonor];
  const recipSpec = BLOOD_DATA[selectedRecipient];
  const typing = useMemo(
    () => computeTypingConfirmation(selectedRecipient, reverseOverride),
    [selectedRecipient, reverseOverride],
  );

  const showMatrix = !isCompactView || activeTab === 'matrix';
  const showAnalysis = !isCompactView || activeTab === 'analysis';

  return (
    <>
      {showMatrix && (
        <div className="col-span-12 hud-card rounded-xl p-2 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1 text-[9px] font-mono text-slate-400 gap-2 flex-wrap">
              <span>KLIK MATRIKS: DONOR (KOLOM) → RESIPIEN (BARIS)</span>
              <span>
                {colorPalette === 'okabe-ito'
                  ? '✓ Biru = Aman · ✗ Oranye-Merah = Lisis'
                  : '✓ Aman · ✗ Lisis'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-0.5 text-[10px] font-mono">
                <thead>
                  <tr>
                    <th className="p-0.5 text-left text-[8px] text-slate-500">RES\DON</th>
                    {BT_ORDER.map((donor) => (
                      <th
                        key={donor}
                        className={`py-0.5 px-1 rounded text-center ${
                          selectedDonor === donor
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-900 text-sky-300'
                        }`}
                      >
                        {donor}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {BT_ORDER.map((recip) => (
                    <tr key={recip}>
                      <th
                        className={`py-0.5 px-1 rounded text-right pr-1.5 ${
                          selectedRecipient === recip
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-900 text-rose-300'
                        }`}
                      >
                        {recip}
                      </th>
                      {BT_ORDER.map((donor) => {
                        const ok = isTransfusionCompatible(donor, recip);
                        const isSelected =
                          selectedDonor === donor && selectedRecipient === recip;
                        return (
                          <td key={donor} className="p-0">
                            <button
                              onClick={() => {
                                setSelectedDonor(donor);
                                setSelectedRecipient(recip);
                              }}
                              className={`w-full py-0.5 rounded text-center font-bold transition-all cursor-pointer ${
                                ok
                                  ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/35'
                                  : 'bg-red-500/15 text-red-300 hover:bg-red-500/30'
                              } ${isSelected ? 'ring-1 ring-white scale-105 z-10' : ''}`}
                            >
                              {ok ? '✓' : '✗'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {showAnalysis && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="p-1.5 rounded-lg bg-black/40 border border-slate-800">
              <span className="text-sky-400 font-mono text-[9px] block">
                ERITROSIT DONOR ({selectedDonor})
              </span>
              <p className="text-slate-200 font-semibold truncate">
                Antigen:{' '}
                {donorSpec.antigens.length > 0
                  ? donorSpec.antigens.join(', ')
                  : 'Tidak Ada (H-Antigen)'}
              </p>
            </div>

            <div className="p-1.5 rounded-lg bg-black/40 border border-slate-800">
              <span className="text-rose-400 font-mono text-[9px] block">
                PLASMA RESIPIEN ({selectedRecipient})
              </span>
              <p className="text-slate-200 font-semibold truncate">
                Antibodi:{' '}
                {recipSpec.antibodies.length > 0
                  ? recipSpec.antibodies.join(', ')
                  : 'Tidak Ada'}
                {recipSpec.rh === '-' ? ' (+Sensitif RhD)' : ''}
              </p>
            </div>
          </div>

          {compatible ? (
            <div className="p-2 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-[10px] text-slate-200">
              <span className="font-semibold text-emerald-300 block mb-0.5">
                Transfusi Aman — Aliran Laminar Poiseuille
              </span>
              <ScrollableContentBox maxHeightClass="max-h-20">
                <p className="leading-relaxed text-slate-300">
                  Eritrosit donor ({selectedDonor}) tidak mengekspresikan epitop antigen target antibodi plasma resipien ({selectedRecipient}). Sel donor mengalir secara laminar tanpa aglutinasi maupun lisis komplemen C5b-9.
                </p>
              </ScrollableContentBox>
            </div>
          ) : (
            <div className="p-2 rounded-lg bg-red-950/35 border border-red-500/40 text-[10px] text-slate-200">
              <span className="font-semibold text-red-300 block mb-0.5">
                Reaksi Hemolitik Transfusi Akut:
              </span>
              <ScrollableContentBox maxHeightClass="max-h-20">
                <ul className="list-disc list-inside space-y-0.5 text-red-200 leading-relaxed">
                  {conflicts.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </ScrollableContentBox>
            </div>
          )}

          {/* Forward vs Reverse Typing (Bank Darah) */}
          <div
            data-testid="modal-reverse-typing-card"
            className={`p-2 rounded-lg border text-[10px] space-y-1.5 ${
              typing.isConcordant
                ? 'bg-emerald-950/30 border-emerald-500/30'
                : 'bg-red-950/35 border-red-500/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-white">
                Konfirmasi Forward vs Reverse Typing ({selectedRecipient})
              </span>
              <button
                type="button"
                onClick={onResetReverse}
                className="inline-flex items-center gap-0.5 text-[9px] font-mono text-slate-300 hover:text-white cursor-pointer"
                title="Reset ke hasil serum alami"
              >
                <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                Reset
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1 font-mono text-[9.5px]">
              <button
                type="button"
                data-testid="rev-cell-a1-btn"
                onClick={() => onToggleReverseCell('cellA1')}
                className={`py-1 px-1.5 rounded border text-center font-bold cursor-pointer ${
                  typing.reverseObserved.cellA1
                    ? 'bg-sky-600 text-white border-sky-400'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                Sel A₁: {typing.reverseObserved.cellA1 ? '(+)' : '(−)'}
              </button>
              <button
                type="button"
                data-testid="rev-cell-b-btn"
                onClick={() => onToggleReverseCell('cellB')}
                className={`py-1 px-1.5 rounded border text-center font-bold cursor-pointer ${
                  typing.reverseObserved.cellB
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                Sel B: {typing.reverseObserved.cellB ? '(+)' : '(−)'}
              </button>
              <button
                type="button"
                data-testid="rev-cell-o-btn"
                onClick={() => onToggleReverseCell('cellOControl')}
                className={`py-1 px-1.5 rounded border text-center font-bold cursor-pointer ${
                  typing.reverseObserved.cellOControl
                    ? 'bg-red-600 text-white border-red-400'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                Sel O: {typing.reverseObserved.cellOControl ? '(+)' : '(−)'}
              </button>
            </div>
            <p className={`leading-snug ${typing.isConcordant ? 'text-emerald-300' : 'text-red-200'}`}>
              <strong>{typing.summary}</strong> {typing.resolutionTip}
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export const TransfusionModal: React.FC<TransfusionModalProps> = ({
  isOpen,
  onClose,
  currentRecipient,
  currentDonor,
  colorPalette = 'default',
  onRun3DTransfusion
}) => {
  const [selectedDonor, setSelectedDonor] = useState<BloodType>(currentDonor || 'O-');
  const [selectedRecipient, setSelectedRecipient] = useState<BloodType>(currentRecipient || 'A+');
  const [activeTab, setActiveTab] = useState<TransfusionTab>('matrix');
  const [reverseOverride, setReverseOverride] = useState<{
    cellA1?: boolean;
    cellB?: boolean;
    cellOControl?: boolean;
  }>({});

  const compatible = isTransfusionCompatible(selectedDonor, selectedRecipient);
  const conflicts = getTransfusionConflicts(selectedDonor, selectedRecipient);

  const handleToggleReverseCell = (key: 'cellA1' | 'cellB' | 'cellOControl') => {
    const base = computeTypingConfirmation(selectedRecipient, reverseOverride);
    setReverseOverride((prev) => ({
      ...prev,
      [key]: !base.reverseObserved[key],
    }));
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Matriks Transfusi & Hemolisis 3D"
      subtitle={`Donor ${selectedDonor} → Resipien ${selectedRecipient} · Donor Univ: O−`}
      icon={<Droplets className="w-3.5 h-3.5 text-red-400" />}
      badge={
        <span
          className={`px-1.5 py-0.5 rounded text-[9px] font-display font-bold flex items-center gap-0.5 ${
            compatible
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-red-500/20 text-red-300 border border-red-500/40'
          }`}
        >
          {compatible ? (
            <>
              <CheckCircle2 className="w-2.5 h-2.5" /> AMAN
            </>
          ) : (
            <>
              <ShieldAlert className="w-2.5 h-2.5" /> LISIS
            </>
          )}
        </span>
      }
      subHeader={
        <div className="grid grid-cols-2 gap-1">
          <button
            onClick={() => setActiveTab('matrix')}
            className={`py-1 px-2 rounded text-[10px] font-display font-bold tracking-wide transition-colors cursor-pointer ${
              activeTab === 'matrix'
                ? 'bg-red-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            1. Matriks 8×8 ({selectedDonor} → {selectedRecipient})
          </button>
          <button
            onClick={() => setActiveTab('analysis')}
            className={`py-1 px-2 rounded text-[10px] font-display font-bold tracking-wide transition-colors cursor-pointer ${
              activeTab === 'analysis'
                ? 'bg-red-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            2. Evaluasi Konflik ({compatible ? 'Aman' : `${conflicts.length} Konflik`})
          </button>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="text-[10px] font-mono text-slate-300 truncate">
            <strong className="text-sky-400 font-display">{selectedDonor}</strong> →{' '}
            <strong className="text-rose-400 font-display">{selectedRecipient}</strong>
          </div>
          <button
            onClick={() => onRun3DTransfusion(selectedDonor, selectedRecipient, compatible)}
            className={`px-3 py-1 rounded-lg font-display font-bold text-[10px] tracking-wider text-white flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
              compatible
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-red-600 hover:bg-red-500'
            }`}
          >
            <Play className="w-2.5 h-2.5" />
            {compatible
              ? `Infus Aman (${selectedDonor}→${selectedRecipient}) di 3D`
              : `Simulasikan Lisis (${selectedDonor}→${selectedRecipient}) di 3D`}
          </button>
        </div>
      }
    >
      <TransfusionModalInner
        selectedDonor={selectedDonor}
        setSelectedDonor={setSelectedDonor}
        selectedRecipient={selectedRecipient}
        setSelectedRecipient={setSelectedRecipient}
        compatible={compatible}
        conflicts={conflicts}
        activeTab={activeTab}
        colorPalette={colorPalette}
        reverseOverride={reverseOverride}
        onToggleReverseCell={handleToggleReverseCell}
        onResetReverse={() => setReverseOverride({})}
      />
    </ModalShell>
  );
};
