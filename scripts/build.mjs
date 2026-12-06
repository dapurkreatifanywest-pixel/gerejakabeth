import { build } from 'esbuild';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const out = new URL('../docs/', import.meta.url);
const source = new URL('../src/', import.meta.url);
await mkdir(out, { recursive: true });
const result = await build({
  entryPoints: [new URL('app.js', source).pathname],
  bundle: true, platform: 'browser', format: 'iife', target: ['es2022'],
  treeShaking: true, minify: true, legalComments: 'eof', write: false,
  logLevel: 'warning', define: { 'process.env.NODE_ENV': '"production"' },
});
const js = result.outputFiles[0].text;
await writeFile(new URL('app.js', out), js);
for (const file of ['index.html', 'style.css']) await cp(new URL(file, source), new URL(file, out));
await cp(new URL('assets/', source), new URL('assets/', out), { recursive: true });
try {
  await cp(new URL('config.js', source), new URL('config.js', out), { force: false, errorOnExist: true });
} catch (error) {
  if (error.code !== 'ERR_FS_CP_EEXIST') throw error;
}
await writeFile(new URL('.nojekyll', out), '');

if (process.argv.includes('--offline')) {
  const images = {};
  for (const name of await readdir(new URL('assets/', source))) {
    const key = 'assets/' + name;
    const bytes = await readFile(new URL(key, source));
    const mime = name.endsWith('.png') ? 'image/png' : 'image/webp';
    images[key] = 'data:' + mime + ';base64,' + bytes.toString('base64');
  }
  const css = await readFile(new URL('style.css', source), 'utf8');
  const document = (await readFile(new URL('index.html', source), 'utf8'))
    .replace('<link rel="stylesheet" href="./style.css">', '<style>' + css + '</style>')
    .replace('<script src="./config.js"></script>', '')
    .replace('<script defer src="./app.js"></script>', '')
    .replaceAll(/(?:href|src)="\.\/(assets\/[^"]+)"/g, (attribute, name) => {
      if (!images[name]) return attribute;
      return attribute.startsWith('href') ? `href="${images[name]}"` : `data-initial="${name}"`;
    })
    .replace('</body>', () => '<script>globalThis.KABETH_OFFLINE=true;globalThis.KABETH_ASSETS=' + JSON.stringify(images)
      + ';document.querySelectorAll("[data-initial]").forEach(node=>node.setAttribute("src","/"+node.dataset.initial));'
      + js.replace(/<\/script/gi, '<\\/script') + '</script>\n</body>');
  await writeFile(new URL('../../Pratinjau-Gereja-Kabeth-Suli.html', import.meta.url), document);
}
console.log('GitHub Pages siap di docs/.');
