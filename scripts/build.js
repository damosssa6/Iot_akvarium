/* =========================================================
   Build (make build): skopíruje web súbory z data/ do dist/
   Obsah dist/ sa neskôr nahrá do LittleFS na ESP8266.
   ========================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'data');
const DIST = path.join(ROOT, 'dist');

if (!fs.existsSync(path.join(SRC, 'index.html'))) {
  console.error('Chýba data/index.html, build sa nedá vytvoriť.');
  process.exit(1);
}

// Vždy začíname s prázdnym dist/, aby tam neostali staré súbory
fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(SRC, DIST, { recursive: true });

// Výpis skopírovaných súborov a ich veľkosti (LittleFS má málo miesta)
let total = 0;
(function list(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) return list(abs);
    const size = fs.statSync(abs).size;
    total += size;
    console.log('  ' + path.relative(ROOT, abs).split(path.sep).join('/') + '  ' + (size / 1024).toFixed(1) + ' kB');
  });
})(DIST);

console.log('Build hotový: dist/ (' + (total / 1024).toFixed(1) + ' kB spolu)');
