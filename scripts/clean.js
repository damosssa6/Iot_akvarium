/* =========================================================
   Clean (make clean): zmaže vygenerovaný priečinok dist/
   Node namiesto "rm -rf", aby to fungovalo aj na Windows.
   ========================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

const DIST = path.resolve(__dirname, '..', 'dist');

if (fs.existsSync(DIST)) {
  fs.rmSync(DIST, { recursive: true, force: true });
  console.log('Zmazaný priečinok dist/');
} else {
  console.log('Priečinok dist/ neexistuje, nie je čo mazať.');
}
