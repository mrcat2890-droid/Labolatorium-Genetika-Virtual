import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CLINICAL_PRESETS,
  HemodynamicMetrics,
  OCCLUSION_CRISIS_THRESHOLD,
  TelemetrySample,
  computeHemodynamicMetrics,
} from '../simulation/hemodynamics';
import { computeAcousticParameters } from '../audio/audioMapping';
import { buildScientificValidationReport } from '../simulation/validationBaseline';
import { ControlDock, formatPresetHint } from './ControlDock';
import { ModeSelectModal } from './ModeSelectModal';
import { HbbMutationLab } from './study/HbbMutationLab';
import { StudyCellAnalogyToast } from './study/StudyCellAnalogyToast';
import { MobileStudyShell } from './MobileStudyShell';
import { MobileShell } from './MobileShell';
import { StudyQuiz } from './study/StudyQuiz';
import { TeacherBar } from './teacher/TeacherBar';
import { PresentationOverlay } from './teacher/PresentationOverlay';
import { SplitViewOverlay } from './SplitViewOverlay';
import { LabScienceTab } from './dock/LabScienceTab';
import { LabInspectorTab } from './dock/LabInspectorTab';
import { createEmptyProgress } from '../data/studyQuiz';
import { getActivePalette, OKABE_ITO_PALETTE } from '../utils/colorPalette';
import { SPLIT_VIEW_PRESETS } from '../utils/splitView';
import {
  STUDY_MISSIONS,
  evaluateHbbCodonMutation,
  getCellAnalogyCard,
} from '../data/studyContent';
import {
  RealtimeCharts,
  computeHistoryDeltaSeconds,
  computeNiceCeiling,
} from './RealtimeCharts';
import { MicroscopeOverlay } from './MicroscopeOverlay';
import { MorphologyAnalysisCard } from './MorphologyAnalysisCard';
import { ClinicalToast } from './ClinicalToast';
import { GeneticsReferenceView } from './GeneticsReferenceView';
import { ErrorBoundary } from './ErrorBoundary';

function createSampleMetrics(overrides: Partial<HemodynamicMetrics> = {}): HemodynamicMetrics {
  const base = computeHemodynamicMetrics(CLINICAL_PRESETS[1].params, 1.5, 4, 104, 0.32);
  return { ...base, ...overrides };
}

function createSampleHistory(): TelemetrySample[] {
  return [
    {
      time: 2.5,
      pressure: 82,
      velocity: 18.4,
      theoreticalVelocity: 24.0,
      viscosity: 5.2,
      occlusion: 12,
      shearStress: 4.1,
    },
    {
      time: 9.0,
      pressure: 118,
      velocity: 21.6,
      theoreticalVelocity: 26.2,
      viscosity: 5.4,
      occlusion: 14,
      shearStress: 4.8,
    },
    {
      time: 15.0,
      pressure: 94,
      velocity: 19.8,
      theoreticalVelocity: 25.1,
      viscosity: 5.3,
      occlusion: 13,
      shearStress: 4.4,
    },
  ];
}

test('ControlDock renders hypertension_sickle preset, derived hints, timeScale controls, and full ARIA tablist/tabpanel wiring', () => {
  const preset = CLINICAL_PRESETS[3]; // hypertension_sickle
  assert.equal(preset.id, 'hypertension_sickle');

  const metrics = createSampleMetrics();
  const acousticParams = computeAcousticParameters({
    bloodPressure: preset.params.bloodPressure,
    flowVelocity: metrics.flowVelocity,
    occlusionPercent: metrics.occlusionPercent,
    effectiveViscosity: metrics.effectiveViscosity,
  });

  const html = renderToStaticMarkup(
    React.createElement(ControlDock, {
      params: preset.params,
      metrics,
      history: createSampleHistory(),
      selectedCell: null,
      morphology: {
        visibleCount: 104,
        biconcaveCount: 68,
        sickledCount: 36,
        biconcavePercent: 65.4,
        sickledPercent: 34.6,
        scopedToViewport: true,
      },
      activeTab: 'controls',
      collapsed: false,
      activePresetId: 'hypertension_sickle',
      activeCamera: 'perspective',
      cutawayOpen: true,
      volumetricEnabled: true,
      microscopeEnabled: false,
      audioEnabled: false,
      audioVolume: 0.72,
      acousticParams,
      onTabChange: () => {},
      onToggleCollapsed: () => {},
      onParamChange: () => {},
      onApplyPreset: () => {},
      onSelectCamera: () => {},
      onToggleCutaway: () => {},
      onToggleVolumetric: () => {},
      onToggleMicroscope: () => {},
      onToggleAudio: () => {},
      onAudioVolumeChange: () => {},
      onResetFlow: () => {},
      onClearSelectedCell: () => {},
    }),
  );

  // Preset ID & active amber tone
  assert.match(html, /data-preset-id="hypertension_sickle"/);
  assert.match(html, /bg-amber-500\/22/);

  // Derived preset hints match preset.params directly
  assert.equal(formatPresetHint(CLINICAL_PRESETS[0].params), '120 mmHg · 0% HbS · SpO₂ 98%');
  assert.equal(formatPresetHint(CLINICAL_PRESETS[2].params), '108 mmHg · 86% HbS · SpO₂ 72%');

  // timeScale controls present with aria-pressed
  assert.match(html, /Kecepatan/);
  assert.match(html, /0\.25×/);
  assert.match(html, /1\.5×/);
  assert.match(html, /2×/);

  // Complete ARIA tablist/tab/tabpanel wiring
  assert.match(html, /role="tablist"/);
  assert.match(html, /role="tab"/);
  assert.match(html, /role="tabpanel"/);
  assert.match(html, /aria-controls="[^"]+-panel-controls"/);
  assert.match(html, /aria-labelledby="[^"]+-tab-controls"/);
  assert.match(html, /tabindex="0"/i);
  assert.match(html, /tabindex="-1"/i);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /touch-pan-y/);
  assert.match(html, /max-h-\[min\(36dvh,244px\)\]/);
});

test('RealtimeCharts scales dynamically without clipping extreme velocity/viscosity/hypotension, computes Δt, and uses unique SVG gradient IDs', () => {
  assert.equal(computeNiceCeiling(42, 48, 12), 48);
  assert.equal(computeNiceCeiling(95.2, 48, 12), 96);
  assert.equal(computeNiceCeiling(31.25, 24, 6), 36);
  assert.equal(computeHistoryDeltaSeconds(createSampleHistory()), 12.5);

  const extremeHistory: TelemetrySample[] = [
    {
      time: 1.0,
      pressure: 40,
      velocity: 88.5,
      theoreticalVelocity: 94.2,
      viscosity: 31.25,
      occlusion: 85,
      shearStress: 14.2,
    },
    {
      time: 13.5,
      pressure: 180,
      velocity: 91.0,
      theoreticalVelocity: 95.0,
      viscosity: 32.1,
      occlusion: 90,
      shearStress: 15.1,
    },
  ];
  const extremeMetrics = createSampleMetrics({
    flowVelocity: 91.0,
    theoreticalVelocity: 95.0,
    effectiveViscosity: 32.1,
    instantPressure: 40,
    occlusionPercent: 90,
  });

  const htmlA = renderToStaticMarkup(
    React.createElement(RealtimeCharts, { history: extremeHistory, metrics: extremeMetrics }),
  );
  const htmlPair = renderToStaticMarkup(
    React.createElement(
      React.Fragment,
      null,
      React.createElement(RealtimeCharts, { history: extremeHistory, metrics: extremeMetrics }),
      React.createElement(RealtimeCharts, { history: extremeHistory, metrics: extremeMetrics }),
    ),
  );

  // Dynamic nice ceilings & right-axis ticks
  assert.match(htmlA, /Aktual \(0–96 mm\/s\)/);
  assert.match(htmlA, /Tekanan \(40–190 mmHg\)/);
  assert.match(htmlA, /Viskositas \(0–36 cP\)/);
  assert.match(htmlA, />190<\/text>/);
  assert.match(htmlA, />140<\/text>/);
  assert.match(htmlA, />90<\/text>/);
  assert.match(htmlA, />40<\/text>/);
  assert.match(htmlA, />36<\/text>/);
  assert.match(htmlA, />24<\/text>/);
  assert.match(htmlA, />12<\/text>/);

  // Dynamic Δt instead of hardcoded 16 s
  assert.match(htmlA, /Δt 12\.5 s/);
  assert.doesNotMatch(htmlA, /Δt 16 s/);

  // Unique SVG gradient IDs across multiple instances in the same tree
  const pairIds = [...htmlPair.matchAll(/linearGradient id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(pairIds.length, 4);
  assert.equal(new Set(pairIds).size, 4);
  assert.notEqual(pairIds[0], 'velAreaGrad');
  assert.equal(OCCLUSION_CRISIS_THRESHOLD, 42);
});

test('MicroscopeOverlay renders calibrated 45% scale bar and MorphologyAnalysisCard renders counts', () => {
  const microHtml = renderToStaticMarkup(
    React.createElement(MicroscopeOverlay, {
      zoom: 3.5,
      initialScaleMicrons: 8.4,
      onZoomChange: () => {},
      onClose: () => {},
      onCanvasReady: () => {},
    }),
  );
  assert.match(microHtml, /data-testid="microscope-scale-bar"/);
  assert.match(microHtml, /w-\[45%\]/);
  assert.match(microHtml, /3\.5× · 8\.4 µm/);
  assert.match(microHtml, /min-h-\[44px\]/);
  assert.match(microHtml, /sm:w-\[296px\]/);
  assert.match(microHtml, /w-\[104px\] h-\[104px\] sm:w-\[204px\] sm:h-\[204px\]/);

  const morphHtml = renderToStaticMarkup(
    React.createElement(MorphologyAnalysisCard, {
      morphology: {
        visibleCount: 104,
        biconcaveCount: 68,
        sickledCount: 36,
        biconcavePercent: 65.4,
        sickledPercent: 34.6,
        scopedToViewport: true,
      },
    }),
  );
  assert.match(morphHtml, /65\.4%/);
  assert.match(morphHtml, /34\.6%/);
  assert.match(morphHtml, /104 sel di viewport/);
});

test('ClinicalToast renders alert region, hemodynamic values, and countdown progress bar', () => {
  const metrics = createSampleMetrics({
    flowVelocity: 4.2,
    effectiveViscosity: 13.8,
    occlusionPercent: 64.5,
  });
  const html = renderToStaticMarkup(
    React.createElement(ClinicalToast, {
      toast: {
        id: 1,
        title: 'Peringatan Klinis: Krisis Vaso-Oklusi',
        message: 'Penyumbatan eritrosit sabit menurunkan aliran.',
        suggestion: 'Naikkan SpO2.',
      },
      metrics,
      shiftLeftForMicroscope: true,
      autoDismissMs: 9500,
      onDismiss: () => {},
      onOpenCharts: () => {},
      onResetFlow: () => {},
    }),
  );

  assert.match(html, /role="alert"/);
  assert.match(html, /aria-live="assertive"/);
  assert.match(html, /4\.2/);
  assert.match(html, /13\.8/);
  assert.match(html, /64\.5%/);
  assert.match(html, /toast-progress-bar/);
  assert.match(html, /\bz-30\b/);
  assert.match(html, /xl:right-\[332px\]/);
});

test('GeneticsReferenceView renders DNA template strand, HGVS p.Glu7Val vs Glu6Val, polymerization SVG, Punnett Square, and Scientific Validation comparison', () => {
  const geneticsHtml = renderToStaticMarkup(
    React.createElement(GeneticsReferenceView, {
      mode: 'genetics',
      onBackTo3D: () => {},
    }),
  );

  // Selectable text & safe area
  assert.match(geneticsHtml, /select-text/);
  assert.doesNotMatch(geneticsHtml, /select-none/);
  assert.match(geneticsHtml, /Template \(3′→5′\)/);
  assert.match(geneticsHtml, /CTC/);
  assert.match(geneticsHtml, /CAC/);
  assert.match(geneticsHtml, /p\.Glu7Val/);
  assert.match(geneticsHtml, /Glu6Val/);
  assert.match(geneticsHtml, /Metionin inisiator/);
  assert.match(geneticsHtml, /Wishner-Love/);
  assert.match(geneticsHtml, /Val6 Patch/);
  assert.match(geneticsHtml, /Validasi Ilmiah Model: Sebelum vs Sesudah Perbaikan/);

  const report = buildScientificValidationReport();
  assert.ok(report.length >= 6);
  for (const row of report) {
    assert.ok(geneticsHtml.includes(row.metricLabel), `Missing validation row: ${row.metricLabel}`);
  }

  const inheritanceHtml = renderToStaticMarkup(
    React.createElement(GeneticsReferenceView, {
      mode: 'inheritance',
      onBackTo3D: () => {},
    }),
  );
  assert.match(inheritanceHtml, /Genotipe Ayah/);
  assert.match(inheritanceHtml, /Genotipe Ibu/);
  assert.match(inheritanceHtml, /HbAS/);
  assert.match(inheritanceHtml, /Plasmodium falciparum/);
});

test('ErrorBoundary renders children when healthy and accessible Indonesian recovery UI when derived error state is active', () => {
  const healthyHtml = renderToStaticMarkup(
    React.createElement(
      ErrorBoundary,
      null,
      React.createElement('div', null, 'Konten Sehat'),
    ),
  );
  assert.match(healthyHtml, /Konten Sehat/);

  const errorState = ErrorBoundary.getDerivedStateFromError(new Error('Simulasi uji gagal'));
  assert.equal(errorState.hasError, true);
  assert.equal(errorState.errorMessage, 'Simulasi uji gagal');

  const boundaryInstance = new ErrorBoundary({
    children: React.createElement('div', null, 'Child'),
  });
  boundaryInstance.state = errorState;
  const fallbackHtml = renderToStaticMarkup(boundaryInstance.render() as React.ReactElement);
  assert.match(fallbackHtml, /role="alert"/);
  assert.match(fallbackHtml, /Simulasi uji gagal/);
  assert.match(fallbackHtml, /Muat Ulang Simulasi/);
  assert.match(fallbackHtml, /Coba Pulihkan/);
});

test('ControlDock Belajar mode renders plain-language controls, 3 scenarios, live narration, and mode toggle without lab clutter', () => {
  const preset = CLINICAL_PRESETS[2]; // Krisis HbSS
  const metrics = createSampleMetrics({
    status: 'occlusion',
    occlusionPercent: 60,
    effectiveViscosity: 12.7,
    flowVelocity: 4.1,
  });
  const acousticParams = computeAcousticParameters({
    bloodPressure: preset.params.bloodPressure,
    flowVelocity: metrics.flowVelocity,
    occlusionPercent: metrics.occlusionPercent,
    effectiveViscosity: metrics.effectiveViscosity,
  });

  const html = renderToStaticMarkup(
    React.createElement(ControlDock, {
      experienceMode: 'learn',
      params: preset.params,
      metrics,
      history: createSampleHistory(),
      selectedCell: null,
      morphology: {
        visibleCount: 104,
        biconcaveCount: 20,
        sickledCount: 84,
        biconcavePercent: 19.2,
        sickledPercent: 80.8,
        scopedToViewport: true,
      },
      activeTab: 'controls',
      collapsed: false,
      activePresetId: 'crisis',
      activeCamera: 'perspective',
      cutawayOpen: true,
      volumetricEnabled: true,
      microscopeEnabled: false,
      audioEnabled: false,
      audioVolume: 0.72,
      acousticParams,
      onTabChange: () => {},
      onToggleCollapsed: () => {},
      onParamChange: () => {},
      onApplyPreset: () => {},
      onSelectCamera: () => {},
      onToggleCutaway: () => {},
      onToggleVolumetric: () => {},
      onToggleMicroscope: () => {},
      onToggleAudio: () => {},
      onAudioVolumeChange: () => {},
      onResetFlow: () => {},
      onClearSelectedCell: () => {},
      onExperienceModeChange: () => {},
      glassLevel: 'medium',
      onGlassLevelChange: () => {},
      onOpenGenetics: () => {},
    }),
  );

  assert.match(html, /data-testid="learn-dock"/);
  assert.match(html, /data-testid="mode-btn-learn"/);
  assert.match(html, /data-testid="mode-btn-lab"/);
  assert.match(html, /data-testid="glass-tier-toggle"/);
  assert.match(html, /data-glass-btn="clear"/);
  assert.match(html, /data-glass-btn="medium"/);
  assert.match(html, /data-glass-btn="solid"/);
  assert.match(html, /data-learn-preset="normal"/);
  assert.match(html, /data-learn-preset="carrier"/);
  assert.match(html, /data-learn-preset="crisis"/);
  assert.match(html, /Mutasi Gen Sel Sabit/);
  assert.match(html, /Kadar Oksigen dalam Darah/);
  assert.match(html, /Apa yang Sedang Terjadi\?/);
  assert.match(html, /kemacetan/i);
  assert.match(html, /Pelajari DNA/);
  assert.doesNotMatch(html, /Hematokrit/);
  assert.doesNotMatch(html, /mmHg/);
});

test('ModeSelectModal renders live-preview Belajar and Lab cards with accessible radio roles', () => {
  const html = renderToStaticMarkup(
    React.createElement(ModeSelectModal, {
      selectedMode: 'learn',
      onPreviewMode: () => {},
      onEnterMode: () => {},
    }),
  );

  assert.match(html, /role="dialog"/);
  assert.match(html, /data-testid="gate-card-learn"/);
  assert.match(html, /data-testid="gate-card-lab"/);
  assert.match(html, /Masuk ke Mode Belajar/);
  assert.match(html, /Tema Aktif/);
  assert.match(html, /Pratinjau/);
});

test('Fase 2: STUDY_MISSIONS, HBB codon mutation evaluator (HGVS/ClinVar), and analogy cards behave accurately', () => {
  assert.equal(STUDY_MISSIONS.length, 6);
  assert.equal(STUDY_MISSIONS[0].params.deformationSeverity, 0);
  assert.equal(STUDY_MISSIONS[3].params.deformationSeverity, 86);

  const hba = evaluateHbbCodonMutation('GAG');
  assert.equal(hba.mrnaCodon, 'GAG');
  assert.equal(hba.aaShort, 'Glu');
  assert.equal(hba.mutationType, 'Normal (Wild-type)');

  const hbs = evaluateHbbCodonMutation('GTG');
  assert.equal(hbs.mrnaCodon, 'GUG');
  assert.equal(hbs.templateDna, 'CAC');
  assert.equal(hbs.aaShort, 'Val');
  assert.match(hbs.hgvsLabel, /c\.20A>T/);
  assert.match(hbs.hgvsLabel, /p\.Glu7Val/);
  assert.equal(hbs.simParams.deformationSeverity, 86);

  const hbc = evaluateHbbCodonMutation('AAG');
  assert.equal(hbc.aaShort, 'Lys');
  assert.match(hbc.hgvsLabel, /c\.19G>A/);
  assert.match(hbc.hgvsLabel, /p\.Glu7Lys/);

  const silent = evaluateHbbCodonMutation('GAA');
  assert.equal(silent.aaShort, 'Glu');
  assert.equal(silent.mutationType, 'Silent (Sinonim)');

  const stop = evaluateHbbCodonMutation('TAG');
  assert.equal(stop.mrnaCodon, 'UAG');
  assert.equal(stop.aaShort, 'STOP');
  assert.equal(stop.mutationType, 'Nonsense (STOP)');

  const healthyCard = getCellAnalogyCard({
    id: 1,
    deformation: 5,
    oxygen: 96,
    velocityMmS: 20,
    stuck: false,
    radialFrac: 20,
    genotypePhenotype: 'Normal',
  });
  assert.equal(healthyCard.key, 'biconcave');

  const transitionCard = getCellAnalogyCard({
    id: 3,
    deformation: 30,
    oxygen: 86,
    velocityMmS: 14,
    stuck: false,
    radialFrac: 40,
    genotypePhenotype: 'Transisi',
  });
  assert.equal(transitionCard.key, 'transition');

  const sickledCard = getCellAnalogyCard({
    id: 4,
    deformation: 68,
    oxygen: 70,
    velocityMmS: 8,
    stuck: false,
    radialFrac: 65,
    genotypePhenotype: 'Sabit',
  });
  assert.equal(sickledCard.key, 'sickled');

  const stuckCard = getCellAnalogyCard({
    id: 2,
    deformation: 85,
    oxygen: 65,
    velocityMmS: 0,
    stuck: true,
    radialFrac: 80,
    genotypePhenotype: 'Sabit',
  });
  assert.equal(stuckCard.key, 'stuck');

  const analogyHtml = renderToStaticMarkup(
    React.createElement(StudyCellAnalogyToast, {
      cell: {
        id: 7,
        deformation: 5.4,
        oxygen: 87.2,
        velocityMmS: 19.1,
        stuck: false,
        radialFrac: 25,
        genotypePhenotype: 'Eritrosit Bikonkaf Normal (HbAA)',
      },
      onClose: () => {},
      onInspectInLab: () => {},
    }),
  );
  assert.match(analogyHtml, /data-testid="study-cell-analogy"/);
  assert.match(analogyHtml, /Deformasi: 5%/);
  assert.match(analogyHtml, /O₂: 87%/);
  assert.doesNotMatch(analogyHtml, /540%/);
  assert.doesNotMatch(analogyHtml, /8720%/);

  const labHtml = renderToStaticMarkup(
    React.createElement(HbbMutationLab, {
      onApplyMutation: () => {},
    }),
  );
  assert.match(labHtml, /data-testid="hbb-mutation-lab"/);
  assert.match(labHtml, /data-hbb-preset="hbs"/);
  assert.match(labHtml, /data-hbb-preset="hbc"/);
  assert.match(labHtml, /bg-emerald-500\/22/);
  assert.doesNotMatch(labHtml, /data-hbb-preset="hba"[^>]*bg-rose-500/);
});

test('Fase 3: MobileStudyShell & MobileShell render quick-strip, 2-detent sheet, Zen trigger, and quality tier controls', () => {
  const preset = CLINICAL_PRESETS[1];
  const metrics = createSampleMetrics();
  const acousticParams = computeAcousticParameters({
    bloodPressure: preset.params.bloodPressure,
    flowVelocity: metrics.flowVelocity,
    occlusionPercent: metrics.occlusionPercent,
    effectiveViscosity: metrics.effectiveViscosity,
  });

  // Closed Mode Belajar mobile shell -> only slim quick-strip, no backdrop dialog
  const studyClosed = renderToStaticMarkup(
    React.createElement(MobileStudyShell, {
      params: preset.params,
      metrics,
      activePresetId: 'carrier',
      detent: 'closed',
      onDetentChange: () => {},
      glassLevel: 'medium',
      onGlassLevelChange: () => {},
      onExperienceModeChange: () => {},
      onParamChange: () => {},
      onApplyPreset: () => {},
      onApplyMission: () => {},
      onApplyHbbMutation: () => {},
      onOpenGenetics: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(studyClosed, /data-testid="mobile-study-quick-strip"/);
  assert.doesNotMatch(studyClosed, /data-testid="mobile-study-sheet"/);
  assert.match(studyClosed, /data-testid="mobile-zen-btn"/);
  assert.match(studyClosed, /data-learn-preset="crisis"/);

  // Half Mode Belajar sheet -> renders glass tier, tabs, and non-modal dialog
  const studyHalf = renderToStaticMarkup(
    React.createElement(MobileStudyShell, {
      params: preset.params,
      metrics,
      activePresetId: 'carrier',
      detent: 'half',
      onDetentChange: () => {},
      glassLevel: 'medium',
      onGlassLevelChange: () => {},
      onExperienceModeChange: () => {},
      onParamChange: () => {},
      onApplyPreset: () => {},
      onApplyMission: () => {},
      onApplyHbbMutation: () => {},
      onOpenGenetics: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(studyHalf, /data-testid="mobile-study-sheet"/);
  assert.match(studyHalf, /aria-modal="false"/);
  assert.match(studyHalf, /data-testid="mobile-sheet-handle"/);
  assert.match(studyHalf, /data-learn-tab="mutasi"/);

  // Mode Lab mobile shell -> quick-strip + open half sheet with quality tier
  const labClosed = renderToStaticMarkup(
    React.createElement(MobileShell, {
      params: preset.params,
      metrics,
      history: createSampleHistory(),
      selectedCell: null,
      morphology: {
        visibleCount: 104,
        biconcaveCount: 68,
        sickledCount: 36,
        biconcavePercent: 65.4,
        sickledPercent: 34.6,
        scopedToViewport: true,
      },
      activeTab: 'controls',
      detent: 'closed',
      activePresetId: 'carrier',
      activeCamera: 'perspective',
      cutawayOpen: true,
      volumetricEnabled: true,
      microscopeEnabled: false,
      audioEnabled: false,
      audioVolume: 0.72,
      acousticParams,
      qualityTier: 'auto',
      perfStats: {
        fps: 60,
        effectiveDpr: 1.5,
        qualityTier: 'auto',
        shadowEnabled: true,
        plasmaCount: 120,
      },
      onQualityTierChange: () => {},
      onDetentChange: () => {},
      onTabChange: () => {},
      onExperienceModeChange: () => {},
      onParamChange: () => {},
      onApplyPreset: () => {},
      onSelectCamera: () => {},
      onToggleCutaway: () => {},
      onToggleVolumetric: () => {},
      onToggleMicroscope: () => {},
      onToggleAudio: () => {},
      onAudioVolumeChange: () => {},
      onResetFlow: () => {},
      onClearSelectedCell: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(labClosed, /data-testid="mobile-lab-quick-strip"/);
  assert.doesNotMatch(labClosed, /data-testid="mobile-lab-sheet"/);

  const labHalf = renderToStaticMarkup(
    React.createElement(MobileShell, {
      params: preset.params,
      metrics,
      history: createSampleHistory(),
      selectedCell: null,
      morphology: {
        visibleCount: 104,
        biconcaveCount: 68,
        sickledCount: 36,
        biconcavePercent: 65.4,
        sickledPercent: 34.6,
        scopedToViewport: true,
      },
      activeTab: 'controls',
      detent: 'half',
      activePresetId: 'carrier',
      activeCamera: 'perspective',
      cutawayOpen: true,
      volumetricEnabled: true,
      microscopeEnabled: false,
      audioEnabled: false,
      audioVolume: 0.72,
      acousticParams,
      qualityTier: 'medium',
      perfStats: {
        fps: 58,
        effectiveDpr: 1.35,
        qualityTier: 'medium',
        shadowEnabled: true,
        plasmaCount: 90,
      },
      onQualityTierChange: () => {},
      onDetentChange: () => {},
      onTabChange: () => {},
      onExperienceModeChange: () => {},
      onParamChange: () => {},
      onApplyPreset: () => {},
      onSelectCamera: () => {},
      onToggleCutaway: () => {},
      onToggleVolumetric: () => {},
      onToggleMicroscope: () => {},
      onToggleAudio: () => {},
      onAudioVolumeChange: () => {},
      onResetFlow: () => {},
      onClearSelectedCell: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(labHalf, /data-testid="mobile-lab-sheet"/);
  assert.match(labHalf, /data-testid="quality-tier-control"/);
  assert.match(labHalf, /data-quality-tier="auto"/);
  assert.match(labHalf, /data-quality-tier="low"/);
  assert.match(labHalf, /58 FPS/);
});

test('Fase 4: StudyQuiz, TeacherBar, PresentationOverlay, and ModeSelectModal teacher link render cleanly', () => {
  const preset = CLINICAL_PRESETS[2];
  const metrics = createSampleMetrics();

  const quizHtml = renderToStaticMarkup(
    React.createElement(StudyQuiz, {
      progress: {
        ...createEmptyProgress(),
        completedMissions: [1, 2, 3],
        bestScorePct: 80,
      },
      params: preset.params,
      metrics,
      onRecordQuiz: () => {},
    }),
  );
  assert.match(quizHtml, /data-testid="study-quiz"/);
  assert.match(quizHtml, /data-testid="quiz-start-5"/);
  assert.match(quizHtml, /data-testid="quiz-start-10"/);
  assert.match(quizHtml, /data-testid="download-cert-btn"/);
  assert.match(quizHtml, /Misi 3\/6/);
  assert.match(quizHtml, /80%/);

  const teacherHtml = renderToStaticMarkup(
    React.createElement(TeacherBar, {
      onCopyClassLink: async () => true,
      onStartPresentation: () => {},
      onHide: () => {},
    }),
  );
  assert.match(teacherHtml, /data-testid="teacher-bar"/);
  assert.match(teacherHtml, /Salin Link Kelas/);
  assert.match(teacherHtml, /Mode Presentasi/);

  const presHtml = renderToStaticMarkup(
    React.createElement(PresentationOverlay, {
      slideIdx: 3,
      onSlideChange: () => {},
      onExit: () => {},
      onApplyMission: () => {},
    }),
  );
  assert.match(presHtml, /data-testid="presentation-overlay"/);
  assert.match(presHtml, /Slide 4 \/ 6/);

  const gateWithTeacher = renderToStaticMarkup(
    React.createElement(ModeSelectModal, {
      selectedMode: 'learn',
      onPreviewMode: () => {},
      onEnterMode: () => {},
      onOpenTeacherMode: () => {},
    }),
  );
  assert.match(gateWithTeacher, /data-testid="gate-teacher-link"/);
  assert.match(gateWithTeacher, /Akses Guru/);
});

test('Fase 5: Okabe-Ito palette tokens, chart colors, morphology bars, and SplitViewOverlay render accurately', () => {
  const oi = getActivePalette(true);
  assert.equal(oi.normalHex, '#0072B2');
  assert.equal(oi.occlusionHex, '#D55E00');
  assert.equal(oi.impairedHex, '#E69F00');
  assert.deepEqual(oi, OKABE_ITO_PALETTE);

  const metrics = createSampleMetrics();
  const chartOi = renderToStaticMarkup(
    React.createElement(RealtimeCharts, {
      history: createSampleHistory(),
      metrics,
      okabeIto: true,
    }),
  );
  assert.match(chartOi, /stroke="#D55E00"/);
  assert.match(chartOi, /stroke="#56B4E9"/);
  assert.match(chartOi, /stroke="#E69F00"/);

  const morphOi = renderToStaticMarkup(
    React.createElement(MorphologyAnalysisCard, {
      morphology: {
        visibleCount: 104,
        biconcaveCount: 68,
        sickledCount: 36,
        biconcavePercent: 65.4,
        sickledPercent: 34.6,
        scopedToViewport: true,
      },
      okabeIto: true,
    }),
  );
  assert.match(morphOi, /#0072B2/);
  assert.match(morphOi, /#D55E00/);

  assert.equal(SPLIT_VIEW_PRESETS.genotype.leftParams.deformationSeverity, 0);
  assert.equal(SPLIT_VIEW_PRESETS.genotype.rightParams.deformationSeverity, 86);
  assert.equal(SPLIT_VIEW_PRESETS.oxygen.leftParams.oxygenSaturation, 98);
  assert.equal(SPLIT_VIEW_PRESETS.oxygen.rightParams.oxygenSaturation, 68);

  const splitHtml = renderToStaticMarkup(
    React.createElement(SplitViewOverlay, {
      mode: 'genotype',
      leftMetrics: computeHemodynamicMetrics(SPLIT_VIEW_PRESETS.genotype.leftParams, 0, 0, 104, 0.05),
      rightMetrics: computeHemodynamicMetrics(SPLIT_VIEW_PRESETS.genotype.rightParams, 0, 42, 104, 0.78),
      okabeIto: true,
      onChangeMode: () => {},
    }),
  );
  assert.match(splitHtml, /data-testid="split-view-overlay"/);
  assert.match(splitHtml, /Normal \(HbAA\)/);
  assert.match(splitHtml, /Krisis \(HbSS\)/);
  assert.match(splitHtml, /data-split-preset="oxygen"/);
  assert.match(splitHtml, /data-testid="split-exit-btn"/);
  assert.match(splitHtml, /#56B4E9/);
  assert.match(splitHtml, /#D55E00/);
});

test('Fase 6: LabScienceTab renders interactive Hb-O2 SVG curve, Delay Time indicator, interventions, and export buttons', () => {
  const preset = CLINICAL_PRESETS[2];
  const metrics = createSampleMetrics();
  const html = renderToStaticMarkup(
    React.createElement(LabScienceTab, {
      params: preset.params,
      metrics,
      history: createSampleHistory(),
      onParamChange: () => {},
      onExportPng: () => {},
    }),
  );
  assert.match(html, /data-testid="lab-science-tab"/);
  assert.match(html, /data-testid="hbo2-curve-svg"/);
  assert.match(html, /data-testid="science-p50-badge"/);
  assert.match(html, /data-testid="delay-time-value"/);
  assert.match(html, /data-intervention="oxygen"/);
  assert.match(html, /data-intervention="hydration"/);
  assert.match(html, /data-intervention="hydroxyurea"/);
  assert.match(html, /data-testid="export-png-1x"/);
  assert.match(html, /data-testid="export-png-2x"/);
  assert.match(html, /data-testid="export-csv-btn"/);
  assert.match(html, /data-testid="export-json-btn"/);
});

test('Fase B3: LabInspectorTab renders schematic 14-strand deoxy-HbS fiber preview honestly in blender_hd and fallback in three_procedural', () => {
  const morph = {
    visibleCount: 104,
    biconcaveCount: 50,
    sickledCount: 54,
    biconcavePercent: 48.1,
    sickledPercent: 51.9,
    scopedToViewport: true,
  };
  const hdHtml = renderToStaticMarkup(
    React.createElement(LabInspectorTab, {
      selectedCell: null,
      morphology: morph,
      activePipeline: 'blender_hd',
      onClearSelectedCell: () => {},
    }),
  );
  assert.match(hdHtml, /data-testid="hbs-fiber-card"/);
  assert.match(hdHtml, /data-testid="hbs-fiber-canvas"/);
  assert.match(hdHtml, /4 inti/);
  assert.match(hdHtml, /10 luar/);
  assert.match(hdHtml, /bukan peta kerapatan cryo-EM/i);

  const procHtml = renderToStaticMarkup(
    React.createElement(LabInspectorTab, {
      selectedCell: null,
      morphology: morph,
      activePipeline: 'three_procedural',
      onClearSelectedCell: () => {},
    }),
  );
  assert.doesNotMatch(procHtml, /data-testid="hbs-fiber-canvas"/);
  assert.match(procHtml, /BLENDER HD/);
});

test('Fase B4: GeneticsReferenceView renders interactive alpha2-beta2 HbAA vs HbSS tetramer viewer honestly in blender_hd and fallback in three_procedural', () => {
  const hdHtml = renderToStaticMarkup(
    React.createElement(GeneticsReferenceView, {
      mode: 'genetics',
      activePipeline: 'blender_hd',
      onBackTo3D: () => {},
    }),
  );
  assert.match(hdHtml, /data-testid="hbb-tetramer-card"/);
  assert.match(hdHtml, /data-testid="hbb-tetramer-canvas"/);
  assert.match(hdHtml, /data-testid="tetramer-btn-hbaa"/);
  assert.match(hdHtml, /data-testid="tetramer-btn-hbss"/);
  assert.match(hdHtml, /Phe85/);
  assert.match(hdHtml, /Leu88/);
  assert.match(hdHtml, /bukan model atomik PDB/i);

  const procHtml = renderToStaticMarkup(
    React.createElement(GeneticsReferenceView, {
      mode: 'genetics',
      activePipeline: 'three_procedural',
      onBackTo3D: () => {},
    }),
  );
  assert.doesNotMatch(procHtml, /data-testid="hbb-tetramer-canvas"/);
  assert.match(procHtml, /Mode Lab \(BLENDER HD\)/);
});
