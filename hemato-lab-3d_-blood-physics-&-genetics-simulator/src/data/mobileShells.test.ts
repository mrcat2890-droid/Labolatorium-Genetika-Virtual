import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MobileStudyShell } from '../components/MobileStudyShell';
import { MobileShell } from '../components/MobileShell';
import { buildBloodPlainNarration } from '../utils/learningMode';
import { createEmptyProgress } from './studyQuiz';

const sampleMetrics = {
  meanVelocityUmSec: 360,
  shearRateInverseSec: 120,
  agglutinationIndexPct: 0,
  hemolysisIndexPct: 0,
  activeCrossLinks: 0,
  currentMagnification: 400,
  reynoldsNumber: 74,
  wallShearStressDynCm2: 12.1,
  wallShearStressPa: 1.21,
  bloodViscosityCp: 3.85,
  flowRegime: 'LAMINAR' as const,
};

test('MobileStudyShell renders quick-strip when closed and 2-detent sheet when half', () => {
  const narration = buildBloodPlainNarration('A+', null, { antiA: false, antiB: false, antiD: false }, false);
  const closed = renderToStaticMarkup(
    React.createElement(MobileStudyShell, {
      bloodType: 'A+',
      activeReagents: { antiA: false, antiB: false, antiD: false },
      learnNarration: narration,
      learnTab: 'coba',
      detent: 'closed',
      glassLevel: 'medium',
      missionIdx: 0,
      completedMissions: [1],
      labAboGeno: 'IAi',
      labRhGeno: 'Dd',
      studyProgress: { ...createEmptyProgress(), completedMissions: [1] },
      onDetentChange: () => {},
      onLearnTabChange: () => {},
      onGlassLevelChange: () => {},
      onExperienceModeChange: () => {},
      onSelectBloodType: () => {},
      onToggleReagent: () => {},
      onRunWellsTest: () => {},
      onMissionIdxChange: () => {},
      onApplyMission: () => {},
      onChangeGenotype: () => {},
      onFocusEpitopes: () => {},
      onRecordQuiz: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(closed, /data-testid="mobile-study-quick-strip"/);
  assert.doesNotMatch(closed, /data-testid="mobile-study-sheet"/);
  assert.match(closed, /data-testid="mobile-zen-btn"/);

  const half = renderToStaticMarkup(
    React.createElement(MobileStudyShell, {
      bloodType: 'A+',
      activeReagents: { antiA: false, antiB: false, antiD: false },
      learnNarration: narration,
      learnTab: 'misi',
      detent: 'half',
      glassLevel: 'medium',
      missionIdx: 0,
      completedMissions: [1],
      labAboGeno: 'IAi',
      labRhGeno: 'Dd',
      studyProgress: { ...createEmptyProgress(), completedMissions: [1] },
      onDetentChange: () => {},
      onLearnTabChange: () => {},
      onGlassLevelChange: () => {},
      onExperienceModeChange: () => {},
      onSelectBloodType: () => {},
      onToggleReagent: () => {},
      onRunWellsTest: () => {},
      onMissionIdxChange: () => {},
      onApplyMission: () => {},
      onChangeGenotype: () => {},
      onFocusEpitopes: () => {},
      onRecordQuiz: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(half, /data-testid="mobile-study-sheet"/);
  assert.match(half, /aria-modal="false"/);
  assert.match(half, /data-testid="mobile-sheet-handle"/);
});

test('MobileShell renders quick-strip and physics tab with quality tier + FPS', () => {
  const closed = renderToStaticMarkup(
    React.createElement(MobileShell, {
      bloodType: 'A+',
      donorBloodType: null,
      activeReagents: { antiA: false, antiB: false, antiD: false },
      flowSpeedMultiplier: 1.0,
      shearStressLevel: 0.45,
      oxygenationLevel: 0.95,
      showParticleTrails: true,
      triggerHemolysis: false,
      zoomPreset: '400x',
      metrics: sampleMetrics,
      qualityTier: 'medium',
      perfStats: {
        fps: 55,
        effectiveDpr: 1.35,
        qualityTier: 'medium',
        shadowEnabled: true,
        trailsAllowed: true,
      },
      activeTab: 'physics',
      detent: 'closed',
      quizActive: false,
      quizRound: 1,
      quizScore: 0,
      quizStreak: 0,
      quizFeedback: null,
      onDetentChange: () => {},
      onTabChange: () => {},
      onExperienceModeChange: () => {},
      onSelectBloodType: () => {},
      onToggleReagent: () => {},
      onRunForwardTypingTest: () => {},
      onClearSample: () => {},
      onFlowSpeedChange: () => {},
      onShearStressChange: () => {},
      onOxygenationChange: () => {},
      onToggleParticleTrails: () => {},
      onToggleHemolysis: () => {},
      onQualityTierChange: () => {},
      onSelectZoom: () => {},
      onCameraCommand: () => {},
      onStartQuiz: () => {},
      onSubmitQuizAnswer: () => {},
      onNextQuizPatient: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(closed, /data-testid="mobile-lab-quick-strip"/);
  assert.doesNotMatch(closed, /data-testid="mobile-lab-sheet"/);

  const half = renderToStaticMarkup(
    React.createElement(MobileShell, {
      bloodType: 'A+',
      donorBloodType: null,
      activeReagents: { antiA: false, antiB: false, antiD: false },
      flowSpeedMultiplier: 1.0,
      shearStressLevel: 0.45,
      oxygenationLevel: 0.95,
      showParticleTrails: true,
      triggerHemolysis: false,
      zoomPreset: '400x',
      metrics: sampleMetrics,
      qualityTier: 'medium',
      perfStats: {
        fps: 55,
        effectiveDpr: 1.35,
        qualityTier: 'medium',
        shadowEnabled: true,
        trailsAllowed: true,
      },
      activeTab: 'physics',
      detent: 'half',
      quizActive: false,
      quizRound: 1,
      quizScore: 0,
      quizStreak: 0,
      quizFeedback: null,
      onDetentChange: () => {},
      onTabChange: () => {},
      onExperienceModeChange: () => {},
      onSelectBloodType: () => {},
      onToggleReagent: () => {},
      onRunForwardTypingTest: () => {},
      onClearSample: () => {},
      onFlowSpeedChange: () => {},
      onShearStressChange: () => {},
      onOxygenationChange: () => {},
      onToggleParticleTrails: () => {},
      onToggleHemolysis: () => {},
      onQualityTierChange: () => {},
      onSelectZoom: () => {},
      onCameraCommand: () => {},
      onStartQuiz: () => {},
      onSubmitQuizAnswer: () => {},
      onNextQuizPatient: () => {},
      onToggleZen: () => {},
    }),
  );
  assert.match(half, /data-testid="mobile-lab-sheet"/);
  assert.match(half, /data-testid="quality-tier-control"/);
  assert.match(half, /55 FPS/);
});
