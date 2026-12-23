export interface StudyProgressSummary {
    studentName: string;
    missionsDone: number;
    totalMissions: number;
    quizBestPct: number;
    builderBestPct: number;
}

const MISSIONS_KEY = 'genos_study_missions_done';
const QUIZ_BEST_KEY = 'genos_quiz_best_pct';
const BUILDER_BEST_KEY = 'genos_base_builder_best';

export function readCompletedMissions(): number[] {
    try {
        const raw = localStorage.getItem(MISSIONS_KEY);
        if (!raw) return [1];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter(n => typeof n === 'number');
    } catch {
        // ignore
    }
    return [1];
}

export function markMissionCompleted(id: number): number[] {
    const prev = new Set(readCompletedMissions());
    prev.add(id);
    const list = Array.from(prev).sort((a, b) => a - b);
    try {
        localStorage.setItem(MISSIONS_KEY, JSON.stringify(list));
    } catch {
        // ignore
    }
    return list;
}

export function readQuizBestPct(): number {
    try {
        return Number(localStorage.getItem(QUIZ_BEST_KEY) || '0') || 0;
    } catch {
        return 0;
    }
}

export function saveQuizBestPct(pct: number): number {
    const best = Math.max(readQuizBestPct(), pct);
    try {
        localStorage.setItem(QUIZ_BEST_KEY, String(best));
    } catch {
        // ignore
    }
    return best;
}

export function readBuilderBestPct(): number {
    try {
        return Number(localStorage.getItem(BUILDER_BEST_KEY) || '0') || 0;
    } catch {
        return 0;
    }
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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
 * Generates a crisp sky-mint glass-themed PNG learning summary card for classroom submission.
 */
export function downloadStudyCertificatePng(summary: StudyProgressSummary): void {
    const W = 1200;
    const H = 675;
    const cvs = document.createElement('canvas');
    cvs.width = W;
    cvs.height = H;
    const ctx = cvs.getContext('2d')!;

    // Bright sky-mint background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#a8dcff');
    bg.addColorStop(0.5, '#dff6fb');
    bg.addColorStop(1, '#c8f2e6');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Decorative soft bubbles
    const orbs = [
        { x: 180, y: 120, r: 160, c: 'rgba(255, 255, 255, 0.35)' },
        { x: 1030, y: 540, r: 210, c: 'rgba(20, 184, 166, 0.16)' },
        { x: 940, y: 140, r: 120, c: 'rgba(14, 165, 233, 0.14)' }
    ];
    orbs.forEach(o => {
        ctx.fillStyle = o.c;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
    });

    // Main frosted glass card
    drawRoundedRect(ctx, 72, 62, W - 144, H - 124, 34);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.stroke();

    // Accent bar
    const bar = ctx.createLinearGradient(120, 0, 420, 0);
    bar.addColorStop(0, '#0ea5e9');
    bar.addColorStop(1, '#14b8a6');
    drawRoundedRect(ctx, 120, 114, 230, 34, 17);
    ctx.fillStyle = bar;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BUKTI BELAJAR DNA 3D', 235, 131);

    // Title & Student name
    ctx.textAlign = 'left';
    ctx.fillStyle = '#071b2d';
    ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(summary.studentName.trim() || 'Siswa Biologi SMA', 120, 210);

    const scoreAvg = Math.round((summary.quizBestPct + summary.builderBestPct + (summary.missionsDone / Math.max(1, summary.totalMissions)) * 100) / 3);
    const badgeText =
        scoreAvg >= 85 ? 'Predikat: Master Genetika'
            : scoreAvg >= 60 ? 'Predikat: Ahli Molekul Muda'
                : 'Predikat: Penjelajah DNA';
    ctx.fillStyle = '#0f766e';
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(badgeText, 120, 256);

    // 3 Metric glass tiles
    const tiles = [
        { label: 'MISI SELESAI', val: `${summary.missionsDone} / ${summary.totalMissions}`, sub: 'Struktur → Dogma Sentral', color: '#0284c7' },
        { label: 'SKOR TERBAIK KUIS', val: `${summary.quizBestPct}%`, sub: 'Bank Soal Dinamis SMA', color: '#0d9488' },
        { label: 'REKOR RAKIT DNA', val: `${summary.builderBestPct}%`, sub: 'Mini-Game Aturan Chargaff', color: '#7c3aed' }
    ];
    tiles.forEach((t, idx) => {
        const tx = 120 + idx * 326;
        const ty = 318;
        drawRoundedRect(ctx, tx, ty, 304, 178, 22);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.stroke();

        ctx.fillStyle = '#47657a';
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillText(t.label, tx + 26, ty + 42);

        ctx.fillStyle = t.color;
        ctx.font = '800 50px "JetBrains Mono", monospace';
        ctx.fillText(t.val, tx + 26, ty + 106);

        ctx.fillStyle = '#334e63';
        ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(t.sub, tx + 26, ty + 148);
    });

    // Footer
    const today = new Date().toLocaleDateString('id-ID', {
        day: 'numeric', month: 'long', year: 'numeric'
    });
    ctx.fillStyle = '#334e63';
    ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`Laboratorium Genetika Virtual (GEN-OS) · HELIX-3D · ${today}`, 120, 558);

    const a = document.createElement('a');
    a.href = cvs.toDataURL('image/png');
    const safeName = (summary.studentName.trim() || 'siswa').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24);
    a.download = `bukti-belajar-dna-${safeName}.png`;
    a.click();
}
