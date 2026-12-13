// Inlines the ES modules of a client page into one self-contained HTML file in client/dist/.
// Usage: node client/tools/build.mjs [page.html ...]   (default: gallery.html)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['gallery.html'];

function inlineModule(file, seen) {
  if (seen.has(file)) return '';
  seen.add(file);
  let src = readFileSync(file, 'utf8');
  let deps = '';
  src = src.replace(/^import\s+[^;]*?from\s+'(\.[^']+)';\s*$/gm, (_, rel) => {
    deps += inlineModule(join(dirname(file), rel), seen);
    return '';
  });
  src = src
    .replace(/^export\s+\{[^}]*\};?\s*$/gm, '')
    .replace(/^export\s+(?=(async\s+)?function|const|let|class)/gm, '');
  return `${deps}\n// ---- ${file.slice(root.length + 1)}\n${src}`;
}

mkdirSync(join(root, 'dist'), { recursive: true });
for (const page of pages) {
  const html = readFileSync(join(root, page), 'utf8');
  const out = html.replace(/<script type="module">([\s\S]*?)<\/script>/, (_, body) => {
    const seen = new Set();
    let deps = '';
    const rest = body.replace(/^import\s+[\s\S]*?from\s+'(\.[^']+)';\s*$/gm, (_, rel) => {
      deps += inlineModule(join(root, rel), seen);
      return '';
    });
    return `<script type="module">\n${deps}\n// ---- page\n${rest}</script>`;
  });
  writeFileSync(join(root, 'dist', page), out);
  console.log(`client/dist/${page}  ${(out.length / 1024).toFixed(1)} KB`);
}
