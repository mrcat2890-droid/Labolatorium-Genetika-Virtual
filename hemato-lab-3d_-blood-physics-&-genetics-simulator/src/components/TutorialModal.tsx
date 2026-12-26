import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { ModalShell, ScrollableContentBox, useModalLayout } from './ModalShell';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type TutorialTab = 'abo' | 'physics' | 'nav';

const TutorialModalInner: React.FC<{ activeTab: TutorialTab }> = ({ activeTab }) => {
  const { isCompactView } = useModalLayout();

  const showAbo = !isCompactView || activeTab === 'abo';
  const showPhysics = !isCompactView || activeTab === 'physics';
  const showNav = !isCompactView || activeTab === 'nav';

  return (
    <>
      {showAbo && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-red-400 text-[10px]">
              01. Hukum Landsteiner, ABO (9q34.2) & Rhesus (1p36.11)
            </h3>
            <span className="text-[9px] font-mono text-slate-400">1901</span>
          </div>

          <ScrollableContentBox maxHeightClass="max-h-14">
            <p className="text-[10px] text-slate-300 leading-relaxed">
              Golongan darah ditentukan oleh ekspresi glikoprotein antigen pada membran eritrosit dan antibodi isoaglutinin di dalam plasma darah:
            </p>
          </ScrollableContentBox>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[9px] font-mono">
            <div className="p-1.5 rounded bg-black/40 border border-slate-800">
              <span className="text-sky-400 font-bold block">Golongan A</span>
              <span className="text-slate-300">GalNAc · Anti-B</span>
            </div>
            <div className="p-1.5 rounded bg-black/40 border border-slate-800">
              <span className="text-amber-400 font-bold block">Golongan B</span>
              <span className="text-slate-300">D-Gal · Anti-A</span>
            </div>
            <div className="p-1.5 rounded bg-black/40 border border-slate-800">
              <span className="text-purple-400 font-bold block">Golongan AB</span>
              <span className="text-slate-300">Ag A&B · Tanpa Ab</span>
            </div>
            <div className="p-1.5 rounded bg-black/40 border border-slate-800">
              <span className="text-emerald-400 font-bold block">Golongan O</span>
              <span className="text-slate-300">H-Antigen · Anti-A&B</span>
            </div>
          </div>
        </div>
      )}

      {showPhysics && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1">
          <h3 className="font-display font-bold text-sky-400 text-[10px]">
            02. Geometri Evans & Fung + Fisika Cannon.js
          </h3>
          <ScrollableContentBox
            maxHeightClass="max-h-24"
            className="space-y-1 text-[10px] text-slate-300 leading-relaxed"
          >
            <p>
              Eritrosit dibangun dengan geometri cakram bikonkaf (<strong className="text-white">Persamaan Evans & Fung</strong>), cincin sitoskeleton Spektrin-Aktin, serta epitop 3D: <strong className="text-sky-400">Antigen A (kerucut biru)</strong>, <strong className="text-amber-400">Antigen B (heksagon emas)</strong>, dan <strong className="text-emerald-400">Antigen RhD (kubah hijau)</strong>.
            </p>
            <p>
              Mesin fisika <strong className="text-white">Cannon.js</strong> menghitung aliran parabola Poiseuille, gaya angkat Fahraeus-Lindqvist, bilangan Reynolds (<strong className="text-sky-300">Re</strong>), tegangan geser dinding (<strong className="text-amber-300">WSS</strong>), serta pengikatan silang pentamer IgM dan monomer IgG.
            </p>
          </ScrollableContentBox>
        </div>
      )}

      {showNav && (
        <div className="col-span-12 hud-card rounded-xl p-2 space-y-1">
          <h3 className="font-display font-bold text-amber-400 text-[10px]">
            03. Navigasi Gestur & Lensa Optik (100x–10.000x)
          </h3>
          <ScrollableContentBox maxHeightClass="max-h-24">
            <ul className="text-[10px] space-y-1 list-disc list-inside text-slate-300 leading-relaxed">
              <li>
                <strong className="text-white">Klik Sel Darah 3D (Lock-On):</strong> Mengunci kamera GSAP dan halo berdenyut pada eritrosit bergerak.
              </li>
              <li>
                <strong className="text-white">Zoom Optik (100x–10.000x):</strong> Gunakan gulir mouse, cubit dua jari, atau tombol lensa di dok bawah.
              </li>
              <li>
                <strong className="text-white">Mode Rasio Adaptif:</strong> Gunakan tombol <em>Minimalis / Detail</em> di pojok kanan atas modal untuk menyesuaikan tampilan di semua perangkat.
              </li>
            </ul>
          </ScrollableContentBox>
        </div>
      )}
    </>
  );
};

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<TutorialTab>('abo');

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Panduan Laboratorium 3D"
      subtitle="ABO · RHESUS · CANNON.JS · SHADER MEMBRAN"
      icon={<BookOpen className="w-3.5 h-3.5 text-red-400" />}
      subHeader={
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'abo', label: '1. ABO & Rh' },
              { id: 'physics', label: '2. Fisika 3D' },
              { id: 'nav', label: '3. Navigasi' }
            ] as { id: TutorialTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`py-0.5 px-1 rounded text-[10px] font-display font-bold tracking-wide transition-colors cursor-pointer truncate ${
                activeTab === t.id
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9px] font-mono text-slate-400 truncate">
            [H] Mode Sinema · [Esc] Tutup Panel
          </span>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-display font-bold text-[10px] tracking-wider transition-colors cursor-pointer shrink-0"
          >
            Mengerti
          </button>
        </div>
      }
    >
      <TutorialModalInner activeTab={activeTab} />
    </ModalShell>
  );
};
