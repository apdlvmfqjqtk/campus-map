const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const port = Number(process.env.PORT || 3000);
const open = process.platform === 'win32' && process.argv.includes('--open');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = url === '/' ? 'index.html' : url.slice(1);
  const ext = path.extname(file);
  if (!mime[ext] || !/^(?:(?:src|photos|vendor)\/)?[a-zA-Z0-9_.-]+$/.test(file) || file === 'server.js') {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(__dirname, file), (err, data) => {
    if (err) return res.writeHead(404).end('File not found');
    res.writeHead(200, {
      'Content-Type': mime[ext],
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  });
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE' && open && !process.env.PORT) {
    server.listen(0, 'localhost');
    return;
  }
  console.error(
    err.code === 'EADDRINUSE'
      ? 'Port in use. Check http://localhost:' + port + ' or specify PORT.'
      : err.message
  );
  process.exitCode = 1;
});
server.listen(port, 'localhost', () => {
  const address = 'http://localhost:' + server.address().port;
  console.log('Campus map running at ' + address);
  if (open) {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', address], { windowsHide: true });
  }
});
