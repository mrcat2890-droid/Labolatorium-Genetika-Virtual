import React, { useState } from 'react';
import { Camera, FileJson, FileSpreadsheet } from 'lucide-react';
import {
  LabExportPayload,
  buildHemodynamicsCsv,
  buildLabReportJson,
  downloadDataUrl,
  downloadTextFile,
} from '../../utils/labExport';

interface LabExportTabProps {
  payload: LabExportPayload;
  onCaptureCanvasPng: (scale: 1 | 2) => string;
}

export const LabExportTab: React.FC<LabExportTabProps> = ({
  payload,
  onCaptureCanvasPng,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2400);
  };

  const btSlug = payload.bloodType.replace('+', 'pos').replace('-', 'neg');

  const handlePng = (scale: 1 | 2) => {
    const dataUrl = onCaptureCanvasPng(scale);
    if (!dataUrl) {
      flash('Gagal mengambil snapshot WebGL.');
      return;
    }
    downloadDataUrl(dataUrl, `hemato-lab-${btSlug}-${scale}x.png`);
    flash(`Snapshot PNG ${scale}× diunduh.`);
  };

  const handleCsv = () => {
    const csv = buildHemodynamicsCsv(payload);
    downloadTextFile(csv, `hemato-lab-hemodinamika-${btSlug}.csv`, 'text/csv;charset=utf-8');
    flash('Telemetri CSV diunduh.');
  };

  const handleJson = () => {
    const json = buildLabReportJson(payload);
    downloadTextFile(json, `hemato-lab-laporan-${btSlug}.json`, 'application/json;charset=utf-8');
    flash('Laporan JSON crossmatch diunduh.');
  };

  return (
    <div
      data-testid="lab-export-tab"
      className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
    >
      <div className="md:col-span-7 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="export-png-1x-btn"
          onClick={() => handlePng(1)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Snapshot PNG 1×</span>
        </button>

        <button
          type="button"
          data-testid="export-png-2x-btn"
          onClick={() => handlePng(2)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Snapshot PNG 2×</span>
        </button>

        <button
          type="button"
          data-testid="export-csv-btn"
          onClick={handleCsv}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ekspor .CSV</span>
        </button>

        <button
          type="button"
          data-testid="export-json-btn"
          onClick={handleJson}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Laporan .JSON</span>
        </button>
      </div>

      <div className="md:col-span-5 hud-card rounded-xl px-3 py-2 text-[10.5px] font-mono text-slate-300 space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sky-400 font-bold">Studio Ekspor Mode Lab</span>
          {statusMsg && (
            <span data-testid="export-status-msg" className="text-emerald-400 font-bold">
              {statusMsg}
            </span>
          )}
        </div>
        <p className="leading-snug text-slate-400">
          PNG merender kanvas 3D murni tanpa overlay HUD. CSV &amp; JSON memuat Re ({payload.metrics.reynoldsNumber}), WSS ({payload.metrics.wallShearStressDynCm2.toFixed(1)} dyn/cm²), μ ({payload.metrics.bloodViscosityCp.toFixed(2)} cP), serta hasil Forward/Reverse Typing ({payload.bloodType}).
        </p>
      </div>
    </div>
  );
};