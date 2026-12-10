/* =========================================================
   Lokálny webový server pre priečinok data/ (make run)
   Len vstavané moduly Node.js, žiadne knižnice.
   Port: argument (make run PORT=3000), premenná PORT alebo 8080.
   ========================================================= */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'data');
const PORT = Number(process.argv[2]) || Number(process.env.PORT) || 8080;

// Typy súborov, ktoré dashboard používa
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  // Z URL vezmeme len cestu (bez ?parametrov), "/" = index.html
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (e) {
    return send(res, 400, 'Bad request');
  }
  if (urlPath.endsWith('/')) urlPath += 'index.html';

  // Ochrana: súbor musí ležať vo vnútri priečinka data/
  const file = path.resolve(ROOT, '.' + urlPath);
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    return send(res, 403, 'Forbidden');
  }

  fs.readFile(file, (err, content) => {
    if (err) return send(res, 404, 'Not found: ' + urlPath);
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    res.end(content);
  });
  console.log(req.method + ' ' + urlPath);
});

function send(res, code, text) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(text);
}

server.on('error', (err) => {
  console.error('Server sa nepodarilo spustiť: ' + err.message);
  process.exit(1);
});

server.listen(PORT, () => {
  console.log('Dashboard beží na http://localhost:' + PORT + '  (ukončenie: Ctrl+C)');
});
