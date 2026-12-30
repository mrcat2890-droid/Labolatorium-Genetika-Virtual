import assert from 'node:assert/strict';
import test from 'node:test';
import { CURATED_RCSB_ENTRIES, parsePdbText } from './pdbParser.ts';

const SAMPLE_PDB = [
  'HEADER    NUCLEOSOME TEST                         01-JAN-26   1TST',
  'TITLE     MINIMAL SYNTHETIC TEST NUCLEOSOME',
  'ATOM      1  P    DA A   1       0.000   0.000   0.000  1.00 10.00           P',
  'ATOM      2  CA  ALA B   2      10.000   0.000   0.000  1.00 12.00           C',
  'ATOM      3  H   ALA B   2      10.500   0.000   0.000  1.00 10.00           H',
  'HETATM    4 MG    MG C   3       0.000  10.000   0.000  1.00 15.00          MG',
].join('\n');

test('parsePdbText parses ATOM/HETATM, filters H, and normalizes coordinates', () => {
  const parsed = parsePdbText(SAMPLE_PDB, 'FALL', 'file');
  assert.equal(parsed.id, '1TST');
  assert.equal(parsed.rawAtomCount, 3);
  assert.equal(parsed.sampledAtomCount, 3);
  assert.deepEqual(parsed.chains.sort(), ['A', 'B', 'C']);

  // Centered around origin
  const avgX = parsed.atoms.reduce((s, a) => s + a.x, 0) / parsed.atoms.length;
  assert.ok(Math.abs(avgX) < 1e-6);
});

test('CURATED_RCSB_ENTRIES includes only verified human cytogenetic PDB IDs', () => {
  const ids = CURATED_RCSB_ENTRIES.map((e) => e.id);
  assert.deepEqual(ids, ['1AOI', '3AN2']);
  assert.throws(() => parsePdbText('REMARK EMPTY'), /ATOM\/HETATM/);
});
