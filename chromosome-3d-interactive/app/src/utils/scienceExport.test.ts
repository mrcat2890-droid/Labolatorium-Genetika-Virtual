import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateChromosomeCsvContent,
  generateChromosomeJsonContent,
  parseKaryotypeReportJson,
} from './scienceExport.ts';

test('generateChromosomeCsvContent and JSON produce valid structured exports', () => {
  const ctx = {
    morphology: 'acrocentric' as const,
    mutation: 't_9_22' as const,
    visualMode: 'fluorescent' as const,
    colorblindMode: true,
    measurementResult: {
      mode: 'distance' as const,
      pointCount: 2,
      points: [],
      distanceUm: 4.62,
      distanceABUm: 4.62,
      distanceBCUm: null,
      angleDeg: null,
      presetLabel: 'Panjang Total (p + q)',
    },
    timestampIso: '2026-12-30T00:00:00.000Z',
  };

  const csv = generateChromosomeCsvContent(ctx);
  assert.ok(csv.startsWith('parameter,nilai\n'));
  assert.ok(csv.includes('t(9;22)(q34.1;q11.2)'));
  assert.ok(csv.includes('"4.62"'));

  const parsed = JSON.parse(generateChromosomeJsonContent(ctx));
  assert.equal(parsed.morphology.levanClass, 'acrocentric');
  assert.equal(parsed.view.okabeItoColorblindSafe, true);
  assert.equal(parsed.structuralMutation.id, 't_9_22');
  assert.equal(parsed.measurement.distanceUm, 4.62);

  const reimported = parseKaryotypeReportJson(generateChromosomeJsonContent(ctx));
  assert.equal(reimported.morphology, 'acrocentric');
  assert.equal(reimported.mutation, 't_9_22');
  assert.equal(reimported.visualMode, 'fluorescent');
  assert.equal(reimported.okabeItoColorblindSafe, true);
  assert.throws(() => parseKaryotypeReportJson('{invalid'), /JSON/);
});
