// Runs on `npm pack` / `npm publish` for this package.
//
// - Rebuilds dist/lib from a clean directory. `tsc` never deletes output for a source file that
//   has since been removed or renamed, so building over an existing dist/lib could ship stale
//   modules nothing imports any more.
// - Builds the board check as one self-contained script (dist/lib/check.bundle.js, scripts/build-check-bundle.mjs).
// - Builds the web component with React inside (dist/lib/element, scripts/build-element.mjs).
// - Copies the repository's LICENSE next to package.json. npm only picks up a LICENSE from the
//   package's own directory, and this package lives in a workspace subdirectory while the license
//   text lives once, at the repository root.

import { execSync } from 'node:child_process';
import { copyFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

rmSync(resolve(packageDir, 'dist/lib'), { recursive: true, force: true });
execSync('npx tsc -p tsconfig.build.json', { cwd: packageDir, stdio: 'inherit' });
execSync('node scripts/build-check-bundle.mjs', { cwd: packageDir, stdio: 'inherit' });
execSync('node scripts/build-element.mjs', { cwd: packageDir, stdio: 'inherit' });
copyFileSync(resolve(packageDir, '../../LICENSE'), resolve(packageDir, 'LICENSE'));
