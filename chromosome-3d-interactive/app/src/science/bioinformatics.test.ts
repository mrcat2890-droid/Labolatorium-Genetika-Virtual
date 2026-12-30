import assert from 'node:assert/strict';
import test from 'node:test';
import { CHROMATIN_PROTEINS, UNIPROT_TTL_MS } from './bioinformatics.ts';

test('CHROMATIN_PROTEINS uses verified human UniProt/PDB accessions (no 3R6I)', () => {
  const byId = Object.fromEntries(CHROMATIN_PROTEINS.map((p) => [p.id, p]));
  assert.equal(byId.cenpa.uniprotId, 'P49450');
  assert.equal(byId.cenpa.pdbId, '3AN2');
  assert.equal(byId.terf2.uniprotId, 'Q15554');
  assert.equal(byId.smc2.uniprotId, 'O95347');
  assert.equal(byId.ncp.pdbId, '1AOI');
  for (const p of CHROMATIN_PROTEINS) {
    assert.notEqual(p.pdbId, '3R6I');
    assert.match(p.uniprotUrl, /^https:\/\/www\.uniprot\.org\/uniprotkb\//);
  }
  assert.equal(UNIPROT_TTL_MS, 24 * 60 * 60 * 1000);
});
