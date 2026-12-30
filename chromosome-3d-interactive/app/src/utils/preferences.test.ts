import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PREFS_STORAGE_KEY,
  loadUserPreferences,
  saveUserPreferences,
} from './preferences.ts';

function makeMockStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

test('preferences save and load valid values while ignoring invalid fields', () => {
  const store = makeMockStorage();
  saveUserPreferences(
    {
      visualMode: 'fluorescent',
      morphology: 'acrocentric',
      labelsVisible: false,
      autoRotate: false,
      spindleVisible: true,
      thermalActive: false,
      bloomEnabled: true,
    },
    store,
  );
  const loaded = loadUserPreferences(store);
  assert.equal(loaded.visualMode, 'fluorescent');
  assert.equal(loaded.morphology, 'acrocentric');
  assert.equal(loaded.labelsVisible, false);
  assert.equal(loaded.bloomEnabled, true);

  store.setItem(PREFS_STORAGE_KEY, JSON.stringify({ visualMode: 'bad', morphology: 'bad', autoRotate: 'yes' }));
  const sanitized = loadUserPreferences(store);
  assert.deepEqual(sanitized, {});
});
