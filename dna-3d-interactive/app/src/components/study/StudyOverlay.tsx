import React, { useEffect, useState } from 'react';
import {
    AssemblyModeType,
    BasePairSelectionInfo,
    ComparePresetType,
    ConformationType,
    MolecularConditionType,
    RenderModeType
} from '../../types/dna';
import {
    STUDY_COLOR_LEGEND,
    STUDY_COMPONENT_CARDS,
    STUDY_LESSONS,
    StudyLessonStep
} from '../../data/studyContent';
import { StudyQuiz } from './StudyQuiz';
import { CentralDogmaPanel } from './CentralDogmaPanel';
import { BaseBuilderGame } from './BaseBuilderGame';
import { markMissionCompleted } from '../../utils/studyCertificate';

export type GlassLevelType = 'clear' | 'medium' | 'solid';

type StudyTab = 'lesson' | 'dogma' | 'builder' | 'explore' | 'quiz';

interface StudyOverlayProps {
    conformation: ConformationType;
    renderMode: RenderModeType;
    condition: MolecularConditionType;
    assemblyMode: AssemblyModeType;
    sequence: string;
    temperatureC: number;
    autoRotate: boolean;
    selectedComponentKey: string | null;
    selectedPairInfo: BasePairSelectionInfo | null;
    onApplyLesson: (step: StudyLessonStep) => void;
    onApplySequence: (seq: string) => void;
    onSetBuilderCount: (count: number | null) => void;
    onTriggerBuilderWrong: () => void;
    onSelectConformation: (c: ConformationType) => void;
    onSelectRenderMode: (m: RenderModeType) => void;
    onSelectCondition: (c: MolecularConditionType) => void;
    onChangeAssembly: (a: AssemblyModeType) => void;
    onChangeTemp: (t: number) => void;
    onToggleRotate: () => void;
    onResetCamera: () => void;
    onSelectComponent: (key: string | null) => void;
    onSwitchToLab: () => void;
    onToggleVr: () => void;
    isTeacherMode?: boolean;
    isPresentationMode?: boolean;
    initialMissionId?: number;
    onMissionChange?: (missionId: number) => void;
    onCopyShareLink?: () => void;
    onTogglePresentation?: () => void;
    colorblindMode: boolean;
    onToggleColorblind: () => void;
    glassLevel: GlassLevelType;
    onChangeGlassLevel: (level: GlassLevelType) => void;
    comparePreset: ComparePresetType;
    onChangeCompare: (preset: ComparePresetType) => void;
    highlightedCodonIndex: number | null;
    onHighlightCodon: (codonIdx: number | null) => void;
    onLeftPanelOpenChange?: (open: boolean) => void;
}

export const StudyOverlay: React.FC<StudyOverlayProps> = ({
    conformation,
    renderMode,
    condition,
    assemblyMode,
    sequence,
    temperatureC,
    autoRotate,
    selectedComponentKey,
    selectedPairInfo,
    onApplyLesson,
    onApplySequence,
    onSetBuilderCount,
    onTriggerBuilderWrong,
    onSelectConformation,
    onSelectRenderMode,
    onSelectCondition,
    onChangeAssembly,
    onChangeTemp,
    onToggleRotate,
    onResetCamera,
    onSelectComponent,
    onSwitchToLab,
    onToggleVr,
    isTeacherMode = false,
    isPresentationMode = false,
    initialMissionId,
    onMissionChange,
    onCopyShareLink,
    onTogglePresentation,
    colorblindMode,
    onToggleColorblind,
    glassLevel,
    onChangeGlassLevel,
    comparePreset,
    onChangeCompare,
    highlightedCodonIndex,
    onHighlightCodon,
    onLeftPanelOpenChange
}) => {
    const [activeTab, setActiveTab] = useState<StudyTab>('lesson');
    const [lessonIdx, setLessonIdx] = useState(() =>
        initialMissionId ? Math.max(0, Math.min(STUDY_LESSONS.length - 1, initialMissionId - 1)) : 0
    );
    const [panelHidden, setPanelHidden] = useState(false);

    // Notify parent so tablet/portrait viewports shift DNA right into unobstructed canvas space!
    useEffect(() => {
        onLeftPanelOpenChange?.(!panelHidden);
        return () => onLeftPanelOpenChange?.(false);
    }, [panelHidden, onLeftPanelOpenChange]);

    // Auto-collapse left sidebar when entering Dual Helix Split View so both helices sit unobstructed!
    useEffect(() => {
        if (comparePreset !== 'off') {
            setPanelHidden(true);
        }
    }, [comparePreset]);

    const step = STUDY_LESSONS[lessonIdx];
    const cardInfo = selectedComponentKey ? STUDY_COMPONENT_CARDS[selectedComponentKey] || null : null;

    const goToStep = (nextIdx: number) => {
        const clamped = Math.max(0, Math.min(STUDY_LESSONS.length - 1, nextIdx));
        setLessonIdx(clamped);
        const lesson = STUDY_LESSONS[clamped];
        markMissionCompleted(lesson.id);
        onMissionChange?.(lesson.id);
        onApplyLesson(lesson);
    };

    // Wireless presenter clicker / arrow key support while Presentation Mode is active
    useEffect(() => {
        if (!isPresentationMode) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight' || e.key === 'PageDown') {
                e.preventDefault();
                goToStep(lessonIdx + 1);
            } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
                e.preventDefault();
                goToStep(lessonIdx - 1);
            } else if (e.key === 'Escape') {
                onTogglePresentation?.();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isPresentationMode, lessonIdx]);

    return (
        <>
            {/* Clean Friendly Top Bar */}
            <header className="study-header">
                <div className="study-header-inner">
                    <div className="study-brand">
                        <a
                            href="../index.html"
                            className="header-back-link"
                            title="Kembali ke Beranda GEN-OS"
                            aria-label="Kembali ke Beranda Laboratorium Genetika Virtual"
                        >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <line x1="19" y1="12" x2="5" y2="12" />
                                <polyline points="12 19 5 12 12 5" />
                            </svg>
                            <span>Beranda</span>
                        </a>
                        <span className="study-brand-dot" aria-hidden="true" />
                        <div className="study-brand-text">
                            <strong>Belajar DNA 3D</strong>
                            <span>Media Pembelajaran Interaktif SMA</span>
                        </div>
                    </div>

                    <div className="mode-switch-pill" role="group" aria-label="Pilih Mode Tampilan">
                        <button type="button" className="mode-switch-btn active">Belajar</button>
                        <button type="button" className="mode-switch-btn" onClick={onSwitchToLab}>Mode Lab</button>
                    </div>

                    <div className="study-header-actions">
                        {isTeacherMode && onCopyShareLink && (
                            <button
                                type="button"
                                className="header-btn teacher-pill-btn"
                                onClick={onCopyShareLink}
                                title="Salin link tampilan ini untuk siswa (tanpa tombol guru)"
                            >
                                Salin Link
                            </button>
                        )}
                        {isTeacherMode && onTogglePresentation && (
                            <button
                                type="button"
                                className={`header-btn teacher-pill-btn ${isPresentationMode ? 'is-active' : ''}`}
                                onClick={onTogglePresentation}
                                title="Mode Presentasi / Proyektor Kelas"
                            >
                                {isPresentationMode ? 'Keluar Presentasi' : 'Presentasi'}
                            </button>
                        )}
                        <button
                            type="button"
                            className="header-btn"
                            onClick={() => setPanelHidden(h => !h)}
                        >
                            {panelHidden ? 'Buka Panel' : 'Sembunyikan Panel'}
                        </button>
                        <button
                            type="button"
                            className="header-btn"
                            onClick={() => {
                                setPanelHidden(false);
                                setActiveTab('quiz');
                            }}
                        >
                            Kuis
                        </button>
                        <button type="button" className="header-btn" onClick={onToggleVr}>
                            VR
                        </button>
                    </div>
                </div>
            </header>

            {/* Single Clean Friendly Left Card */}
            {!panelHidden && (
                <aside
                    className="study-left-card glass-panel"
                    aria-label="Panduan Belajar DNA"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="study-tabs is-5col" role="tablist">
                        {[
                            { key: 'lesson', label: 'Misi' },
                            { key: 'dogma', label: 'Dogma' },
                            { key: 'builder', label: 'Rakit' },
                            { key: 'explore', label: 'Coba' },
                            { key: 'quiz', label: 'Kuis' }
                        ].map(t => (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === t.key}
                                className={`study-tab-btn ${activeTab === t.key ? 'active' : ''}`}
                                onClick={() => setActiveTab(t.key as StudyTab)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    <div className="study-card-body">
                        {activeTab === 'lesson' && (
                            <div className="study-lesson-view">
                                <div className="study-mission-top">
                                    <span className="study-mission-badge">{step.badge}</span>
                                    <div className="study-step-dots">
                                        {STUDY_LESSONS.map((s, idx) => (
                                            <button
                                                key={s.id}
                                                type="button"
                                                className={`study-dot ${idx === lessonIdx ? 'active' : idx < lessonIdx ? 'done' : ''}`}
                                                onClick={() => goToStep(idx)}
                                                aria-label={`Buka Misi ${s.id}`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <h2 className="study-lesson-title">{step.title}</h2>
                                <p className="study-lesson-text">{step.summary}</p>

                                <div className="study-callout-box study-callout-tip">
                                    <strong>Coba ini:</strong> {step.tip}
                                </div>
                                <div className="study-callout-box study-callout-fact">
                                    <strong>Tahukah kamu?</strong> {step.funFact}
                                </div>

                                {step.id === 5 && (
                                    <div className="study-grid-2">
                                        <button
                                            type="button"
                                            className={`study-pill-btn ${condition === 'thymine_dimer' ? 'active' : ''}`}
                                            onClick={() => onSelectCondition('thymine_dimer')}
                                        >
                                            Beri Sinar UV
                                        </button>
                                        <button
                                            type="button"
                                            className={`study-pill-btn study-ner-btn ${condition === 'normal' ? '' : 'is-pulse'}`}
                                            onClick={() => onSelectCondition('normal')}
                                        >
                                            Perbaiki DNA (NER)
                                        </button>
                                    </div>
                                )}

                                <div className="study-legend-strip">
                                    {STUDY_COLOR_LEGEND.map(item => (
                                        <button
                                            key={item.key}
                                            type="button"
                                            className="study-legend-chip"
                                            onClick={() => onSelectComponent(item.key)}
                                        >
                                            <span className="study-legend-dot" style={{ backgroundColor: item.color }} />
                                            <span>{item.label}</span>
                                        </button>
                                    ))}
                                </div>

                                <div className="study-lesson-nav">
                                    <button
                                        type="button"
                                        className="study-btn-secondary"
                                        disabled={lessonIdx === 0}
                                        onClick={() => goToStep(lessonIdx - 1)}
                                    >
                                        ← Kembali
                                    </button>
                                    {lessonIdx < STUDY_LESSONS.length - 1 ? (
                                        <button
                                            type="button"
                                            className="study-btn-primary"
                                            onClick={() => goToStep(lessonIdx + 1)}
                                        >
                                            Lanjut →
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            className="study-btn-primary"
                                            onClick={() => setActiveTab('dogma')}
                                        >
                                            Coba Dogma Sentral →
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {activeTab === 'dogma' && (
                            <CentralDogmaPanel
                                sequence={sequence}
                                assemblyMode={assemblyMode}
                                onApplySequence={onApplySequence}
                                onChangeAssembly={onChangeAssembly}
                                onSelectComponent={onSelectComponent}
                                highlightedCodonIndex={highlightedCodonIndex}
                                onHighlightCodon={onHighlightCodon}
                            />
                        )}

                        {activeTab === 'builder' && (
                            <BaseBuilderGame
                                onApplySequence={onApplySequence}
                                onChangeAssembly={onChangeAssembly}
                                onSetBuilderCount={onSetBuilderCount}
                                onTriggerWrong={onTriggerBuilderWrong}
                            />
                        )}

                        {activeTab === 'explore' && (
                            <div className="study-explore-view">
                                <div className="study-group">
                                    <span className="study-group-label">1. Aksi DNA</span>
                                    <div className="study-grid-2">
                                        {[
                                            { key: 'assembled', label: 'Utuh' },
                                            { key: 'unzipped', label: 'Buka Ritsleting' },
                                            { key: 'replication', label: 'Menggandakan Diri' },
                                            { key: 'transcription', label: 'Salin mRNA' },
                                            { key: 'melting', label: 'Dipanaskan' }
                                        ].map(a => (
                                            <button
                                                key={a.key}
                                                type="button"
                                                className={`study-pill-btn ${assemblyMode === a.key ? 'active' : ''}`}
                                                style={a.key === 'melting' ? { gridColumn: '1 / -1' } : undefined}
                                                onClick={() => onChangeAssembly(a.key as AssemblyModeType)}
                                            >
                                                {a.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="study-group">
                                    <div className="study-slider-head">
                                        <span className="study-group-label">Suhu Sekitar</span>
                                        <b>{temperatureC}°C</b>
                                    </div>
                                    <input
                                        id="study-temp-slider"
                                        name="studyTemperatureC"
                                        type="range"
                                        min={25}
                                        max={95}
                                        step={1}
                                        value={temperatureC}
                                        className="study-slider"
                                        onChange={(e) => {
                                            const val = Number(e.target.value);
                                            onChangeTemp(val);
                                            if (val >= 58 && assemblyMode === 'assembled') {
                                                onChangeAssembly('melting');
                                            }
                                        }}
                                    />
                                    <div className="study-slider-hints">
                                        <span>Dingin</span>
                                        <span>Tubuh (37°C)</span>
                                        <span>Panas</span>
                                    </div>
                                </div>

                                <div className="study-group">
                                    <span className="study-group-label">2. Bentuk Pilinan</span>
                                    <div className="study-grid-3">
                                        {[
                                            { key: 'B', label: 'Normal (B)' },
                                            { key: 'A', label: 'Rapat (A)' },
                                            { key: 'Z', label: 'Kidal (Z)' }
                                        ].map(c => (
                                            <button
                                                key={c.key}
                                                type="button"
                                                className={`study-pill-btn ${conformation === c.key ? 'active' : ''}`}
                                                onClick={() => onSelectConformation(c.key as ConformationType)}
                                            >
                                                {c.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="study-group">
                                    <span className="study-group-label">3. Gaya Gambar</span>
                                    <div className="study-grid-2">
                                        {[
                                            { key: 'bio', label: 'Pita & Cincin' },
                                            { key: 'cpk', label: 'Bola Padat' },
                                            { key: 'ballstick', label: 'Bola & Batang' },
                                            { key: 'electrostatic', label: 'Muatan Listrik' }
                                        ].map(m => (
                                            <button
                                                key={m.key}
                                                type="button"
                                                className={`study-pill-btn ${renderMode === m.key ? 'active' : ''}`}
                                                onClick={() => onSelectRenderMode(m.key as RenderModeType)}
                                            >
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="study-group">
                                    <span className="study-group-label">4. Contoh Gangguan / Perubahan</span>
                                    <div className="study-grid-2">
                                        {[
                                            { key: 'normal', label: 'DNA Sehat' },
                                            { key: 'methylation', label: 'Sakelar Gen' },
                                            { key: 'thymine_dimer', label: 'Kena Sinar UV' },
                                            { key: 'intercalation', label: 'Disisipi Obat' }
                                        ].map(cond => (
                                            <button
                                                key={cond.key}
                                                type="button"
                                                className={`study-pill-btn ${condition === cond.key ? 'active' : ''}`}
                                                onClick={() => onSelectCondition(cond.key as MolecularConditionType)}
                                            >
                                                {cond.label}
                                            </button>
                                        ))}
                                    </div>
                                    {condition === 'thymine_dimer' && (
                                        <button
                                            type="button"
                                            className="study-btn-primary"
                                            style={{ width: '100%' }}
                                            onClick={() => onSelectCondition('normal')}
                                        >
                                            Perbaiki DNA Rusak (NER) →
                                        </button>
                                    )}
                                </div>

                                <div className="study-group">
                                    <span className="study-group-label">5. Tampilan &amp; Aksesibilitas</span>
                                    <button
                                        type="button"
                                        className={`study-pill-btn ${colorblindMode ? 'active' : ''}`}
                                        style={{ width: '100%' }}
                                        onClick={onToggleColorblind}
                                    >
                                        Palet Ramah Warna: {colorblindMode ? 'Aktif' : 'Normal'}
                                    </button>
                                    <div className="study-grid-3">
                                        {([
                                            { key: 'clear', label: 'Kaca Bening' },
                                            { key: 'medium', label: 'Sedang' },
                                            { key: 'solid', label: 'Jelas' }
                                        ] as const).map(g => (
                                            <button
                                                key={g.key}
                                                type="button"
                                                className={`study-pill-btn ${glassLevel === g.key ? 'active' : ''}`}
                                                onClick={() => onChangeGlassLevel(g.key)}
                                            >
                                                {g.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="study-group">
                                    <span className="study-group-label">6. Bandingkan Berdampingan</span>
                                    <div className="study-grid-2">
                                        {([
                                            { key: 'off', label: 'Tunggal' },
                                            { key: 'B_vs_Z', label: 'B vs Z-DNA' },
                                            { key: 'B_vs_A', label: 'B vs A-DNA' },
                                            { key: 'normal_vs_uv', label: 'Normal vs UV' }
                                        ] as const).map(item => (
                                            <button
                                                key={item.key}
                                                type="button"
                                                className={`study-pill-btn ${comparePreset === item.key ? 'active' : ''}`}
                                                onClick={() => onChangeCompare(item.key)}
                                            >
                                                {item.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="study-grid-2">
                                    <button type="button" className="study-btn-secondary" onClick={onToggleRotate}>
                                        {autoRotate ? 'Jeda Putar' : 'Putar Otomatis'}
                                    </button>
                                    <button type="button" className="study-btn-secondary" onClick={onResetCamera}>
                                        Reset Kamera
                                    </button>
                                </div>
                            </div>
                        )}

                        {activeTab === 'quiz' && <StudyQuiz />}
                    </div>
                </aside>
            )}

            {/* Friendly Right-Side Info Card (only appears when student taps a 3D part!) */}
            {cardInfo && (
                <aside
                    className="study-info-card glass-panel"
                    aria-label={`Penjelasan ${cardInfo.title}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="study-info-head">
                        <span className="study-info-swatch" style={{ backgroundColor: cardInfo.colorHex }} />
                        <div className="study-info-titles">
                            <strong>{cardInfo.title}</strong>
                            <span>{cardInfo.nickname}</span>
                        </div>
                        <button type="button" className="btn-icon-close" onClick={() => onSelectComponent(null)} aria-label="Tutup Info">
                            ×
                        </button>
                    </div>
                    <div className="study-info-pair">
                        {cardInfo.pairLabel}
                        {selectedPairInfo && (
                            <span className="study-pair-num">
                                {' '}· Tangga #{selectedPairInfo.pairIndex + 1} ({selectedPairInfo.senseBase}{selectedPairInfo.hBonds === 3 ? '≡' : '='}{selectedPairInfo.antisenseBase})
                            </span>
                        )}
                    </div>
                    <p className="study-info-body"><strong>Cara mudah ingat:</strong> {cardInfo.analogy}</p>
                    <p className="study-info-body"><strong>Kenapa penting?</strong> {cardInfo.whyItMatters}</p>
                    <button type="button" className="study-btn-primary" style={{ width: '100%' }} onClick={() => onSelectComponent(null)}>
                        Mengerti!
                    </button>
                </aside>
            )}

            {/* Floating Presenter Toolbar (ONLY visible during Teacher Presentation Mode!) */}
            {isPresentationMode && (
                <div className="study-pres-bar" role="toolbar" aria-label="Kontrol Presentasi">
                    <button type="button" className="study-btn-secondary" disabled={lessonIdx === 0} onClick={() => goToStep(lessonIdx - 1)}>
                        ← Sebelumnya
                    </button>
                    <span className="study-pres-label">
                        Misi {lessonIdx + 1}/{STUDY_LESSONS.length}: <b>{step.title}</b>
                    </span>
                    <button type="button" className="study-btn-primary" disabled={lessonIdx === STUDY_LESSONS.length - 1} onClick={() => goToStep(lessonIdx + 1)}>
                        Lanjut →
                    </button>
                </div>
            )}
        </>
    );
};
