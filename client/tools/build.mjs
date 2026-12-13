// Builds self-contained single-file pages into client/dist/ (for the online demo / artifacts).
// Each imported ES module is wrapped in its own function scope (no name clashes), dependencies first.
// In index.html the <!--CONFIG--> placeholder receives math/config.json and switches the game to
// local play (engine in the browser, Web Crypto RNG).
//
// Usage: node client/tools/build.mjs [page.html ...]   (default: index.html gallery.html sound.html)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, '..');
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ['index.html', 'gallery.html', 'sound.html'];
const IMPORT = /^import\s+\{([^}]*)\}\s+from\s+'(\.[^']+)';?[ \t]*$/gm;

function bundle(entrySrc, entryDir) {
  const modules = new Map(); // absolute path -> id
  const exported = new Map(); // id -> Set of exported names
  const out = [];
  const bindings = (names) => names.split(',').map((s) => s.trim()).filter(Boolean)
    .map((n) => { const [a, b] = n.split(/\s+as\s+/); return b ? `${a}: ${b}` : a; }).join(', ');
  const rewrite = (src, dir) => src.replace(IMPORT, (_, names, rel) => {
    const id = load(join(dir, rel));
    for (const n of names.split(',').map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean))
      if (!exported.get(id).has(n)) throw new Error(`${rel} does not export ${n} (bundler)`);
    return `const { ${bindings(names)} } = ${id};`;
  });
  function load(abs) {
    if (modules.has(abs)) return modules.get(abs);
    const id = `__m${modules.size}_${basename(abs).replace(/\W/g, '_')}`;
    modules.set(abs, id);
    let src = rewrite(readFileSync(abs, 'utf8'), dirname(abs));
    const exp = [];
    src = src
      .replace(/^export\s+(async\s+)?function\s+(\w+)/gm, (_, a, n) => { exp.push(n); return `${a ?? ''}function ${n}`; })
      .replace(/^export\s+(const|let|class)\s+(\w+)([^\n]*)/gm, (_, k, n, rest) => {
        if (k !== 'class' && /^\s*=[^;]*,\s*\w+\s*=/.test(rest)) throw new Error(`one export per declaration please: ${n} in ${abs}`);
        exp.push(n);
        return `${k} ${n}${rest}`;
      })
      .replace(/^export\s+\{([^}]*)\};?[ \t]*$/gm, (_, names) => {
        for (const n of names.split(',').map((s) => s.trim()).filter(Boolean)) { const [a, b] = n.split(/\s+as\s+/); exp.push(b ? `${b}: ${a}` : a); }
        return '';
      });
    if (/^\s*(import|export)\s/m.test(src)) throw new Error(`unsupported import/export form in ${abs}`);
    exported.set(id, new Set(exp.map((e) => e.split(':')[0].trim())));
    out.push(`// ---- ${relative(repo, abs)}\nconst ${id} = (() => {\n${src}\nreturn { ${exp.join(', ')} };\n})();`);
    return id;
  }
  const entry = rewrite(entrySrc, entryDir);
  return `${out.join('\n\n')}\n\n// ---- page\n${entry}`;
}

mkdirSync(join(root, 'dist'), { recursive: true });
for (const page of pages) {
  let html = readFileSync(join(root, page), 'utf8');
  html = html.replace(/<script type="module">([\s\S]*?)<\/script>/, (_, body) => `<script type="module">\n${bundle(body, root)}\n</script>`);
  if (html.includes('<!--CONFIG-->')) {
    const cfg = readFileSync(join(repo, 'math', 'config.json'), 'utf8').trim();
    html = html.replace('<!--CONFIG-->', `<script>globalThis.BEER_CONFIG = ${cfg};\nglobalThis.BEER_STANDALONE = true;</script>`);
  }
  writeFileSync(join(root, 'dist', page), html);
  console.log(`client/dist/${page}  ${(html.length / 1024).toFixed(1)} KB`);
}
