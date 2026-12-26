import { BLOOD_DATA, BloodType } from '../data/bloodSystem';
import { getStudyPredicate } from '../data/studyQuiz';

export interface CertificateInput {
  studentName: string;
  completedMissionCount: number;
  totalMissions: number;
  bestScorePct: number;
  activeBloodType: BloodType;
}

/**
 * Draws a crisp 1200x675 pearl-sky frosted-glass study certificate PNG using Canvas 2D.
 */
export function generateStudyCertificateDataUrl(input: CertificateInput): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Pearl-sky clinical gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 1200, 675);
  bg.addColorStop(0, '#eef7fc');
  bg.addColorStop(0.5, '#dfeff7');
  bg.addColorStop(1, '#fce7ec');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 675);

  // Soft translucent floating orbs
  const orb1 = ctx.createRadialGradient(220, 140, 20, 220, 140, 280);
  orb1.addColorStop(0, 'rgba(14,165,233,0.18)');
  orb1.addColorStop(1, 'rgba(14,165,233,0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, 600, 500);

  const orb2 = ctx.createRadialGradient(990, 530, 20, 990, 530, 290);
  orb2.addColorStop(0, 'rgba(220,38,38,0.15)');
  orb2.addColorStop(1, 'rgba(220,38,38,0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(650, 220, 550, 455);

  // Frosted glass main card
  const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  roundRect(56, 52, 1088, 571, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.stroke();

  // Header kicker
  ctx.textAlign = 'center';
  ctx.fillStyle = '#be123c';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('HEMATO-LAB 3D · SISTEM ABO & RHESUS', 600, 128);

  // Title
  ctx.fillStyle = '#0b2236';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Bukti Belajar Penggolongan Darah', 600, 192);

  // Student Name
  const name = input.studentName.trim() || 'Siswa Penjelajah Hematologi';
  ctx.fillStyle = '#3f5d75';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Diberikan kepada:', 600, 250);

  ctx.fillStyle = '#0b2236';
  ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(name, 600, 304);

  // Divider
  ctx.strokeStyle = 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(300, 336);
  ctx.lineTo(900, 336);
  ctx.stroke();

  // 3 Summary Metric Cards
  const predicate = getStudyPredicate(input.bestScorePct);
  const spec = BLOOD_DATA[input.activeBloodType];
  const cards = [
    { label: 'MISI SELESAI', value: `${input.completedMissionCount}/${input.totalMissions}`, sub: 'Misi Terpandu SMA', color: '#0369a1' },
    { label: 'SKOR TERBAIK', value: `${input.bestScorePct}%`, sub: `Predikat: ${predicate}`, color: '#047857' },
    { label: 'SAMPEL TERAKHIR', value: input.activeBloodType, sub: spec.antigens.length ? `Antigen ${spec.antigens.join('+')}` : 'H-Antigen polos', color: '#be123c' },
  ];

  cards.forEach((c, idx) => {
    const cx = 132 + idx * 324;
    roundRect(cx, 376, 288, 146, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(15,23,42,0.08)';
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(c.label, cx + 144, 412);

    ctx.fillStyle = c.color;
    ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(c.value, cx + 144, 464);

    ctx.fillStyle = '#334155';
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(c.sub, cx + 144, 498);
  });

  // Footer
  const today = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  ctx.fillStyle = '#475569';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(`Tanggal: ${today}  ·  GEN-OS Laboratorium Genetika Virtual`, 600, 578);

  return canvas.toDataURL('image/png');
}

export function downloadStudyCertificate(input: CertificateInput): void {
  const dataUrl = generateStudyCertificateDataUrl(input);
  if (!dataUrl) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `bukti-belajar-hemato-lab-${input.activeBloodType.replace('+', 'pos').replace('-', 'neg')}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
