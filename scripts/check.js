/* =========================================================
   Kontrola projektu (make check)
   1. povinné súbory existujú
   2. syntax všetkých JS súborov (node --check)
   3. základná kontrola data/index.html
   Pri chybe skončí kódom 1, aby zlyhal make aj CI.
   ========================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const errors = [];

function ok(msg) { console.log('  OK    ' + msg); }
function fail(msg) { console.log('  CHYBA ' + msg); errors.push(msg); }

// Všetky súbory s danou príponou v priečinku (rekurzívne)
function listFiles(dir, ext) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return listFiles(rel, ext);
    return e.name.endsWith(ext) ? [rel] : [];
  });
}

/* ---------- 1. Povinné súbory ---------- */
console.log('Povinné súbory:');
[
  'README.md', '.gitignore', 'Makefile',
  'data/index.html', 'data/css/style.css', 'data/js/logic.js', 'data/js/app.js'
].forEach((f) => (fs.existsSync(path.join(ROOT, f)) ? ok(f) : fail('chýba ' + f)));

/* ---------- 2. Syntax JavaScriptu ---------- */
console.log('Syntax JavaScriptu (node --check):');
const jsFiles = ['data', 'scripts', 'tests'].flatMap((d) => listFiles(d, '.js'));
jsFiles.forEach((f) => {
  const r = spawnSync(process.execPath, ['--check', path.join(ROOT, f)], { encoding: 'utf8' });
  if (r.status === 0) ok(f);
  else fail(f + '\n' + r.stderr.trim());
});

/* ---------- 3. Kontrola HTML ---------- */
console.log('Kontrola data/index.html:');
const htmlPath = path.join(ROOT, 'data', 'index.html');
if (fs.existsSync(htmlPath)) {
  const html = fs.readFileSync(htmlPath, 'utf8');

  // Povinné časti dokumentu
  const required = {
    'DOCTYPE': /^<!DOCTYPE html>/i,
    'jazyk <html lang>': /<html[^>]*\slang="[a-z]{2}"/i,
    'kódovanie UTF-8': /<meta charset="utf-8">/i,
    'meta viewport (responzivita)': /<meta[^>]*name="viewport"/i,
    '<title>': /<title>[^<]+<\/title>/i
  };
  Object.entries(required).forEach(([name, re]) => (re.test(html) ? ok(name) : fail('chýba ' + name)));

  // Párové značky musia mať rovnaký počet otvorení a zatvorení
  ['html', 'head', 'body', 'header', 'main', 'section', 'footer', 'ul', 'script'].forEach((tag) => {
    const open = (html.match(new RegExp('<' + tag + '[\\s>]', 'gi')) || []).length;
    const close = (html.match(new RegExp('</' + tag + '>', 'gi')) || []).length;
    if (open === close) ok('<' + tag + '> ' + open + 'x');
    else fail('<' + tag + '> otvorené ' + open + 'x, zatvorené ' + close + 'x');
  });

  // Duplicitné id by rozbili JavaScript (getElementById)
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  dupes.length ? fail('duplicitné id: ' + dupes.join(', ')) : ok(ids.length + ' unikátnych id');

  // Odkazy na CSS/JS: musia byť lokálne (bez CDN) a súbor musí existovať
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  refs.forEach((ref) => {
    if (/^(https?:)?\/\//i.test(ref)) return fail('externý zdroj (CDN nie je povolené): ' + ref);
    const target = path.join(ROOT, 'data', ref);
    fs.existsSync(target) ? ok('odkaz ' + ref) : fail('neexistujúci súbor: ' + ref);
  });
}

/* ---------- Výsledok ---------- */
if (errors.length) {
  console.error('\nKontrola zlyhala: ' + errors.length + ' chýb.');
  process.exit(1);
}
console.log('\nKontrola prebehla úspešne.');
