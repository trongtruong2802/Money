import { mkdir, copyFile } from 'node:fs/promises';

// Only browser assets belong in the deployment. server.mjs is local-only.
const assets = [
  'statements.js','statement-worker.js','vendor/xlsx.full.min.js','vendor/SheetJS-LICENSE.txt','index.html', 'style.css', 'app.js', 'core.js', 'db.js', 'sw.js',
  'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
];
await mkdir(new URL('./dist/vendor/', import.meta.url), { recursive: true });
await mkdir(new URL('./dist/', import.meta.url), { recursive: true });
for (const name of assets) {
  await copyFile(new URL(name, import.meta.url), new URL(`./dist/${name}`, import.meta.url));
}
console.log(`Built ${assets.length} static assets in dist/`);
