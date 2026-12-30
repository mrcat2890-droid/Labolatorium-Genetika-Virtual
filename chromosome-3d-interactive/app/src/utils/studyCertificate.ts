import { readBuilderBestAccuracy, readCompletedMissions } from './studyProgress';

const QUIZ_BEST_KEY = 'kromo_lab_quiz_best_pct';

export function readQuizBestPct(): number {
  if (typeof window === 'undefined') return 0;
  try {
    return Number(window.localStorage.getItem(QUIZ_BEST_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}

export function saveQuizBestPct(pct: number): number {
  const best = Math.max(readQuizBestPct(), Math.round(pct));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(QUIZ_BEST_KEY, String(best));
    } catch {
      // ignore storage errors
    }
  }
  return best;
}

export interface StudyCertificateSummary {
  studentName: string;
  missionsDone: number;
  totalMissions: number;
  quizBestPct: number;
  builderBestPct: number;
  activeMorphLabel: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates a crisp 1200×675 pearl–indigo–violet glass learning certificate PNG
 * matching KROMO-LAB 3D's identity (mirrors dna-3d-interactive studyCertificate.ts).
 */
export function downloadStudyCertificatePng(summary: StudyCertificateSummary): void {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#c7d2fe');
  bg.addColorStop(0.5, '#eef2ff');
  bg.addColorStop(1, '#ddd6fe');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft decorative orbs
  const orbs = [
    { x: 170, y: 120, r: 170, c: 'rgba(255,255,255,0.46)' },
    { x: 1040, y: 540, r: 220, c: 'rgba(99,102,241,0.16)' },
    { x: 960, y: 140, r: 130, c: 'rgba(139,92,246,0.15)' },
  ];
  for (const o of orbs) {
    ctx.fillStyle = o.c;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Frosted main card
  drawRoundedRect(ctx, 72, 60, W - 144, H - 120, 34);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.stroke();

  // Accent bar
  const bar = ctx.createLinearGradient(120, 0, 420, 0);
  bar.addColorStop(0, '#4f46e5');
  bar.addColorStop(1, '#7c3aed');
  drawRoundedRect(ctx, 120, 108, 220, 8, 4);
  ctx.fillStyle = bar;
  ctx.fill();

  // Header text
  ctx.fillStyle = '#4338ca';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.fillText('KROMO-LAB 3D · GEN-OS SITOGENETIKA', 120, 152);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 44px Inter, system-ui, sans-serif';
  ctx.fillText('Bukti Belajar Kromosom 3D', 120, 212);

  const displayName = summary.studentName.trim() || 'Pelajar Genetika Virtual';
  ctx.fillStyle = '#312e81';
  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillText(displayName, 120, 276);

  const predicate =
    summary.quizBestPct >= 90
      ? 'Sangat Mahir'
      : summary.quizBestPct >= 75
        ? 'Mahir'
        : summary.quizBestPct >= 50
          ? 'Berkembang'
          : 'Mulai Eksplorasi';
  ctx.fillStyle = '#475569';
  ctx.font = '500 20px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Predikat: ${predicate}  ·  Morfologi terakhir: ${summary.activeMorphLabel}`,
    120,
    316,
  );

  // Metric cards
  const metrics = [
    { label: 'MISI SELESAI', val: `${summary.missionsDone}/${summary.totalMissions}` },
    { label: 'SKOR KUIS TERBAIK', val: `${summary.quizBestPct}%` },
    { label: 'AKURASI TAB SUSUN', val: `${summary.builderBestPct}%` },
  ];
  metrics.forEach((m, i) => {
    const x = 120 + i * 332;
    drawRoundedRect(ctx, x, 366, 296, 134, 22);
    ctx.fillStyle = 'rgba(238, 242, 255, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.22)';
    ctx.stroke();

    ctx.fillStyle = '#4338ca';
    ctx.font = '700 15px Inter, system-ui, sans-serif';
    ctx.fillText(m.label, x + 28, 412);

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 48px Inter, system-ui, sans-serif';
    ctx.fillText(m.val, x + 28, 470);
  });

  // Footer
  const today = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  ctx.fillStyle = '#64748b';
  ctx.font = '500 17px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Diterbitkan lokal dari KROMO-LAB 3D (ISCN 2020) · ${today}`,
    120,
    562,
  );

  const link = document.createElement('a');
  link.download = `bukti-belajar-kromo-lab-${displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function collectCertificateSnapshot(studentName: string, activeMorphLabel: string): StudyCertificateSummary {
  return {
    studentName,
    missionsDone: readCompletedMissions().length,
    totalMissions: 6,
    quizBestPct: readQuizBestPct(),
    builderBestPct: readBuilderBestAccuracy(),
    activeMorphLabel,
  };
}
