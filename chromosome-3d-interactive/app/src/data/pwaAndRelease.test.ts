import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const appRoot = path.resolve(import.meta.dirname, '..', '..');

test('PWA assets and package version are aligned at v3.0.0', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
  const manifest = JSON.parse(
    fs.readFileSync(path.join(appRoot, 'public', 'manifest.webmanifest'), 'utf8'),
  );
  const sw = fs.readFileSync(path.join(appRoot, 'public', 'sw.js'), 'utf8');
  const icon = fs.readFileSync(path.join(appRoot, 'public', 'icon.svg'), 'utf8');

  assert.equal(pkg.version, '3.0.0');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.ok(sw.includes(`chromosome-3d-v${pkg.version}`));
  assert.ok(!sw.includes('models/lab'), 'Lab models must stay outside CORE_ASSETS');
  assert.ok(!sw.includes('textures/lab'), 'Lab HDR/PBR textures must stay outside CORE_ASSETS');
  assert.ok(icon.includes('<svg'));
});

test('Portal two-way integration files link cleanly', () => {
  const genkPath = path.resolve(
    appRoot,
    '..',
    '..',
    'Simulasi Deteksi Kromosom',
    'Simulasi-Deteksi-Kromosom.html',
  );
  const genkHtml = fs.readFileSync(genkPath, 'utf8');
  assert.ok(genkHtml.includes('id="mode-choice-overlay"'));
  assert.ok(genkHtml.includes('../chromosome-3d-interactive/index.html'));
  assert.ok(genkHtml.includes("params.get('view') === 'theory'"));

  const headerSrc = fs.readFileSync(
    path.join(appRoot, 'src', 'components', 'Header.tsx'),
    'utf8',
  );
  assert.ok(headerSrc.includes('Simulasi-Deteksi-Kromosom.html?view=theory'));
});
