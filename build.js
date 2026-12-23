'use strict';

// Bundles src/ into one self-contained HTML file that works offline.
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, 'src');
const read = (name) => fs.readFileSync(path.join(src, name), 'utf8');
const inlineScript = (name) => `<script>\n${read(name).replace(/<\/script/gi, '<\\/script')}\n</script>`;

const noscript = `
  <noscript>
    <p style="max-width:640px;margin:24px auto;padding:18px 20px;border:2px solid #e6a229;border-radius:12px;background:#fef6e4;color:#5c3804;font-family:sans-serif;">
      JavaScript is disabled / JavaScript está desactivado / JavaScript est désactivé.
    </p>
  </noscript>`;

const html = read('template.html')
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${read('styles.css')}\n</style>`)
  .replace(/\s*<script defer src="[^"]+"><\/script>/g, '')
  .replace('<body>', () => `<body>${noscript}`)
  .replace('</body>', () => `${['i18n.js', 'bingo-engine.js', 'app.js'].map(inlineScript).join('\n')}\n</body>`);

const dist = path.join(__dirname, 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(__dirname, 'word-bingo.html'), html);

console.log(`Built dist/index.html and word-bingo.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
