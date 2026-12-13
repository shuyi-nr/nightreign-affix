import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Include dynamic imports in the offline release. A new cache is created
// whenever the HTML, asset names or worker logic changes.
function offlineRelease(): Plugin {
  return {
    name: 'nightreign-offline-release',
    apply: 'build',
    writeBundle(options, bundle) {
      const dir = options.dir!;
      const worker = join(dir, 'sw.js');
      const template = readFileSync(worker, 'utf8');
      const html = readFileSync(join(dir, 'index.html'), 'utf8');
      const assets = Object.keys(bundle).filter(file => file.startsWith('assets/')).sort();
      const version = createHash('sha256').update(template).update(html).update(JSON.stringify(assets))
        .digest('hex').slice(0, 16);
      const release = { version, assets };
      writeFileSync(worker, template.replace('const RELEASE = null;', `const RELEASE = ${JSON.stringify(release)};`));
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineRelease()],
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 4096,
  },
  test: {
    // Only test this project's engine/tests — the cloned `upstream/` repo has
    // its own unrelated test suites that must not be picked up.
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
