// Produce a single offline HTML using native browser modules and an import map.
// Run with Node.js. No npm packages or network calls are required.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';

const base = new URL('../', import.meta.url);
const read = (name) => readFileSync(new URL(name, base));
const names = (folder) => readdirSync(new URL(folder, base));
const data = (mime, bytes) => 'data:' + mime + ';base64,' + bytes.toString('base64');
const imports = {},
  assets = {};
for (const dir of ['vendor', 'src']) {
  for (const name of names(dir).filter((s) => s.endsWith('.js'))) {
    // Data URLs have no relative path base, so use bare module specifiers.
    const source = read(dir + '/' + name)
      .toString()
      .replace(
        /(["'])(\.\.?\/(?:vendor\/)?[\w.-]+\.js)\1/g,
        (_, quote, path) => quote + 'kyu/' + basename(path) + quote
      );
    imports['kyu/' + name] = data('text/javascript', Buffer.from(source));
  }
}
for (const name of names('photos')) {
  const path = 'photos/' + name;
  assets[path] = data('image/webp', read(path));
}
assets['scene.glb'] = data('model/gltf-binary', read('scene.glb'));
assets['roads.json'] = data('application/json', read('roads.json'));
const licenses = names('vendor')
  .filter((s) => s.endsWith('.txt'))
  .map((s) => read('vendor/' + s).toString())
  .join('\n');
const css = read('style.css')
  .toString()
  .replace('./vendor/font.woff2', data('font/woff2', read('vendor/font.woff2')));
const html = read('index.html')
  .toString()
  .replace(/<link rel="preload"[^>]*>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    /<link rel="stylesheet" href="\.\/studio\.css">/,
    () => '<style>' + read('studio.css').toString() + '</style>'
  )
  .replace('./logo.svg', data('image/svg+xml', read('logo.svg')))
  .replace(/<script>[\s\S]+?<\/script>\s*<script type="module"[^>]*><\/script>/, () =>
    [
      '<script type="application/json" id="assets">' + JSON.stringify(assets) + '</script>',
      '<script type="importmap">' + JSON.stringify({ imports }) + '</script>',
      '<script type="module">import "kyu/app.js";</script>',
      '<script type="text/plain" id="licenses">' + licenses + '</script>',
    ].join('\n')
  );
if (!html.includes('kyu/app.js') || html.includes('href="./style.css"')) throw Error('Check HTML asset tags');
mkdirSync(new URL('dist/', base), { recursive: true });
writeFileSync(new URL('dist/Konyang-Campus-Map.html', base), html);
// A small adjacent launcher keeps file:// storage shared with the campus file.
writeFileSync(
  new URL('dist/Indoor-Editor.html', base),
  '<!doctype html><html lang="ko"><meta charset="utf-8"><title>실내 지도 편집기</title>' +
    '<meta http-equiv="refresh" content="0;url=./Konyang-Campus-Map.html#indoor">' +
    '<a href="./Konyang-Campus-Map.html#indoor">실내 지도 열기</a></html>'
);
console.log('dist/Konyang-Campus-Map.html', Math.round(Buffer.byteLength(html) / 1024) + ' KiB');
