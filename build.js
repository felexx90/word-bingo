'use strict';

// Bundles src/ into one self-contained HTML file that works offline.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const src = path.join(__dirname, 'src');
const read = (name) => fs.readFileSync(path.join(src, name), 'utf8');
const scripts = ['i18n.js', 'bingo-engine.js', 'app.js'].map((name) => `\n${read(name).replace(/<\/script/gi, '<\\/script')}\n`);
const scriptHashes = scripts.map((code) => `'sha256-${crypto.createHash('sha256').update(code).digest('base64')}'`);

// Only the bundled scripts may run, and the page cannot contact other servers.
const csp = [
  "default-src 'none'",
  `script-src ${scriptHashes.join(' ')}`,
  "style-src 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');

const noscript = `
  <noscript>
    <p style="max-width:640px;margin:24px auto;padding:18px 20px;border:2px solid #e6a229;border-radius:12px;background:#fef6e4;color:#5c3804;font-family:sans-serif;">
      JavaScript is disabled / JavaScript está desactivado / JavaScript est désactivé.
    </p>
  </noscript>`;

const html = read('template.html')
  .replace('<meta charset="UTF-8">', (tag) => `${tag}\n  <meta http-equiv="Content-Security-Policy" content="${csp}">`)
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${read('styles.css')}\n</style>`)
  .replace(/\s*<script defer src="[^"]+"><\/script>/g, '')
  .replace('<body>', () => `<body>${noscript}`)
  .replace('</body>', () => `${scripts.map((code) => `<script>${code}</script>`).join('\n')}\n</body>`);

const dist = path.join(__dirname, 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(__dirname, 'word-bingo.html'), html);

// Response headers for Cloudflare static assets
fs.writeFileSync(
  path.join(dist, '_headers'),
  `/*
  Content-Security-Policy: frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`
);

console.log(`Built dist/index.html and word-bingo.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
