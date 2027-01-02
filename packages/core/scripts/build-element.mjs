// Builds `@iyulab/u-board/element`: the web component with React inside, into `dist/lib/element/`.
//
// A page not written in React would otherwise take `react` and `react-dom` only to hand a board to `BoardView`. What needs React is written into
// the file — React itself, the canvas viewer, the widget library's React wrapper — and everything else stays an import: the widget library defines
// custom elements, and a page that uses it beside a board must not define them twice; the chart engine and the class compiler still load when a board
// first needs them. Every import left is one of this package's own dependencies, which the build holds it to.
//
// The licenses of what is written in are beside it, in THIRD-PARTY-NOTICES.md.
//
//   node scripts/build-element.mjs            (also run by `build:lib` and `prepack`)

import { readFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { dependencies } = JSON.parse(readFileSync(resolve(packageDir, 'package.json'), 'utf-8'));

/** The dependencies that import React: written in, with it. */
const WITH_REACT = ['@canvas-kit/viewer', '@lit/react', '@iyulab/u-widgets/react'];
/** Whether an import stays one. */
export const staysImport = id => !WITH_REACT.includes(id) && Object.keys(dependencies).some(name => id === name || id.startsWith(`${name}/`));

/** Writes the element into `outDir` and returns the names of the files and what they import. */
export async function buildElement({ outDir = resolve(packageDir, 'dist/lib/element') } = {}) {
  const [{ output }] = [await build({
    root: packageDir,
    configFile: false,
    logLevel: 'warn',
    // A page without a bundler has no `process`, and React picks its production build by this.
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      outDir,
      emptyOutDir: true,
      target: 'es2022',
      minify: true,
      sourcemap: false,
      license: { fileName: 'THIRD-PARTY-NOTICES.md' },
      lib: { entry: resolve(packageDir, 'src/element-entry.ts'), formats: ['es'], fileName: () => 'element.js' },
      rolldownOptions: { external: staysImport },
    },
  })].flat();
  return output;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  rmSync(resolve(packageDir, 'dist/lib/element'), { recursive: true, force: true });
  const output = await buildElement();
  const files = new Set(output.map(({ fileName }) => fileName));
  const imports = [...new Set(output.flatMap(chunk => [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]))].filter(id => !files.has(id));
  const strange = imports.filter(id => !staysImport(id));
  if (strange.length > 0) throw new Error(`the element imports what this package does not depend on: ${strange.join(', ')}`);
  console.log(`element: ${[...files].join(', ')} — imports ${imports.sort().join(', ')}`);
}
