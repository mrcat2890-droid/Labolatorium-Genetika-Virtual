import React, { useEffect, useState } from 'react';

interface TutorialModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const SLIDE_TABS = [
    { id: 1, num: '01', label: 'Geometri Heliks' },
    { id: 2, num: '02', label: 'Alotropi B/A/Z' },
    { id: 3, num: '03', label: 'SantaLucia Tₘ' },
    { id: 4, num: '04', label: 'Lesi & Proses' },
    { id: 5, num: '05', label: 'PDB & Perangkat' }
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose }) => {
    const [currentSlide, setCurrentSlide] = useState(1);

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            else if (e.key === 'ArrowRight') setCurrentSlide(s => Math.min(5, s + 1));
            else if (e.key === 'ArrowLeft') setCurrentSlide(s => Math.max(1, s - 1));
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            id="tutorial-modal"
            className="tutorial-modal-overlay"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="tutorial-card glass-panel" role="dialog" aria-modal="true" aria-labelledby="tutorial-modal-title">
                <div className="tutorial-header">
                    <div className="tutorial-badge-row">
                        <span className="tutorial-step-counter">MODUL 0{currentSlide} / 05</span>
                        <span className="tutorial-badge" id="tutorial-modal-title">
                            Panduan Ilmiah GEN-OS 3D Bio-Core v3
                        </span>
                    </div>
                    <button id="btn-close-tutorial" type="button" className="btn-icon-close" title="Tutup (Esc)" onClick={onClose}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="tutorial-step-tabs" role="tablist">
                    {SLIDE_TABS.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={currentSlide === tab.id}
                            className={`tut-step-tab ${currentSlide === tab.id ? 'active' : ''}`}
                            onClick={() => setCurrentSlide(tab.id)}
                        >
                            <span className="tut-step-num">{tab.num}</span>
                            <span className="tut-step-name">{tab.label}</span>
                        </button>
                    ))}
                </div>

                <div className="tutorial-body">
                    {currentSlide === 1 && (
                        <div className="tutorial-slide active">
                            <div className="tut-slide-header">
                                <span className="tut-slide-kicker">01 · ARSITEKTUR KRISTALOGRAFI</span>
                                <h3 className="tut-slide-title">Geometri Heliks Ganda Antiparalel Akurat</h3>
                                <p className="tut-slide-lead">
                                    Kiralitas D-deoksiribosa dipertahankan melalui rotasi dyad 180° (tanpa pencerminan negatif) dengan sudut puntir eksak per konformasi.
                                </p>
                            </div>
                            <div className="tut-grid">
                                <div className="tut-box"><span className="tut-box-tag">DIMENSI</span><b>B-DNA Kanonik</b><p>Diameter <b>2.0 nm</b>, rise <b>3.38 Å</b>, sudut puntir <b>34.29°/pb</b> (10.5 pb/putaran), pitch <b>3.55 nm</b>.</p></div>
                                <div className="tut-box"><span className="tut-box-tag">LEKUKAN</span><b>Major &amp; Minor Groove</b><p>Offset glikosidik ~136° menghasilkan <b>Major Groove ~2.2 nm</b> dan <b>Minor Groove ~1.2 nm</b>.</p></div>
                                <div className="tut-box tut-box-wide"><span className="tut-box-tag">KONSISTENSI</span><b>Panjang Eksak Sekuens</b><p>Model 3D menampilkan panjang pasangan basa tepat sesuai input pengguna (4–48 pb) dan sinkron 100% dengan ekspor <b>.PDB / .FASTA / .CSV / .JSON</b>.</p></div>
                            </div>
                        </div>
                    )}
                    {currentSlide === 2 && (
                        <div className="tutorial-slide active">
                            <div className="tut-slide-header">
                                <span className="tut-slide-kicker">02 · POLIMORFISME</span>
                                <h3 className="tut-slide-title">Konformasi B-DNA, A-DNA, dan Z-DNA</h3>
                                <p className="tut-slide-lead">Tekan tombol <b>1 / 2 / 3</b> di keyboard atau pilih langsung di tab Struktur.</p>
                            </div>
                            <div className="tut-grid">
                                <div className="tut-box"><span className="tut-box-tag">B-DNA</span><b>+34.29° / pb</b><p>Heliks kanan fisiologis seluler, <b>10.5 pb/putaran</b>.</p></div>
                                <div className="tut-box"><span className="tut-box-tag">A-DNA</span><b>+32.73° / pb</b><p>Terdehidrasi &amp; hibrida RNA, lebar <b>2.3 nm</b>, kemiringan basa <b>19°</b>.</p></div>
                                <div className="tut-box tut-box-wide"><span className="tut-box-tag">Z-DNA</span><b>−30.0° / pb (Kidal)</b><p>Heliks kidal ramping <b>1.8 nm</b>, <b>12 pb/putaran</b> dengan tulang punggung zigzag khas <i>poly(dG-dC)</i>.</p></div>
                            </div>
                        </div>
                    )}
                    {currentSlide === 3 && (
                        <div className="tutorial-slide active">
                            <div className="tut-slide-header">
                                <span className="tut-slide-kicker">03 · BIOFISIKA</span>
                                <h3 className="tut-slide-title">Termodinamika SantaLucia (1998) &amp; Denaturasi</h3>
                                <p className="tut-slide-lead">Menghitung ΔH°, ΔS°, ΔG°₃₇, dan titik leleh Tₘ dengan koreksi garam monovalen <b>[Na⁺]</b> serta divalen <b>[Mg²⁺]</b>.</p>
                            </div>
                            <div className="tut-grid">
                                <div className="tut-box"><span className="tut-box-tag">MELTING</span><b>Denaturasi Berbasis Suhu</b><p>Geser suhu menuju Tₘ pada tab Biofisika untuk melihat segmen kaya A=T dan ujung untai (<i>end-fraying</i>) membuka lebih dulu.</p></div>
                                <div className="tut-box"><span className="tut-box-tag">STABILITAS</span><b>A=T (2 H) vs G≡C (3 H)</b><p>Kandungan GC tinggi menaikkan ΔG°₃₇ dan Tₘ secara drastis.</p></div>
                            </div>
                        </div>
                    )}
                    {currentSlide === 4 && (
                        <div className="tutorial-slide active">
                            <div className="tut-slide-header">
                                <span className="tut-slide-kicker">04 · PATOLOGI &amp; PROSES</span>
                                <h3 className="tut-slide-title">Lesi DNA, Replikasi &amp; Game CRISPR</h3>
                                <p className="tut-slide-lead">Simulasi proses dinamis dan modifikasi molekuler secara real-time.</p>
                            </div>
                            <div className="tut-grid">
                                <div className="tut-box"><span className="tut-box-tag">LESI</span><b>5-mC, CPD &amp; Interkalasi</b><p><b>CPD</b> kini menekuk sumbu heliks atas secara geometris sebesar <b>30°</b>, bukan sekadar pergeseran linear.</p></div>
                                <div className="tut-box"><span className="tut-box-tag">REPLIKASI</span><b>Pecah Memisah &amp; Untai Baru</b><p>Aktifkan mode <b>Replikasi</b> untuk menyaksikan untai DNA pecah memisah membentuk dua garpu, ikatan H putus berpercik, dan nukleotida komplementer baru terbang menyatu membentuk dua dupleks anak.</p></div>
                                <div className="tut-box tut-box-wide"><span className="tut-box-tag">CRISPR VR</span><b>Perbaikan Tepat Lokus + Partikel 3D</b><p>Bidik tepat pasangan basa berpenanda kristal merah untuk memicu ledakan partikel hijau dan menyimpan rekor skor terbaik.</p></div>
                            </div>
                        </div>
                    )}
                    {currentSlide === 5 && (
                        <div className="tutorial-slide active">
                            <div className="tut-slide-header">
                                <span className="tut-slide-kicker">05 · LINTAS PERANGKAT</span>
                                <h3 className="tut-slide-title">Muat .PDB Asli &amp; Optimalisasi Semua Device</h3>
                                <p className="tut-slide-lead">Dirancang halus di <b>Desktop, Tablet, HP, maupun Headset WebXR</b>.</p>
                            </div>
                            <div className="tut-grid">
                                <div className="tut-box"><span className="tut-box-tag">ADAPTIF</span><b>Auto Quality &amp; Dynamic DPR</b><p>Tier <b>Ultra / Sedang / Ringan</b> otomatis memilih resolusi tekstur PBR, jumlah segmen, dan menyesuaikan DPR agar FPS tetap stabil.</p></div>
                                <div className="tut-box"><span className="tut-box-tag">SENTUH</span><b>Gestur Mobile &amp; Tablet</b><p>Cubit 2 jari untuk zoom/pan, dan geser pegangan bawah panel ke bawah untuk menutup laci kontrol.</p></div>
                                <div className="tut-box tut-box-wide"><span className="tut-box-tag">PDB LOADER</span><b>Drag &amp; Drop atau Ambil RCSB</b><p>Tarik berkas <b>.pdb</b> langsung ke kanvas 3D atau klik <b>1BNA / 1D66 / 1ZF1 / 1DCG</b> di tab Struktur.</p></div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="tutorial-footer">
                    <div className="tutorial-dots">
                        {[1, 2, 3, 4, 5].map((idx) => (
                            <span key={idx} className={`dot ${currentSlide === idx ? 'active' : ''}`} onClick={() => setCurrentSlide(idx)} />
                        ))}
                    </div>
                    <div className="tutorial-nav-btns">
                        <button type="button" className="tut-nav-btn secondary" disabled={currentSlide === 1} onClick={() => setCurrentSlide(s => Math.max(1, s - 1))}>
                            Sebelumnya
                        </button>
                        <button type="button" className="tut-nav-btn primary" onClick={() => (currentSlide < 5 ? setCurrentSlide(s => s + 1) : onClose())}>
                            {currentSlide === 5 ? 'Mulai Eksplorasi' : 'Selanjutnya'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
