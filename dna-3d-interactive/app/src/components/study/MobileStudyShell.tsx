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
    STUDY_COMPONENT_CARDS,
    STUDY_LESSONS,
    StudyLessonStep
} from '../../data/studyContent';
import { StudyQuiz } from './StudyQuiz';
import { CentralDogmaPanel } from './CentralDogmaPanel';
import { BaseBuilderGame } from './BaseBuilderGame';
import { markMissionCompleted } from '../../utils/studyCertificate';
import { GlassLevelType } from './StudyOverlay';

type MobileStudyTab = 'lesson' | 'dogma' | 'builder' | 'try' | 'quiz';

interface MobileStudyShellProps {
    conformation: ConformationType;
    renderMode: RenderModeType;
    condition: MolecularConditionType;
    assemblyMode: AssemblyModeType;
    sequence: string;
    autoRotate: boolean;
    selectedComponentKey: string | null;
    selectedPairInfo: BasePairSelectionInfo | null;
    isZenMode: boolean;
    onToggleZen: () => void;
    onApplyLesson: (step: StudyLessonStep) => void;
    onApplySequence: (seq: string) => void;
    onSetBuilderCount: (count: number | null) => void;
    onTriggerBuilderWrong: () => void;
    onSelectConformation: (c: ConformationType) => void;
    onSelectRenderMode: (m: RenderModeType) => void;
    onSelectCondition: (c: MolecularConditionType) => void;
    onChangeAssembly: (a: AssemblyModeType) => void;
    onToggleRotate: () => void;
    onResetCamera: () => void;
    onSelectComponent: (key: string | null) => void;
    onSwitchToLab: () => void;
    onBottomFractionChange: (fraction: number) => void;
    isTeacherMode?: boolean;
    initialMissionId?: number;
    onMissionChange?: (missionId: number) => void;
    onCopyShareLink?: () => void;
    colorblindMode: boolean;
    onToggleColorblind: () => void;
    glassLevel: GlassLevelType;
    onChangeGlassLevel: (level: GlassLevelType) => void;
    comparePreset: ComparePresetType;
    onChangeCompare: (preset: ComparePresetType) => void;
    highlightedCodonIndex: number | null;
    onHighlightCodon: (codonIdx: number | null) => void;
}

/**
 * Non-blocking phone Learning Mode: zero dark backdrop, camera shifts DNA upward
 * above a compact mission card so students watch every transition clearly!
 */
export const MobileStudyShell: React.FC<MobileStudyShellProps> = (props) => {
    const [tab, setTab] = useState<MobileStudyTab>('lesson');
    const [lessonIdx, setLessonIdx] = useState(() =>
        props.initialMissionId ? Math.max(0, Math.min(STUDY_LESSONS.length - 1, props.initialMissionId - 1)) : 0
    );

    const step = STUDY_LESSONS[lessonIdx];
    const cardInfo = props.selectedComponentKey ? STUDY_COMPONENT_CARDS[props.selectedComponentKey] || null : null;

    useEffect(() => {
        if (props.isZenMode) {
            props.onBottomFractionChange(0);
        } else if (tab === 'lesson') {
            props.onBottomFractionChange(0.28);
        } else if (tab === 'dogma') {
            props.onBottomFractionChange(window.innerHeight <= 700 ? 0.54 : 0.42);
        } else if (tab === 'builder') {
            props.onBottomFractionChange(0.38);
        } else if (tab === 'quiz') {
            props.onBottomFractionChange(0.38);
        } else {
            props.onBottomFractionChange(0.12);
        }
    }, [props.isZenMode, tab]);

    const goToStep = (next: number) => {
        const clamped = Math.max(0, Math.min(STUDY_LESSONS.length - 1, next));
        setLessonIdx(clamped);
        const lesson = STUDY_LESSONS[clamped];
        markMissionCompleted(lesson.id);
        props.onMissionChange?.(lesson.id);
        props.onApplyLesson(lesson);
    };

    if (props.isZenMode) {
        return (
            <button type="button" className="mob-zen-exit-fab" onClick={props.onToggleZen}>
                Tampilkan UI
            </button>
        );
    }

    return (
        <>
            <header className="mob-header">
                <div className="mob-study-left-cluster">
                    <a
                        href="../index.html"
                        className="mob-back-link is-study"
                        title="Kembali ke Beranda GEN-OS"
                        aria-label="Kembali ke Beranda"
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="19" y1="12" x2="5" y2="12" />
                            <polyline points="12 19 5 12 12 5" />
                        </svg>
                    </a>
                    <div className="mode-switch-pill is-compact" role="group" aria-label="Pilih Mode">
                        <button type="button" className="mode-switch-btn active">Belajar</button>
                        <button type="button" className="mode-switch-btn" onClick={props.onSwitchToLab}>Lab</button>
                    </div>
                </div>

                <div className="mob-header-actions">
                    {props.isTeacherMode && props.onCopyShareLink && (
                        <button type="button" className="mob-chip-switch" onClick={props.onCopyShareLink} title="Salin Link Kelas">
                            Link
                        </button>
                    )}
                    <button type="button" className="mob-icon-btn" onClick={props.onResetCamera} aria-label="Reset Kamera" title="Reset">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                            <path d="M3 3v5h5" />
                        </svg>
                    </button>
                    <button type="button" className="mob-icon-btn" onClick={props.onToggleZen} aria-label="Layar Penuh 3D" title="Sembunyikan UI">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                        </svg>
                    </button>
                </div>
            </header>

            {/* Compact Friendly Tap Info Banner (replaces bulky drawer!) */}
            {cardInfo && (
                <div className="mob-study-info-toast" role="region" aria-label={cardInfo.title}>
                    <span className="mob-insp-accent" style={{ backgroundColor: cardInfo.colorHex }} />
                    <div className="mob-insp-meta">
                        <strong className="mob-insp-name">
                            {cardInfo.title}
                            {props.selectedPairInfo ? ` · #${props.selectedPairInfo.pairIndex + 1}` : ''}
                        </strong>
                        <span className="mob-study-info-line">{cardInfo.analogy}</span>
                    </div>
                    <button type="button" className="mob-insp-close-btn" onClick={() => props.onSelectComponent(null)} aria-label="Tutup">
                        ×
                    </button>
                </div>
            )}

            {/* Compact Bottom Content Area (NO dark backdrop!) */}
            {tab === 'lesson' && (
                <section className="mob-study-lesson-card" aria-label={step.title}>
                    <div className="study-mission-top">
                        <span className="study-mission-badge">{step.badge}</span>
                        <div className="study-step-dots">
                            {STUDY_LESSONS.map((s, idx) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    className={`study-dot ${idx === lessonIdx ? 'active' : idx < lessonIdx ? 'done' : ''}`}
                                    onClick={() => goToStep(idx)}
                                    aria-label={`Misi ${s.id}`}
                                />
                            ))}
                        </div>
                    </div>
                    <h3 className="mob-study-title">{step.title}</h3>
                    <p className="mob-study-text">{step.summary}</p>
                    {step.id === 5 && (
                        <div className="study-grid-2">
                            <button
                                type="button"
                                className={`study-pill-btn ${props.condition === 'thymine_dimer' ? 'active' : ''}`}
                                onClick={() => props.onSelectCondition('thymine_dimer')}
                            >
                                Beri Sinar UV
                            </button>
                            <button
                                type="button"
                                className="study-pill-btn study-ner-btn"
                                onClick={() => props.onSelectCondition('normal')}
                            >
                                Perbaiki (NER)
                            </button>
                        </div>
                    )}
                    <div className="study-lesson-nav">
                        <button type="button" className="study-btn-secondary" disabled={lessonIdx === 0} onClick={() => goToStep(lessonIdx - 1)}>
                            ←
                        </button>
                        {lessonIdx < STUDY_LESSONS.length - 1 ? (
                            <button type="button" className="study-btn-primary" style={{ flex: 1 }} onClick={() => goToStep(lessonIdx + 1)}>
                                Lanjut ke Misi {lessonIdx + 2} →
                            </button>
                        ) : (
                            <button type="button" className="study-btn-primary" style={{ flex: 1 }} onClick={() => setTab('dogma')}>
                                Coba Dogma Sentral →
                            </button>
                        )}
                    </div>
                </section>
            )}

            {tab === 'dogma' && (
                <section className="mob-study-dogma-card" aria-label="Dogma Sentral">
                    <CentralDogmaPanel
                        sequence={props.sequence}
                        assemblyMode={props.assemblyMode}
                        compact
                        onApplySequence={props.onApplySequence}
                        onChangeAssembly={props.onChangeAssembly}
                        onSelectComponent={props.onSelectComponent}
                        highlightedCodonIndex={props.highlightedCodonIndex}
                        onHighlightCodon={props.onHighlightCodon}
                    />
                </section>
            )}

            {tab === 'builder' && (
                <section className="mob-study-builder-card" aria-label="Rakit Pasangan Basa">
                    <BaseBuilderGame
                        compact
                        onApplySequence={props.onApplySequence}
                        onChangeAssembly={props.onChangeAssembly}
                        onSetBuilderCount={props.onSetBuilderCount}
                        onTriggerWrong={props.onTriggerBuilderWrong}
                    />
                </section>
            )}

            {tab === 'try' && (
                <div className="mob-quick-strip is-study" role="toolbar" aria-label="Coba Aksi DNA">
                    {[
                        { key: 'assembled', label: 'Utuh' },
                        { key: 'unzipped', label: 'Ritsleting' },
                        { key: 'replication', label: 'Replikasi' },
                        { key: 'transcription', label: 'mRNA' },
                        { key: 'melting', label: 'Panas' }
                    ].map(a => (
                        <button
                            key={a.key}
                            type="button"
                            className={`mob-chip mob-chip-accent ${props.assemblyMode === a.key ? 'active' : ''}`}
                            onClick={() => props.onChangeAssembly(a.key as AssemblyModeType)}
                        >
                            {a.label}
                        </button>
                    ))}
                    <span className="mob-chip-sep" />
                    {[
                        { key: 'normal', label: 'Sehat' },
                        { key: 'thymine_dimer', label: 'Sinar UV' },
                        { key: 'methylation', label: 'Sakelar Gen' },
                        { key: 'intercalation', label: 'Obat' }
                    ].map(c => (
                        <button
                            key={c.key}
                            type="button"
                            className={`mob-chip ${props.condition === c.key ? 'active' : ''}`}
                            onClick={() => props.onSelectCondition(c.key as MolecularConditionType)}
                        >
                            {c.label}
                        </button>
                    ))}
                    <span className="mob-chip-sep" />
                    {(['B', 'A', 'Z'] as const).map(c => (
                        <button
                            key={c}
                            type="button"
                            className={`mob-chip ${props.conformation === c ? 'active' : ''}`}
                            onClick={() => props.onSelectConformation(c)}
                        >
                            {c === 'B' ? 'Normal B' : c === 'A' ? 'Rapat A' : 'Kidal Z'}
                        </button>
                    ))}
                    <span className="mob-chip-sep" />
                    {[
                        { key: 'bio', label: 'Pita' },
                        { key: 'cpk', label: 'Bola' },
                        { key: 'ballstick', label: 'Batang' },
                        { key: 'electrostatic', label: 'Muatan' }
                    ].map(m => (
                        <button
                            key={m.key}
                            type="button"
                            className={`mob-chip ${props.renderMode === m.key ? 'active' : ''}`}
                            onClick={() => props.onSelectRenderMode(m.key as RenderModeType)}
                        >
                            {m.label}
                        </button>
                    ))}
                    <span className="mob-chip-sep" />
                    <button
                        type="button"
                        className={`mob-chip ${props.autoRotate ? 'active' : ''}`}
                        onClick={props.onToggleRotate}
                    >
                        {props.autoRotate ? 'Putar: On' : 'Putar: Off'}
                    </button>
                    <button
                        type="button"
                        className={`mob-chip ${props.colorblindMode ? 'active' : ''}`}
                        onClick={props.onToggleColorblind}
                    >
                        {props.colorblindMode ? 'Warna: Aman' : 'Warna: Normal'}
                    </button>
                    <button
                        type="button"
                        className="mob-chip"
                        onClick={() => {
                            const order: GlassLevelType[] = ['clear', 'medium', 'solid'];
                            const next = order[(order.indexOf(props.glassLevel) + 1) % order.length];
                            props.onChangeGlassLevel(next);
                        }}
                    >
                        Kaca: {props.glassLevel === 'clear' ? 'Bening' : props.glassLevel === 'medium' ? 'Sedang' : 'Jelas'}
                    </button>
                    <span className="mob-chip-sep" />
                    {([
                        { key: 'B_vs_Z', label: 'B vs Z' },
                        { key: 'B_vs_A', label: 'B vs A' },
                        { key: 'normal_vs_uv', label: 'Normal vs UV' }
                    ] as const).map(item => (
                        <button
                            key={item.key}
                            type="button"
                            className={`mob-chip ${props.comparePreset === item.key ? 'active' : ''}`}
                            onClick={() => props.onChangeCompare(props.comparePreset === item.key ? 'off' : item.key)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            )}

            {tab === 'quiz' && (
                <section className="mob-study-quiz-card" aria-label="Kuis DNA">
                    <StudyQuiz compact />
                </section>
            )}

            <nav className="mob-dock is-3col is-5col" aria-label="Navigasi Belajar">
                {[
                    { key: 'lesson', label: 'Misi' },
                    { key: 'dogma', label: 'Dogma' },
                    { key: 'builder', label: 'Rakit' },
                    { key: 'try', label: 'Coba' },
                    { key: 'quiz', label: 'Kuis' }
                ].map(item => (
                    <button
                        key={item.key}
                        type="button"
                        className={`mob-dock-btn ${tab === item.key ? 'active' : ''}`}
                        onClick={() => setTab(item.key as MobileStudyTab)}
                    >
                        <span>{item.label}</span>
                    </button>
                ))}
            </nav>
        </>
    );
};
