import { HemodynamicMetrics, SimulationParams } from '../simulation/hemodynamics';
import { StudyProgress, getStudyPredicate } from '../data/studyQuiz';

export interface CertificateInput {
  studentName: string;
  progress: StudyProgress;
  params: SimulationParams;
  metrics: HemodynamicMetrics;
  issuedAt?: Date;
}

export function formatCertificateSummary(input: CertificateInput) {
  const cleanName = input.studentName.trim().slice(0, 48) || 'Siswa Pembelajar SMA';
  const missionsCount = input.progress.completedMissions.length;
  const bestScore = input.progress.bestScorePct;
  const predicate = getStudyPredicate(bestScore, missionsCount);
  const dateLabel = (input.issuedAt ?? new Date()).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return {
    cleanName,
    missionsLabel: `${missionsCount} / 6`,
    scoreLabel: bestScore === null ? 'Belum Kuis' : `${bestScore}%`,
    predicate,
    dateLabel,
    scenarioLine: `HbS ${Math.round(input.params.deformationSeverity)}% · SpO₂ ${Math.round(input.params.oxygenSaturation)}% · BP ${Math.round(input.params.bloodPressure)} mmHg · Hct ${Math.round(input.params.hematocrit)}% · Viskositas ${input.metrics.effectiveViscosity.toFixed(1)} cP`,
  };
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
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates a crisp 1200×675 pearl–sky frosted glass PNG learning evidence card.
 */
export async function downloadStudyCertificatePng(
  input: CertificateInput,
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const info = formatCertificateSummary(input);

  // Soft pearl-sky-rose background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#d8eef9');
  bg.addColorStop(0.52, '#f0f8fc');
  bg.addColorStop(1, '#fce7f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient soft geometric erythrocyte glow rings
  ctx.save();
  ctx.globalAlpha = 0.25;
  const drawOrb = (cx: number, cy: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawOrb(180, 140, 260, '#38bdf8');
  drawOrb(1040, 520, 290, '#fb7185');
  drawOrb(940, 110, 200, '#5eead4');
  ctx.restore();

  // Frosted Glass Main Card
  drawRoundedRect(ctx, 56, 48, W - 112, H - 96, 36);
  const cardGrad = ctx.createLinearGradient(56, 48, W - 56, H - 48);
  cardGrad.addColorStop(0, 'rgba(255,255,255,0.82)');
  cardGrad.addColorStop(1, 'rgba(240,249,255,0.68)');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.stroke();

  // Top Kicker Badge
  drawRoundedRect(ctx, 415, 92, 370, 40, 20);
  ctx.fillStyle = 'rgba(14,165,233,0.14)';
  ctx.fill();
  ctx.font = '700 15px monospace';
  ctx.fillStyle = '#0369a1';
  ctx.textAlign = 'center';
  ctx.fillText('SICKLE-MUT 3D · BUKTI BELAJAR', W / 2, 118);

  // Main Title
  ctx.font = '700 44px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#0b2236';
  ctx.fillText('Sertifikat Eksplorasi Sel Sabit', W / 2, 192);

  ctx.font = '400 20px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#36566e';
  ctx.fillText('Diberikan kepada', W / 2, 238);

  // Student Name
  ctx.font = '700 48px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#be123c';
  ctx.fillText(info.cleanName, W / 2, 298);

  // Predicate Pill
  drawRoundedRect(ctx, 410, 322, 380, 44, 22);
  ctx.fillStyle = 'rgba(16,185,129,0.16)';
  ctx.fill();
  ctx.font = '700 19px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#047857';
  ctx.fillText(`Predikat: ${info.predicate}`, W / 2, 351);

  // 3 KPI Glass Tiles
  const tiles = [
    { label: 'Misi Terpandu Selesai', value: info.missionsLabel, accent: '#0284c7' },
    { label: 'Skor Kuis Terbaik', value: info.scoreLabel, accent: '#be123c' },
    { label: 'Tanggal Eksplorasi', value: info.dateLabel, accent: '#0f766e' },
  ];
  const tileW = 312;
  const gap = 24;
  const startX = (W - (tileW * 3 + gap * 2)) / 2;
  tiles.forEach((tile, idx) => {
    const x = startX + idx * (tileW + gap);
    const y = 398;
    drawRoundedRect(ctx, x, y, tileW, 110, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(148,163,184,0.28)';
    ctx.stroke();

    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#426179';
    ctx.fillText(tile.label, x + tileW / 2, y + 38);

    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = tile.accent;
    ctx.fillText(tile.value, x + tileW / 2, y + 80);
  });

  // Scenario Summary Strip
  drawRoundedRect(ctx, 110, 532, W - 220, 48, 16);
  ctx.fillStyle = 'rgba(15,23,42,0.05)';
  ctx.fill();
  ctx.font = '600 16px monospace';
  ctx.fillStyle = '#1e3a52';
  ctx.fillText(`Ringkasan Eksperimen: ${info.scenarioLine}`, W / 2, 562);

  // Footer
  ctx.font = '400 14px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#4b6b83';
  ctx.fillText(
    'Gen HBB RefSeq NM_000518.5:c.20A>T · p.Glu7Val (Glu6Val) · Simulasi Hemodinamika Anemia Sel Sabit',
    W / 2,
    604,
  );

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const safeFile = info.cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28) || 'siswa';
  link.download = `bukti-belajar-sel-sabit-${safeFile}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
