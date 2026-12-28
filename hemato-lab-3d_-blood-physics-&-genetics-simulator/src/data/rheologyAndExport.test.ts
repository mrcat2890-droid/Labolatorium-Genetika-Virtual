import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  calibrateHdnRisk,
  computeCarreauYasudaCp,
  computeCassonCp,
  computeTypingConfirmation,
  shearRateToSlider,
} from '../utils/rheologyAndCrossmatch';
import { buildHemodynamicsCsv, buildLabReportJson } from '../utils/labExport';
import { RheologyCurveSvg } from '../components/RheologyCurveSvg';
import { LabExportTab } from '../components/dock/LabExportTab';
import { BIOSCIENCE_TARGETS } from './bloodSystem';

test('Model reologi Carreau-Yasuda dan Casson bersifat shear-thinning (Hct 45%, 37°C)', () => {
  const cy1 = computeCarreauYasudaCp(1);
  const cy100 = computeCarreauYasudaCp(100);
  const cy1000 = computeCarreauYasudaCp(1000);
  assert.ok(cy1 > cy100 && cy100 > cy1000, 'Carreau-Yasuda harus menurun seiring kenaikan γ̇');
  assert.ok(cy1000 > 3.4 && cy1000 < 4.1, `μ_∞ Carreau-Yasuda tidak wajar: ${cy1000}`);

  const ca1 = computeCassonCp(1);
  const ca100 = computeCassonCp(100);
  assert.ok(ca1 > ca100, 'Casson harus menurun seiring kenaikan γ̇');
  assert.ok(shearRateToSlider(1) === 0 && shearRateToSlider(1000) === 1);
});

test('Forward vs Reverse Typing mendeteksi konkordansi & diskrepansi ABO', () => {
  const ok = computeTypingConfirmation('A+');
  assert.equal(ok.isConcordant, true);
  assert.equal(ok.reverseObserved.cellA1, false);
  assert.equal(ok.reverseObserved.cellB, true);

  const missingAb = computeTypingConfirmation('A+', { cellB: false });
  assert.equal(missingAb.isConcordant, false);
  assert.equal(missingAb.discrepancyType, 'MISSING_ANTIBODY');

  const ctrlPos = computeTypingConfirmation('O-', { cellOControl: true });
  assert.equal(ctrlPos.isConcordant, false);
  assert.equal(ctrlPos.discrepancyType, 'CONTROL_POSITIVE');
});

test('calibrateHdnRisk menghasilkan jadwal profilaksis RhoGAM 28 minggu & ≤72 jam', () => {
  const safe = calibrateHdnRisk(false, 'DD');
  assert.equal(safe.level, 'NONE');
  assert.equal(safe.scorePct, 0);

  const high = calibrateHdnRisk(true, 'DD');
  assert.equal(high.level, 'HIGH');
  assert.equal(high.scorePct, 100);
  assert.ok(high.milestones.some((m) => m.timing.includes('28')));
  assert.ok(high.milestones.some((m) => m.timing.includes('72')));
});

test('CSV dan JSON laporan ekspor Mode Lab menyertakan telemetri & crossmatch', () => {
  const typing = computeTypingConfirmation('A+');
  const payload = {
    timestampIso: '2026-12-28T09:00:00.000Z',
    bloodType: 'A+' as const,
    donorBloodType: 'O-' as const,
    activeReagents: { antiA: true, antiB: true, antiD: true },
    oxygenationLevel: 0.95,
    flowSpeedMultiplier: 1.0,
    shearStressLevel: 0.45,
    triggerHemolysis: false,
    colorPalette: 'okabe-ito' as const,
    metrics: {
      meanVelocityUmSec: 400,
      shearRateInverseSec: 150,
      agglutinationIndexPct: 0,
      hemolysisIndexPct: 0,
      activeCrossLinks: 0,
      currentMagnification: 400,
      reynoldsNumber: 75,
      wallShearStressDynCm2: 6.2,
      wallShearStressPa: 0.62,
      bloodViscosityCp: 4.12,
      flowRegime: 'LAMINAR' as const,
    },
    typing,
  };

  const csv = buildHemodynamicsCsv(payload);
  assert.ok(csv.includes('viscosity_carreau_yasuda_cp'));
  assert.ok(csv.includes('"A+"'));

  const parsed = JSON.parse(buildLabReportJson(payload));
  assert.equal(parsed.crossmatch.compatible, true);
  assert.equal(parsed.crossmatch.concordant, true);
  assert.ok(parsed.rheologyModels.carreauYasudaViscosityCp > 3.4);

  const rhd = BIOSCIENCE_TARGETS.find((t) => t.id === 'rhd-polypeptide');
  assert.equal(rhd?.pdbId, '3HD6');
});

test('RheologyCurveSvg dan LabExportTab merender bersih via SSR', () => {
  const svgHtml = renderToStaticMarkup(
    React.createElement(RheologyCurveSvg, {
      shearRate: 120,
      simViscosityCp: 4.3,
      onSelectShearRate: () => {},
    }),
  );
  assert.ok(svgHtml.includes('Kurva Non-Newtonian'));

  const expHtml = renderToStaticMarkup(
    React.createElement(LabExportTab, {
      payload: {
        timestampIso: '2026-12-28T09:00:00.000Z',
        bloodType: 'A+',
        donorBloodType: null,
        activeReagents: { antiA: false, antiB: false, antiD: false },
        oxygenationLevel: 0.95,
        flowSpeedMultiplier: 1.0,
        shearStressLevel: 0.45,
        triggerHemolysis: false,
        colorPalette: 'default',
        metrics: {
          meanVelocityUmSec: 380,
          shearRateInverseSec: 120,
          agglutinationIndexPct: 0,
          hemolysisIndexPct: 0,
          activeCrossLinks: 0,
          currentMagnification: 400,
          reynoldsNumber: 70,
          wallShearStressDynCm2: 5.5,
          wallShearStressPa: 0.55,
          bloodViscosityCp: 4.2,
          flowRegime: 'LAMINAR',
        },
        typing: computeTypingConfirmation('A+'),
      },
      onCaptureCanvasPng: () => '',
    }),
  );
  assert.ok(expHtml.includes('Snapshot PNG 2×'));
  assert.ok(expHtml.includes('Laporan .JSON'));
});