import React, { useState } from 'react';
import { Camera, FileJson, FileSpreadsheet } from 'lucide-react';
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
}

/**
 * Mode Lab Export Studio (mirrors DNA 3D ExportTab.tsx):
 * Synchronous PNG 1× / 2× snapshot + CSV telemetry + structured JSON report.
 */
export const ExportTab: React.FC<ExportTabProps> = ({
  morphology,
  mutation,
  visualMode,
  colorblindMode,
  measurementResult,
  onCapturePng,
}) => {
  const [status, setStatus] = useState<string | null>(null);

  const notify = (msg: string) => {
    setStatus(msg);
    setTimeout(() => setStatus(null), 2400);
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
            className="rounded-xl py-2.5 px-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> PNG 1×
          </button>
          <button
            type="button"
            onClick={() => handlePng(2)}
            className="rounded-xl py-2.5 px-2 text-xs font-bold bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> PNG 2× HD
          </button>
        </div>
        <p className="text-[10px] hud-muted mt-1.5 leading-snug">
          Dirender sinkron langsung dari WebGL tanpa overhead <code className="font-mono-num">preserveDrawingBuffer</code>.
        </p>
      </div>

      <div className="hud-divider" />

      <div>
        <p className="text-[10.5px] font-bold uppercase tracking-wider hud-muted mb-1.5">
          02. Laporan Sitogenetika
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
