import assert from 'node:assert/strict';
import test from 'node:test';
import { PART_ORDER } from '../data/chromosomeData.ts';
import {
  OKABE_ITO_PART_HEX,
  getPartColorHex,
  getPartColorNum,
} from './palette.ts';

test('Okabe-Ito palette maps all chromosome parts cleanly to valid hex/numeric colors', () => {
  for (const part of PART_ORDER) {
    const hex = getPartColorHex(part, true);
    assert.match(hex, /^#[0-9A-Fa-f]{6}$/);
    assert.equal(hex, OKABE_ITO_PART_HEX[part]);
    assert.equal(getPartColorNum(part, true), parseInt(hex.slice(1), 16));
  }
  // Ensure centromere, kinetochore, satellite, and parm are distinct under Okabe-Ito
  const distinct = new Set([
    OKABE_ITO_PART_HEX.centromere,
    OKABE_ITO_PART_HEX.kinetochore,
    OKABE_ITO_PART_HEX.satellite,
    OKABE_ITO_PART_HEX.parm,
    OKABE_ITO_PART_HEX.qarm,
    OKABE_ITO_PART_HEX.telomere,
    OKABE_ITO_PART_HEX.bands,
  ]);
  assert.equal(distinct.size, 7);
});
