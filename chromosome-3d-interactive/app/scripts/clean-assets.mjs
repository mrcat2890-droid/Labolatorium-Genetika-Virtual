import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const parentDir = path.resolve(__dirname, '..', '..');
const assetsDir = path.join(parentDir, 'assets');

// Remove stale hashed Vite bundles in chromosome-3d-interactive/assets/ before rebuilding
if (fs.existsSync(assetsDir)) {
  fs.rmSync(assetsDir, { recursive: true, force: true });
}
