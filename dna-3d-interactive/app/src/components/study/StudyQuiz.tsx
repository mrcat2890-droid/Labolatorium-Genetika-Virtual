import React, { useState } from 'react';
import { generateQuizSession, STUDY_LESSONS, StudyQuizQuestion } from '../../data/studyContent';
import {
    downloadStudyCertificatePng,
    readBuilderBestPct,
    readCompletedMissions,
    readQuizBestPct,
    saveQuizBestPct
} from '../../utils/studyCertificate';

interface StudyQuizProps {
    compact?: boolean;
}

export const StudyQuiz: React.FC<StudyQuizProps> = ({ compact = false }) => {
    const [quizLen, setQuizLen] = useState<5 | 10>(5);
    const [questions, setQuestions] = useState<StudyQuizQuestion[]>(() => generateQuizSession(5));
    const [index, setIndex] = useState(0);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const [finished, setFinished] = useState(false);
    const [bestPct, setBestPct] = useState<number>(() => readQuizBestPct());
    const [studentName, setStudentName] = useState<string>('');

    const q = questions[index];
    const total = questions.length;

    const handleStart = (len: 5 | 10) => {
        setQuizLen(len);
        setQuestions(generateQuizSession(len));
        setIndex(0);
        setSelectedOption(null);
        setScore(0);
        setFinished(false);
    };

    const handleChoose = (optIdx: number) => {
        if (selectedOption !== null) return;
        setSelectedOption(optIdx);
        if (optIdx === q.correctIndex) setScore(s => s + 1);
    };

    const handleNext = () => {
        if (index + 1 >= total) {
            const pct = Math.round((score / total) * 100);
            const saved = saveQuizBestPct(pct);
            setBestPct(saved);
            setFinished(true);
        } else {
            setIndex(i => i + 1);
            setSelectedOption(null);
        }
    };

    const handleDownloadCert = () => {
        downloadStudyCertificatePng({
            studentName,
            missionsDone: readCompletedMissions().length,
            totalMissions: STUDY_LESSONS.length,
            quizBestPct: bestPct,
            builderBestPct: readBuilderBestPct()
        });
    };

    if (finished) {
        const pct = Math.round((score / total) * 100);
        const message =
            pct === 100
                ? 'Luar biasa! Kamu sudah menguasai konsep DNA & Dogma Sentral.'
                : pct >= 70
                    ? 'Bagus banget! Sedikit latihan lagi pasti sempurna.'
                    : 'Tidak masalah, coba putar lagi Misi 1–6 lalu ulangi kuisnya!';
        return (
            <div className="study-quiz-finish">
                <div className="study-quiz-score">{score}/{total}</div>
                <div className="study-quiz-pct">Skor {pct}% · Rekor Terbaik {bestPct}%</div>
                <p className="study-quiz-msg">{message}</p>

                <input
                    id="study-cert-name"
                    name="studentName"
                    type="text"
                    className="study-cert-input"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Nama kamu (opsional untuk sertifikat)"
                    maxLength={32}
                />

                <div className="study-lesson-nav" style={{ width: '100%' }}>
                    <button type="button" className="study-btn-secondary" onClick={() => handleStart(quizLen)}>
                        Ulangi Kuis
                    </button>
                    <button type="button" className="study-btn-primary" onClick={handleDownloadCert}>
                        Simpan Bukti PNG
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={`study-quiz-box ${compact ? 'is-compact' : ''}`}>
            <div className="study-quiz-top-bar">
                <div className="builder-len-pills" role="group" aria-label="Jumlah Soal">
                    {([5, 10] as const).map(n => (
                        <button
                            key={n}
                            type="button"
                            className={`builder-len-btn ${quizLen === n ? 'active' : ''}`}
                            onClick={() => handleStart(n)}
                        >
                            {n} Soal
                        </button>
                    ))}
                </div>
                <span className="study-quiz-best">Rekor {bestPct}%</span>
            </div>

            <div className="study-quiz-meta">
                <span>Soal {index + 1} dari {total}</span>
                <b>Skor: {score}</b>
            </div>
            <p className="study-quiz-question">{q.question}</p>
            <div className="study-quiz-options">
                {q.options.map((opt, idx) => {
                    let cls = 'study-quiz-opt';
                    if (selectedOption !== null) {
                        if (idx === q.correctIndex) cls += ' is-correct';
                        else if (idx === selectedOption) cls += ' is-wrong';
                    }
                    return (
                        <button
                            key={idx}
                            type="button"
                            className={cls}
                            onClick={() => handleChoose(idx)}
                            disabled={selectedOption !== null}
                        >
                            <span className="study-opt-letter">{String.fromCharCode(65 + idx)}</span>
                            <span>{opt}</span>
                        </button>
                    );
                })}
            </div>
            {selectedOption !== null && (
                <div className={`study-quiz-feedback ${selectedOption === q.correctIndex ? 'ok' : 'no'}`}>
                    <p>{q.explanation}</p>
                    <button type="button" className="study-btn-primary" onClick={handleNext}>
                        {index + 1 >= total ? 'Lihat Skor Akhir' : 'Soal Berikutnya →'}
                    </button>
                </div>
            )}
        </div>
    );
};
