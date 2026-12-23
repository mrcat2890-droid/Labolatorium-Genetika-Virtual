import { MeltingCurvePoint, SequenceStats, SequenceStepStability } from '../types/dna';

/**
 * SantaLucia (1998) Unified Nearest-Neighbor DNA Duplex Parameters (Table 1)
 * Proc. Natl. Acad. Sci. USA 95(4):1460–1465
 * ΔH° in kcal/mol, ΔS° in cal/(mol·K) (e.u.) at 1 M NaCl.
 */
const NN_PARAMS: Record<string, { dH: number; dS: number }> = {
    AA: { dH: -7.9, dS: -22.2 },
    TT: { dH: -7.9, dS: -22.2 },
    AT: { dH: -7.2, dS: -20.4 },
    TA: { dH: -7.2, dS: -21.3 },
    CA: { dH: -8.5, dS: -22.7 },
    TG: { dH: -8.5, dS: -22.7 },
    GT: { dH: -8.4, dS: -22.4 },
    AC: { dH: -8.4, dS: -22.4 },
    CT: { dH: -7.8, dS: -21.0 },
    AG: { dH: -7.8, dS: -21.0 },
    GA: { dH: -8.2, dS: -22.2 },
    TC: { dH: -8.2, dS: -22.2 },
    CG: { dH: -10.6, dS: -27.2 },
    GC: { dH: -9.8, dS: -24.4 },
    GG: { dH: -8.0, dS: -19.9 },
    CC: { dH: -8.0, dS: -19.9 }
};

// Average duplex deoxyribonucleotide residue masses (Da)
const NT_WEIGHT_DA: Record<string, number> = {
    A: 313.21,
    T: 304.2,
    G: 329.21,
    C: 289.18
};

const COMPLEMENT: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };

const R_GAS_CAL = 1.987204; // cal/(mol·K)
const T_37_K = 273.15 + 37;
const DEFAULT_STRAND_CONC_M = 0.5e-6; // 0.5 µM standard oligo melting assay

export function sanitizeSequence(seqStr: string, maxLen = 48): string {
    const cleaned = (seqStr || '').toUpperCase().replace(/[^ATGC]/g, '').slice(0, maxLen);
    return cleaned.length >= 4 ? cleaned : 'ATGCGTACCTACGATC';
}

export function isSelfComplementary(seq: string): boolean {
    const revComp = seq
        .split('')
        .reverse()
        .map(b => COMPLEMENT[b] || 'N')
        .join('');
    return seq === revComp;
}

/**
 * Computes exact Owczarzy et al. (2004, Eq. 22 & 2008, Eqs. 16, 18–20)
 * monovalent/divalent salt correction term Δ(1/Tm) in K⁻¹ relative to 1 M Na⁺.
 * Matches Biopython Bio.SeqUtils.MeltingTemp (saltcorr = 7).
 */
function computeOwczarzyCorrection(
    naM: number,
    mgM: number,
    fGC: number,
    nPairs: number
): {
    corrInvK: number;
    ionRatioR: number;
    saltModel: SequenceStats['saltModel'];
} {
    const safeNaM = Math.max(0, naM);
    const safeMgM = Math.max(0, mgM);
    const ionRatioR = safeNaM > 0 ? Math.sqrt(safeMgM) / safeNaM : Infinity;

    // Monovalent-only or monovalent-dominated regime: R < 0.22 M^(-1/2) (Owczarzy 2004, Eq. 22)
    if (safeMgM <= 0 || ionRatioR < 0.22) {
        const mon = Math.max(0.001, safeNaM);
        const lnMon = Math.log(mon);
        const corrInvK = (4.29 * fGC - 3.95) * 1e-5 * lnMon + 9.40e-6 * lnMon * lnMon;
        return {
            corrInvK,
            ionRatioR: Number.isFinite(ionRatioR) ? ionRatioR : 0,
            saltModel: 'Owczarzy 2004 (Na⁺)'
        };
    }

    // Owczarzy et al. (2008) magnesium / competitive regimes
    let a = 3.92;
    const b = -0.911;
    const c = 6.26;
    let d = 1.42;
    const e = -48.2;
    const f = 52.5;
    let g = 8.31;
    let saltModel: SequenceStats['saltModel'] = 'Owczarzy 2008 (Mg²⁺)';

    if (ionRatioR < 6.0 && safeNaM > 0) {
        const lnMon = Math.log(safeNaM);
        a = 3.92 * (0.843 - 0.352 * Math.sqrt(safeNaM) * lnMon);
        d = 1.42 * (1.279 - 4.03e-3 * lnMon - 8.03e-3 * lnMon * lnMon);
        g = 8.31 * (0.486 - 0.258 * lnMon + 5.25e-3 * lnMon * lnMon * lnMon);
        saltModel = 'Owczarzy 2008 (Campuran)';
    }

    const lnMg = Math.log(Math.max(1e-6, safeMgM));
    const endFactor = 1 / (2 * Math.max(1, nPairs - 1));
    const corrInvK =
        (a + b * lnMg + fGC * (c + d * lnMg) + endFactor * (e + f * lnMg + g * lnMg * lnMg)) * 1e-5;

    return { corrInvK, ionRatioR, saltModel };
}

/**
 * Exact two-state van 't Hoff equilibrium fraction melted α(T) ∈ [0, 1].
 * - Non-self-complementary (A + B ⇌ AB): K_a = 2(1 - α)/(C_t α²), K_a(Tm) = 4/C_t
 * - Self-complementary (2A ⇌ A₂):       K_a = (1 - α)/(2 C_t α²), K_a(Tm) = 1/C_t
 * In both cases letting x = K_a(T) * C_t / 2 (non-self) or 2 * K_a(T) * C_t (self)
 * gives x·α² + α - 1 = 0, which satisfies α(Tm) = 0.5000 exactly!
 */
export function computeTwoStateMeltedFraction(
    tempC: number,
    dHcal: number,
    dSeffCalPerK: number,
    cT: number,
    selfComp: boolean
): number {
    const T = tempC + 273.15;
    // ΔG°(T) = ΔH° - T·ΔS°_eff ; K_a(T) = exp(-ΔG°/(R·T))
    const lnKa = Math.max(-60, Math.min(60, -(dHcal - T * dSeffCalPerK) / (R_GAS_CAL * T)));
    const mult = selfComp ? 2 * cT : 0.5 * cT;
    const x = Math.exp(lnKa + Math.log(mult));

    if (x < 1e-6) {
        return Math.max(0, Math.min(1, 1 - x + 2 * x * x));
    }
    if (x > 1e12) {
        return 1 / Math.sqrt(x);
    }
    return Math.max(0, Math.min(1, (-1 + Math.sqrt(1 + 4 * x)) / (2 * x)));
}

/**
 * Computes rigorous SantaLucia (1998) Nearest-Neighbor duplex thermodynamics,
 * Owczarzy (2004/2008) monovalent & divalent salt correction, exact two-state
 * van 't Hoff melting curve α(T) + dα/dT derivative peak, and per-step ΔG°₃₇
 * stability profiles.
 */
export function calculateSequenceStats(
    seqStr: string,
    saltNaMm = 100,
    mgMm = 2.0,
    temperatureC = 37,
    strandConcUm = 0.5
): { clean: string; stats: SequenceStats } {
    const clean = sanitizeSequence(seqStr);
    const len = clean.length;

    let gcCount = 0;
    let senseWeight = 0;
    let antiWeight = 0;
    for (let i = 0; i < len; i++) {
        const b = clean[i];
        const cb = COMPLEMENT[b] || 'T';
        if (b === 'G' || b === 'C') gcCount++;
        senseWeight += NT_WEIGHT_DA[b] || 309;
        antiWeight += NT_WEIGHT_DA[cb] || 309;
    }

    const atCount = len - gcCount;
    const gcRatio = gcCount / len;
    const hBonds = atCount * 2 + gcCount * 3;
    // Subtract 2 terminal water/pyrophosphate offsets ≈ standard ssDNA/dsDNA duplex weight
    const molecularWeightKda = Number(((senseWeight + antiWeight - 123.9) / 1000).toFixed(2));

    // Exact per-end initiation parameters (SantaLucia 1998, Table 1):
    //   terminal G·C: ΔH° = +0.1 kcal/mol, ΔS° = -2.8 cal/(mol·K)
    //   terminal A·T: ΔH° = +2.3 kcal/mol, ΔS° = +4.1 cal/(mol·K)
    let dH = 0;
    let dS1M = 0;
    for (const endBase of [clean[0], clean[len - 1]]) {
        if (endBase === 'A' || endBase === 'T') {
            dH += 2.3;
            dS1M += 4.1;
        } else {
            dH += 0.1;
            dS1M -= 2.8;
        }
    }

    const selfComp = isSelfComplementary(clean);
    if (selfComp) {
        dS1M -= 1.4; // C2 rotational symmetry correction (SantaLucia 1998)
    }

    const stepStabilities: SequenceStepStability[] = [];
    for (let i = 0; i < len - 1; i++) {
        const di = clean[i] + clean[i + 1];
        const step = NN_PARAMS[di];
        if (step) {
            dH += step.dH;
            dS1M += step.dS;
            const stepDg = step.dH - (T_37_K * step.dS) / 1000;
            stepStabilities.push({
                stepIndex: i,
                dinucleotide: di,
                complement: (COMPLEMENT[clean[i]] || 'N') + (COMPLEMENT[clean[i + 1]] || 'N'),
                deltaH: step.dH,
                deltaS: step.dS,
                deltaG37: Number(stepDg.toFixed(2))
            });
        }
    }

    const cT = Math.max(1e-9, strandConcUm * 1e-6) || DEFAULT_STRAND_CONC_M;
    const fSym = selfComp ? 1 : 4;
    const dHcal = dH * 1000;
    const tm1MK = dHcal / (dS1M + R_GAS_CAL * Math.log(cT / fSym));
    const tm1MCelsius = tm1MK - 273.15;

    const naM = Math.max(0, saltNaMm / 1000);
    const mgM = Math.max(0, mgMm / 1000);
    const { corrInvK, ionRatioR, saltModel } = computeOwczarzyCorrection(naM, mgM, gcRatio, len);

    let tmCelsius: number;
    let tmMethod: 'SantaLucia NN' | 'Wallace' = 'SantaLucia NN';
    if (len < 6) {
        tmCelsius = atCount * 2 + gcCount * 4;
        tmMethod = 'Wallace';
    } else {
        const tmSaltK = 1 / (1 / tm1MK + corrInvK);
        tmCelsius = tmSaltK - 273.15;
    }

    // Effective salt-adjusted ΔS° consistent with the Owczarzy-corrected Tm
    const tmSaltKRef = tmCelsius + 273.15;
    const dSeffCalPerK = dHcal / tmSaltKRef - R_GAS_CAL * Math.log(cT / fSym);
    const deltaG37Kcal = dH - (T_37_K * dSeffCalPerK) / 1000;

    // Exact two-state van 't Hoff melting curve over 20..100°C (1°C step) + numerical dα/dT
    const meltingCurve: MeltingCurvePoint[] = [];
    for (let t = 20; t <= 100; t += 1) {
        const alpha = computeTwoStateMeltedFraction(t, dHcal, dSeffCalPerK, cT, selfComp);
        const alphaPlus = computeTwoStateMeltedFraction(t + 0.25, dHcal, dSeffCalPerK, cT, selfComp);
        const alphaMinus = computeTwoStateMeltedFraction(t - 0.25, dHcal, dSeffCalPerK, cT, selfComp);
        const derivative = Math.max(0, (alphaPlus - alphaMinus) / 0.5);
        meltingCurve.push({
            tempC: t,
            fractionMelted: Number(alpha.toFixed(4)),
            derivative: Number(derivative.toFixed(5))
        });
    }

    const fractionDenaturedAtTemp = computeTwoStateMeltedFraction(
        temperatureC,
        dHcal,
        dSeffCalPerK,
        cT,
        selfComp
    );

    // Per-pair local melt probability driven by true SantaLucia dinucleotide ΔG°₃₇ + terminal fraying
    const pairMeltProbabilities: number[] = [];
    for (let i = 0; i < len; i++) {
        const leftStep = i > 0 ? stepStabilities[i - 1]?.deltaG37 : undefined;
        const rightStep = i < len - 1 ? stepStabilities[i]?.deltaG37 : undefined;
        const localDg =
            leftStep !== undefined && rightStep !== undefined
                ? (leftStep + rightStep) * 0.5
                : (leftStep ?? rightStep ?? -1.4);
        // Stronger stacking (more negative ΔG°₃₇, e.g. GC/CG = -2.24) raises localTm relative to TA/AT (-0.58)
        const avgDg =
            stepStabilities.length > 0
                ? stepStabilities.reduce((s, st) => s + st.deltaG37, 0) / stepStabilities.length
                : -1.4;
        const distFromEnd = Math.min(i, len - 1 - i);
        const endFrayPenalty = distFromEnd === 0 ? 11.5 : distFromEnd === 1 ? 5.5 : distFromEnd === 2 ? 2.0 : 0;
        const stackingShiftC = (avgDg - localDg) * 14.0;
        const localTm = tmCelsius + stackingShiftC - endFrayPenalty;
        const localWidth = Math.max(2.6, (4 * R_GAS_CAL * tmSaltKRef * tmSaltKRef) / Math.max(15000, Math.abs(dHcal)));
        const localProb = 1 / (1 + Math.exp(-(temperatureC - localTm) / localWidth));
        pairMeltProbabilities.push(Math.max(0, Math.min(1, localProb)));
    }

    return {
        clean,
        stats: {
            length: len,
            gcPercent: `${(gcRatio * 100).toFixed(1)}%`,
            gcRatio,
            tm: `${tmCelsius.toFixed(1)}°C`,
            tmCelsius: Number(tmCelsius.toFixed(1)),
            tm1MCelsius: Number(tm1MCelsius.toFixed(1)),
            tmMethod,
            saltModel,
            ionRatioR: Number(ionRatioR.toFixed(2)),
            strandConcUm,
            isSelfComplementary: selfComp,
            deltaHKcal: Number(dH.toFixed(1)),
            deltaSEu: Number(dSeffCalPerK.toFixed(1)),
            deltaG37Kcal: Number(deltaG37Kcal.toFixed(2)),
            hBonds,
            molecularWeightKda,
            saltNaMm,
            mgMm,
            fractionDenaturedAtTemp: Number(fractionDenaturedAtTemp.toFixed(3)),
            pairMeltProbabilities,
            stepStabilities,
            meltingCurve
        }
    };
}
