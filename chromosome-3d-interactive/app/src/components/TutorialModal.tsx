import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
}

const SLIDES = [
  {
    kicker: '01 · ARSITEKTUR KROMATIN MODERN',
    title: 'Loop Kondensin II/I pada Serat 10–11 nm',
    lead: 'Model kromosom metafase modern menggantikan mitos serat kaku 30 nm dengan susunan lup dinamis yang diorganisasi kompleks kondensin.',
    cards: [
      {
        badge: 'SCAFFOLD',
        title: 'Kondensin II & I',
        body: 'Kondensin II membentuk lup sumbu dalam (~400 kb), sedangkan kondensin I memecahnya menjadi sub-lup padat (~80 kb) di sepanjang kromatid.',
      },
      {
        badge: 'NUKLEOSOM',
        title: 'Partikel Inti 11 nm',
        body: 'DNA melilit oktamer histon (ref. PDB:1AOI / Luger 1997). Aktifkan mode Hierarki Kromatin untuk melihat manik nukleosom di dalam lengan.',
      },
      {
        badge: 'SENTROMER',
        title: 'Varian Histon CENP-A',
        body: 'Sentromer ditandai nukleosom CENP-A (ref. PDB:3AN2 / Tachiwana 2011) yang merekrut jaringan kinetokor KMN untuk pengikatan mikrotubulus.',
      },
      {
        badge: 'TELOMER',
        title: 'Tutup (TTAGGG)ₙ & T-Loop',
        body: 'Kompleks shelterin (TRF2) membentuk T-loop di ujung lengan — termasuk di ujung satelit distal pada kromosom akrosentris NOR.',
      },
    ],
  },
  {
    kicker: '02 · MORFOLOGI LEVAN (1964)',
    title: 'Metasentris, Submetasentris, dan Akrosentris',
    lead: 'Tekan tombol 1 / 2 / 3 pada keyboard atau pilih langsung di tab Struktur untuk membandingkan posisi sentromer.',
    cards: [
      {
        badge: 'CI ~48.4%',
        title: '1 · Metasentris',
        body: 'Lengan p dan q hampir sama panjang (rasio q/p ~1.07). Contoh pada kariotipe manusia: kromosom 1, 3, 16, 19, dan 20.',
      },
      {
        badge: 'CI ~27.2%',
        title: '2 · Submetasentris',
        body: 'Sentromer sedikit bergeser ke arah p (rasio q/p ~2.68). Contoh: kromosom 2, 4–12, 17, 18, dan X.',
      },
      {
        badge: 'CI ~11.3%',
        title: '3 · Akrosentris + NOR',
        body: 'Hanya autosom grup D & G (13, 14, 15, 21, 22) yang memiliki tangkai satelit NOR pengkode rRNA; kromosom Y akrosentris tanpa NOR.',
      },
      {
        badge: 'ISCN 2020',
        title: 'Indeks Sentromer Live',
        body: 'Rumus CI = p / (p + q) × 100%. Gunakan Kalkulator Ideogram di tab Biofisika untuk menguji batas Levan secara interaktif.',
      },
    ],
  },
  {
    kicker: '03 · BIOFISIKA & PEMISAHAN MITOSIS',
    title: 'Kurva Anafase, Alat Ukur & Irisan 3D',
    lead: 'Eksplorasi mekanika segregasi kromatid saudara secara real-time maupun presisi ukuran dalam µm dan nm.',
    cards: [
      {
        badge: 'ANAFASE',
        title: 'Pemotongan Kohesin → K-Fiber',
        body: 'Geser kurva SVG Anafase untuk mengamati pemotongan cincin kohesin oleh separase diikuti tarikan mikrotubulus K-fiber ke dua kutub.',
      },
      {
        badge: 'UKUR 3D',
        title: 'Jarak & Sudut (µm / nm)',
        body: 'Pilih mode Jarak (2 titik) atau Sudut (3 titik) di tab Biofisika, lalu bandingkan dengan acuan morfometri Levan 1964.',
      },
      {
        badge: 'CLIP PLANE',
        title: 'Potongan Penampang X/Y/Z',
        body: 'Iris kromatid secara real-time di tab Optik. Gunakan tombol Balik Sisi untuk membalik arah potongan tanpa mengklik area tersembunyi.',
      },
      {
        badge: 'SKALA LIVE',
        title: 'Metric Scale Bar (µm)',
        body: 'Penggaris metrik kanan bawah otomatis berubah mengikuti jarak zoom dan FOV kamera (kromosom metafase manusia ~2–10 µm).',
      },
    ],
  },
  {
    kicker: '04 · MUTASI STRUKTURAL & SPLIT VIEW',
    title: 'Kelainan Klinis ISCN & Mode Bandingkan',
    lead: 'Gunakan Lab Mini Mutasi atau Bandingkan 2× (1 WebGLRenderer) untuk mengamati perubahan morfologi berdampingan.',
    cards: [
      {
        badge: 'DELESI',
        title: '46,XY,del(5)(p15.2)',
        body: 'Delesi terminal lengan pendek kromosom 5 yang menyebabkan sindrom Cri-du-chat dengan pemendekan lengan p.',
      },
      {
        badge: 'INVERSI',
        title: '46,XY,inv(9)(p11q13)',
        body: 'Inversi perisentrik di sekitar sentromer kromosom 9 — varian polimorfik yang mengubah posisi pita relatif.',
      },
      {
        badge: 'FUSI',
        title: '45,XY,rob(14;21)(q10;q10)',
        body: 'Translokasi Robertsonik menyatukan lengan panjang dua akrosentris sambil kehilangan lengan pendek satelit NOR.',
      },
      {
        badge: 'PHILADELPHIA',
        title: '46,XY,t(9;22)(q34.1;q11.2)',
        body: 'Translokasi resiprokal pembentuk gen fusi BCR::ABL1 pada leukemia mieloid kronis (CML).',
      },
    ],
  },
  {
    kicker: '05 · EKSPOR, PDB & PINTASAN CEPAT',
    title: 'Kristal RCSB, Ekspor 3D & Shortcut Keyboard',
    lead: 'Rancang presentasi kelas maupun aset cetak 3D langsung dari browser tanpa instalasi tambahan.',
    cards: [
      {
        badge: 'DRAG & DROP',
        title: 'Muat .PDB & .JSON Lokal',
        body: 'Seret file kristal .pdb (mis. 1AOI / 3AN2) atau laporan .json KROMO-LAB langsung ke atas kanvas 3D.',
      },
      {
        badge: 'EKSPOR',
        title: 'PNG 2×, .CSV, .JSON, .GLB, .STL',
        body: 'Unduh tangkapan HD, laporan ISCN, file Blender (.glb), hingga model cetak 3D (.stl) dari tab Ekspor.',
      },
      {
        badge: 'KEYBOARD',
        title: 'R · Spasi · 1/2/3 · Shift+G',
        body: 'R: Reset kamera · Spasi: Play/Pause putar · 1/2/3: Ganti morfologi · Shift+G: Mode Guru · Esc: Tutup / keluar Zen.',
      },
      {
        badge: 'AKSESIBILITAS',
        title: 'Okabe-Ito & Kualitas Adaptif',
        body: 'Aktifkan palet ramah buta warna Okabe-Ito di Header/Optik serta tier Auto/Ultra/Sedang/Ringan sesuai perangkat.',
      },
    ],
  },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ open, onClose }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((v) => Math.min(SLIDES.length - 1, v + 1));
      else if (e.key === 'ArrowLeft') setIndex((v) => Math.max(0, v - 1));
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const slide = SLIDES[index];
  const isFirst = index === 0;
  const isLast = index === SLIDES.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Anatomi Kromosom"
      onClick={onClose}
    >
      <div
        className="tutorial-card-surface w-full max-w-2xl rounded-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-start justify-between gap-2 px-5 sm:px-6 pt-5 pb-3 border-b border-indigo-400/20">
          <div>
            <span className="text-[10px] font-extrabold tracking-widest uppercase text-indigo-400">
              {slide.kicker}
            </span>
            <h2 className="text-base sm:text-lg font-bold mt-0.5">{slide.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="w-8 h-8 rounded-full flex items-center justify-center hud-card hover:opacity-80 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="thin-scroll flex-1 min-h-0 overflow-y-auto pl-5 sm:pl-6 pr-3 sm:pr-4 mr-1 my-1 py-3">
          <p className="text-xs sm:text-sm leading-relaxed hud-muted">{slide.lead}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
            {slide.cards.map((card) => (
              <div key={card.title} className="hud-card rounded-xl p-3">
                <span className="inline-block px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[9px] font-extrabold tracking-wider mb-1">
                  {card.badge}
                </span>
                <strong className="text-xs sm:text-[13px] font-bold block mb-1">{card.title}</strong>
                <p className="text-[11px] leading-relaxed hud-muted">{card.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="shrink-0 flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-indigo-400/20">
          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.kicker}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === index ? 'w-6 bg-indigo-500' : 'w-2 bg-slate-400/50'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setIndex((v) => Math.max(0, v - 1))}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold hud-card disabled:opacity-40 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => (isLast ? onClose() : setIndex((v) => v + 1))}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1 cursor-pointer"
            >
              {isLast ? 'Selesai' : 'Lanjut'}
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
