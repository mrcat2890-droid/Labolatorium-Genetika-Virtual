import React from 'react';
import { Download } from 'lucide-react';

export const ExportTab: React.FC = () => {
  return (
    <div className="space-y-3 text-center py-3">
      <Download className="w-8 h-8 mx-auto text-indigo-400" />
      <h3 className="text-xs font-extrabold">Studio Ekspor Mode Lab</h3>
      <p className="text-[11px] hud-muted leading-relaxed">
        Ekspor snapshot <strong>PNG 1× / 2×</strong>, telemetri sitogenetika{' '}
        <strong>.CSV</strong>, serta laporan konfigurasi kariotipe <strong>.JSON</strong> akan
        aktif penuh pada <strong>Fase 6</strong>.
      </p>
    </div>
  );
};
