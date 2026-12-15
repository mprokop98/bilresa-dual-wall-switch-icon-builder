// Builds bundle.js (used by index.html) and the standalone single-file page.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'esm',
  target: 'es2020',
  outfile: 'bundle.js',
  logLevel: 'info',
});

const html = readFileSync('index.html', 'utf8');
const js = readFileSync('bundle.js', 'utf8');
const single = html.replace(
  '<script type="module" src="./bundle.js"></script>',
  '<script type="module">\n' + js + '\n</script>'
);
writeFileSync('bilresa-icon-builder.html', single);
console.log('single file:', Math.round(Buffer.byteLength(single) / 1024) + ' KB');
