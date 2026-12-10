/* =========================================================
   Pomocník (make help): vypíše ciele Makefile a ich popis.
   Popis sa berie z komentára "## ..." za názvom cieľa.
   ========================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

const makefile = fs.readFileSync(path.resolve(__dirname, '..', 'Makefile'), 'utf8');

console.log('IoT Akvárium – dostupné príkazy:\n');
makefile.split(/\r?\n/).forEach((line) => {
  const m = line.match(/^([a-z][\w-]*):.*?## (.+)$/);
  if (m) console.log('  make ' + m[1].padEnd(8) + m[2]);
});
