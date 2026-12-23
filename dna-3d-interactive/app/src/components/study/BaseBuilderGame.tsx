import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COMPLEMENT_MAP } from '../../data/dnaData';
import { AssemblyModeType } from '../../types/dna';

type BaseKey = 'A' | 'T' | 'G' | 'C';

const BEST_SCORE_KEY = 'genos_base_builder_best';

const BASE_META: Record<BaseKey, { label: string; color: string; bonds: number }> = {
    A: { label: 'Adenin', color: '#2563eb', bonds: 2 },
    T: { label: 'Timin', color: '#d97706', bonds: 2 },
    G: { label: 'Guanin', color: '#059669', bonds: 3 },
    C: { label: 'Sitosin', color: '#e11d48', bonds: 3 }
};

function generateBalancedSequence(len: number): string {
    const bases: BaseKey[] = ['A', 'T', 'G', 'C'];
    let out = '';
    for (let i = 0; i < len; i++) {
        const pick = bases[Math.floor(Math.random() * bases.length)];
        out += pick;
    }
    return out;
}

function readBestAccuracy(): number {
    try {
        return Number(localStorage.getItem(BEST_SCORE_KEY) || '0') || 0;
    } catch {
        return 0;
    }
}

function saveBestAccuracy(val: number): void {
    try {
        const prev = readBestAccuracy();
        if (val > prev) localStorage.setItem(BEST_SCORE_KEY, String(val));
    } catch {
        // ignore
    }
}

interface BaseBuilderGameProps {
    compact?: boolean;
    onApplySequence: (seq: string) => void;
    onChangeAssembly: (mode: AssemblyModeType) => void;
    onSetBuilderCount: (count: number | null) => void;
    onTriggerWrong: () => void;
}

/**
 * Interactive Base-Pairing Mini-Game (Chargaff's Rule):
 * Students fill the empty complementary strand slot-by-slot while watching each
 * nucleotide dock smoothly, hydrogen bonds grow (2 vs 3), and the partner
 * backbone extend directly on the 3D DNA helix!
 */
export const BaseBuilderGame: React.FC<BaseBuilderGameProps> = ({
    compact = false,
    onApplySequence,
    onChangeAssembly,
    onSetBuilderCount,
    onTriggerWrong
}) => {
    const [lengthOpt, setLengthOpt] = useState<number>(8);
    const [gameSeq, setGameSeq] = useState<string>(() => generateBalancedSequence(8));
    const [filled, setFilled] = useState<number>(0);
    const [attempts, setAttempts] = useState<number>(0);
    const [streak, setStreak] = useState<number>(0);
    const [bestStreak, setBestStreak] = useState<number>(0);
    const [bestAccuracy, setBestAccuracy] = useState<number>(() => readBestAccuracy());
    const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
    const [shaking, setShaking] = useState<boolean>(false);
    const shakeTimerRef = useRef<number | null>(null);

    const isDone = filled >= gameSeq.length;
    const accuracy = attempts > 0 ? Math.round((filled / attempts) * 100) : 100;

    // Start a fresh round on mount and restore intact DNA on unmount!
    useEffect(() => {
        onChangeAssembly('assembled');
        onApplySequence(gameSeq);
        onSetBuilderCount(0);
        return () => {
            if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
            onSetBuilderCount(null);
        };
    }, []);

    const startRound = (len: number) => {
        const nextSeq = generateBalancedSequence(len);
        setLengthOpt(len);
        setGameSeq(nextSeq);
        setFilled(0);
        setAttempts(0);
        setStreak(0);
        setBestStreak(0);
        setFeedback(null);
        setShaking(false);
        onChangeAssembly('assembled');
        onApplySequence(nextSeq);
        onSetBuilderCount(0);
    };

    const currentTemplate = gameSeq[filled] as BaseKey | undefined;
    const expectedBase = currentTemplate ? (COMPLEMENT_MAP[currentTemplate] as BaseKey) : undefined;

    const handleChoose = (choice: BaseKey) => {
        if (isDone || !currentTemplate || !expectedBase) return;
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);

        if (choice === expectedBase) {
            const nextFilled = filled + 1;
            const nextStreak = streak + 1;
            setFilled(nextFilled);
            setStreak(nextStreak);
            setBestStreak(prev => Math.max(prev, nextStreak));
            onSetBuilderCount(nextFilled);

            const bondCount = BASE_META[choice].bonds;
            const bondSym = bondCount === 3 ? '≡' : '=';
            setFeedback({
                ok: true,
                text: `Cocok! ${currentTemplate}${bondSym}${choice} membentuk ${bondCount} ikatan hidrogen.`
            });

            if (nextFilled >= gameSeq.length) {
                const finalAcc = Math.round((nextFilled / nextAttempts) * 100);
                saveBestAccuracy(finalAcc);
                setBestAccuracy(prev => Math.max(prev, finalAcc));
            }
        } else {
            setStreak(0);
            onTriggerWrong();
            setShaking(true);
            if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
            shakeTimerRef.current = window.setTimeout(() => setShaking(false), 320);

            const tip =
                expectedBase === 'T' || expectedBase === 'A'
                    ? 'A dan T sama-sama memakai 2 ikatan hidrogen.'
                    : 'G dan C sama-sama memakai 3 ikatan hidrogen.';
            setFeedback({
                ok: false,
                text: `Belum cocok untuk "${currentTemplate}". ${tip}`
            });
        }
    };

    const builtPartner = useMemo(() => {
        return gameSeq.split('').map((b, idx) => (idx < filled ? COMPLEMENT_MAP[b] : ''));
    }, [gameSeq, filled]);

    return (
        <div className={`builder-panel ${compact ? 'is-compact' : ''}`}>
            <div className="builder-top-row">
                <div className="builder-len-pills" role="group" aria-label="Panjang DNA">
                    {[6, 8, 10, 12].map(n => (
                        <button
                            key={n}
                            type="button"
                            className={`builder-len-btn ${lengthOpt === n ? 'active' : ''}`}
                            onClick={() => startRound(n)}
                        >
                            {n} pb
                        </button>
                    ))}
                </div>
                <span className="builder-stats-mini">
                    <b>{filled}/{gameSeq.length}</b> · {accuracy}% · 🔥{streak}
                </span>
            </div>

            <div className={`builder-strand-card ${shaking ? 'is-shaking' : ''}`}>
                <div className="builder-strand-row">
                    <span className="builder-strand-tag">Induk</span>
                    <div className="builder-cells">
                        {gameSeq.split('').map((b, i) => (
                            <span
                                key={`s1-${i}`}
                                className={`builder-cell ${i === filled && !isDone ? 'is-active' : ''}`}
                                style={{ color: BASE_META[b as BaseKey].color }}
                            >
                                {b}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="builder-strand-row">
                    <span className="builder-strand-tag is-partner">Pasangan</span>
                    <div className="builder-cells">
                        {builtPartner.map((p, i) => (
                            <span
                                key={`s2-${i}`}
                                className={`builder-cell ${p ? 'is-filled' : 'is-empty'} ${i === filled && !isDone ? 'is-active' : ''}`}
                                style={p ? { backgroundColor: BASE_META[p as BaseKey].color, color: '#fff' } : undefined}
                            >
                                {p || '?'}
                            </span>
                        ))}
                    </div>
                </div>
            </div>

            {isDone ? (
                <div className="builder-finish">
                    <div className="builder-finish-title">DNA Utuh Terbentuk!</div>
                    <div className="builder-finish-metrics">
                        <span>Akurasi: <b>{accuracy}%</b></span>
                        <span>Streak Terbaik: <b>{bestStreak}</b></span>
                        <span>Rekor: <b>{bestAccuracy}%</b></span>
                    </div>
                    <button type="button" className="study-btn-primary" style={{ width: '100%' }} onClick={() => startRound(lengthOpt)}>
                        Main Lagi (Urutan Baru)
                    </button>
                </div>
            ) : (
                <>
                    <div className="builder-prompt">
                        Pasangkan huruf ke-<strong>{filled + 1}</strong>:{' '}
                        <span className="builder-prompt-badge" style={{ backgroundColor: BASE_META[currentTemplate!].color }}>
                            {currentTemplate}
                        </span>
                        <span> → ?</span>
                    </div>

                    <div className="builder-picker">
                        {(['A', 'T', 'G', 'C'] as BaseKey[]).map(b => (
                            <button
                                key={b}
                                type="button"
                                className="builder-pick-btn"
                                style={{ borderColor: BASE_META[b].color, color: BASE_META[b].color }}
                                onClick={() => handleChoose(b)}
                            >
                                <strong>{b}</strong>
                                <span>{BASE_META[b].label}</span>
                            </button>
                        ))}
                    </div>

                    {feedback && (
                        <div className={`builder-feedback ${feedback.ok ? 'ok' : 'no'}`}>
                            {feedback.text}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};
