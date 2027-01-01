import React, { useState } from 'react';
import { Box, Camera, FileJson, FileSpreadsheet, Link2, Printer } from 'lucide-react';
import { getPartColorHex } from '../../utils/palette';
import {
  generateChromosomeCsvContent,
  generateChromosomeJsonContent,
  triggerDataUrlDownload,
  triggerFileDownload,
} from '../../utils/scienceExport';
import type {
  MeasurementResult,
  MorphologyId,
  StructuralMutationId,
  VisualModeId,
} from '../../types/chromosome';

interface ExportTabProps {
  morphology: MorphologyId;
  mutation: StructuralMutationId;
  visualMode: VisualModeId;
  colorblindMode: boolean;
  measurementResult: MeasurementResult | null;
  onCapturePng: (scale: 1 | 2) => string | null;
  onExportGlb: (filename: string) => Promise<void>;
  onExportStl: (filename: string) => void;
  onCopyShareLink?: () => void;
  onNotify?: (msg: string) => void;
}

/**
 * Mode Lab Export Studio (1:1 parity with DNA 3D ExportTab.tsx):
 * PNG 1×/2× HD + CSV + JSON + GLB (Blender/Web) + STL (3D Printing).
 */
export const ExportTab: React.FC<ExportTabProps> = ({
  morphology,
  mutation,
  visualMode,
  colorblindMode,
  measurementResult,
  onCapturePng,
  onExportGlb,
  onExportStl,
  onCopyShareLink,
  onNotify,
}) => {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const notify = (msg: string) => {
    setStatus(msg);
    onNotify?.(msg);
    setTimeout(() => setStatus(null), 2600);
  };

  const handlePng = (scale: 1 | 2) => {
    const dataUrl = onCapturePng(scale);
    if (!dataUrl) {
      notify('Kanvas 3D belum siap.');
      return;
    }
    triggerDataUrlDownload(dataUrl, `kromo-lab-${morphology}-${mutation}-${scale}x.png`);
    notify(`Snapshot PNG ${scale}× berhasil diunduh!`);
  };

  const handleCsv = () => {
    const csv = generateChromosomeCsvContent({
      morphology,
      mutation,
      visualMode,
      colorblindMode,
      measurementResult,
    });
    triggerFileDownload(csv, `kromo-lab-${morphology}-${mutation}.csv`, 'text/csv;charset=utf-8');
    notify('Telemetri sitogenetika .CSV diunduh!');
  };

  const handleJson = () => {
    const json = generateChromosomeJsonContent({
      morphology,
      mutation,
      visualMode,
      colorblindMode,
      measurementResult,
    });
    triggerFileDownload(
      json,
      `kromo-lab-${morphology}-${mutation}.json`,
      'application/json;charset=utf-8',
    );
    notify('Laporan kariotipe .JSON diunduh!');
  };

  const handleGlb = async () => {
    setBusy(true);
    try {
      await onExportGlb(`kromo-lab-${morphology}-${mutation}.glb`);
      notify('Model 3D .GLB siap dibuka di Blender!');
    } catch {
      notify('Ekspor .GLB gagal — coba ulangi.');
    } finally {
      setBusy(false);
    }
  };

  const handleStl = () => {
    try {
      onExportStl(`kromo-lab-${morphology}-${mutation}.stl`);
      notify('File .STL siap untuk 3D printing!');
    } catch {
      notify('Ekspor .STL gagal — coba ulangi.');
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          01. Snapshot 3D Sinkron
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handlePng(1)}
            className="rounded-xl py-2 px-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> PNG 1×
          </button>
          <button
            type="button"
            onClick={() => handlePng(2)}
            className="rounded-xl py-2 px-2 text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> PNG 2× HD
          </button>
        </div>
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          02. Model 3D (Blender / Print)
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleGlb}
            className="hud-card rounded-xl py-2 px-2 text-xs font-bold flex items-center justify-center gap-1.5 hover:ring-1 hover:ring-amber-400 cursor-pointer disabled:opacity-50"
          >
            <Box className="w-3.5 h-3.5 text-amber-400" /> .GLB
          </button>
          <button
            type="button"
            onClick={handleStl}
            className="hud-card rounded-xl py-2 px-2 text-xs font-bold flex items-center justify-center gap-1.5 hover:ring-1 hover:ring-cyan-400 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-cyan-400" /> .STL
          </button>
        </div>
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          03. Laporan Sitogenetika
        </p>
        <div className="grid gap-1.5">
          <button
            type="button"
            onClick={handleCsv}
            className="hud-card rounded-xl py-2 px-3 text-xs font-bold flex items-center justify-between hover:ring-1 hover:ring-emerald-400 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" /> Ekspor Metrik .CSV
            </span>
            <span className="text-[10px] hud-muted">CI, r, ISCN</span>
          </button>
          <button
            type="button"
            onClick={handleJson}
            className="hud-card rounded-xl py-2 px-3 text-xs font-bold flex items-center justify-between hover:ring-1 hover:ring-sky-400 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <FileJson className="w-4 h-4 text-sky-400" /> Ekspor Laporan .JSON
            </span>
            <span className="text-[10px] hud-muted">Struktur penuh</span>
          </button>
        </div>
      </div>

      {onCopyShareLink && (
        <button
          type="button"
          onClick={onCopyShareLink}
          className="w-full hud-card rounded-xl py-2 px-3 text-[11px] font-bold flex items-center justify-center gap-1.5 border border-amber-400/40 text-amber-300 hover:bg-amber-500/15 cursor-pointer"
        >
          <Link2 className="w-3.5 h-3.5" /> Salin Link Kelas (Mode Guru)
        </button>
      )}

      <div className="hud-card rounded-xl p-2.5 space-y-2">
        <div className="text-[9.5px] font-bold uppercase tracking-wider hud-muted">
          Legenda &amp; Klasifikasi Sitogenetika
        </div>
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
          {(
            [
              { id: 'parm', label: 'Lengan p' },
              { id: 'qarm', label: 'Lengan q' },
              { id: 'centromere', label: 'Sentromer' },
              { id: 'kinetochore', label: 'Kinetokor' },
              { id: 'telomere', label: 'Telomer' },
              { id: 'bands', label: 'Pita G' },
              { id: 'satellite', label: 'Satelit NOR' },
              { id: 'spindle', label: 'K-Fiber' },
            ] as const
          ).map((item) => (
            <div key={item.id} className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: getPartColorHex(item.id, colorblindMode) }}
              />
              <span className="truncate">{item.label}</span>
            </div>
          ))}
        </div>
        <div className="pt-1 border-t border-slate-500/20">
          <div className="flex items-center justify-between text-[9px] hud-muted mb-1">
            <span>Densitas Giemsa (gneg → gpos100)</span>
            <span className="uppercase">{visualMode}</span>
          </div>
          <div
            className="h-2 w-full rounded-full"
            style={{
              background:
                'linear-gradient(90deg, #e2e8f0 0%, #94a3b8 35%, #475569 70%, #0f172a 100%)',
            }}
          />
        </div>
      </div>

      {status && (
        <div
          role="status"
          className="rounded-xl px-3 py-2 text-[11px] font-semibold bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-center"
        >
          {status}
        </div>
      )}
    </div>
  );
};
