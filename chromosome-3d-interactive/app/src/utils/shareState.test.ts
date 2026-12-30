import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShareableUrl, parseSharedUrlState } from './shareState.ts';

test('parseSharedUrlState parses valid classroom params and ignores invalid values', () => {
  const parsed = parseSharedUrlState('?mode=learn&morph=acrocentric&view=fluorescent&mut=t_9_22&mission=6&labels=0&guru=1');
  assert.equal(parsed.mode, 'learn');
  assert.equal(parsed.morph, 'acrocentric');
  assert.equal(parsed.view, 'fluorescent');
  assert.equal(parsed.mut, 't_9_22');
  assert.equal(parsed.mission, 6);
  assert.equal(parsed.labels, false);
  assert.equal(parsed.guru, true);
  assert.equal(parsed.hasExplicitScene, true);

  const bad = parseSharedUrlState('?mode=unknown&morph=bogus&mission=99');
  assert.equal(bad.mode, undefined);
  assert.equal(bad.morph, undefined);
  assert.equal(bad.mission, undefined);
  assert.equal(bad.hasExplicitScene, false);
});

test('buildShareableUrl strips guru=1 so student links stay clean', () => {
  const link = buildShareableUrl('https://example.com/chromosome-3d-interactive/?guru=1', {
    mode: 'learn',
    morph: 'submetacentric',
    view: 'sem',
    mut: 'del_5p',
    labelsVisible: true,
    mission: 4,
  });
  assert.ok(!link.includes('guru='), 'Student share link must NOT include guru=1');
  assert.ok(link.includes('mut=del_5p'));
  assert.ok(link.includes('mission=4'));
});
