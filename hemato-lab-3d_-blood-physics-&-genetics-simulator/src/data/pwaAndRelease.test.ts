import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '../..');

test('Manifest PWA menggunakan path relatif dan metadata Bahasa Indonesia v2.0.0', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '2.0.0');

  const manifestPath = path.join(ROOT, 'public/manifest.webmanifest');
  assert.ok(fs.existsSync(manifestPath));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.lang, 'id');
  assert.equal(manifest.icons[0].src, './icon.svg');
});

test('Icon SVG dan Service Worker hemato-lab-v2.0.0 hanya memuat asset relatif', () => {
  const icon = fs.readFileSync(path.join(ROOT, 'public/icon.svg'), 'utf8');
  assert.ok(icon.includes('<svg') && icon.includes('</svg>'));

  const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  assert.ok(sw.includes("hemato-lab-v2.0.0"));
  assert.ok(sw.includes("'./manifest.webmanifest'"));
  assert.ok(sw.includes("'./icon.svg'"));
  assert.equal(sw.includes("'/assets/"), false, 'SW tidak boleh memakai path absolut /assets/');
});

test('index.html menautkan manifest dan icon relatif serta registrasi SW hanya di produksi', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('href="./manifest.webmanifest"'));
  assert.ok(html.includes('href="./icon.svg"'));

  const mainTsx = fs.readFileSync(path.join(ROOT, 'src/main.tsx'), 'utf8');
  assert.ok(mainTsx.includes('import.meta.env.PROD'));
  assert.ok(mainTsx.includes("register('./sw.js'"));
});