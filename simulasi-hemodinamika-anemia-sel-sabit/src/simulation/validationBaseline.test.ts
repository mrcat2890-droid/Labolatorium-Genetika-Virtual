import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScientificValidationReport } from './validationBaseline';

test('buildScientificValidationReport passes every physics, rheology, agent, and audio criterion', () => {
  const rows = buildScientificValidationReport();
  assert.ok(rows.length >= 12, `Expected at least 12 validation rows, got ${rows.length}`);

  const categories = new Set(rows.map((r) => r.category));
  assert.ok(categories.has('Fisika Aliran'));
  assert.ok(categories.has('Reologi & Oksigenasi'));
  assert.ok(categories.has('Stokastik & Agen'));
  assert.ok(categories.has('Audio & Visualisasi'));

  for (const row of rows) {
    assert.equal(
      row.passed,
      true,
      `Validation row "${row.id}" failed: before="${row.beforeValue}" after="${row.afterValue}" target="${row.theoreticalTarget}"`,
    );
    assert.ok(row.beforeValue.length > 0 && row.afterValue.length > 0);
  }
});
