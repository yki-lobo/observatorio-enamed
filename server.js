import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);

function sendFile(req, res, filePath, reqPath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isImmutable = filePath.includes(`${path.sep}assets${path.sep}`);
  const cacheControl = isImmutable
    ? 'public, max-age=31536000, immutable'
    : ext === '.json'
      ? 'public, max-age=3600'
      : 'no-cache';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      console.error(`[HTTP 404] ${req.method} ${reqPath}`);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const acceptEncoding = req.headers['accept-encoding'] || '';
    const headers = {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
    };

    if (COMPRESSIBLE.has(ext) && data.length > 1024 && acceptEncoding.includes('gzip')) {
      zlib.gzip(data, (zErr, gzData) => {
        if (zErr) {
          res.writeHead(200, headers);
          res.end(data);
          return;
        }
        headers['Content-Encoding'] = 'gzip';
        headers['Vary'] = 'Accept-Encoding';
        res.writeHead(200, headers);
        res.end(gzData);
      });
      return;
    }

    res.writeHead(200, headers);
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (reqUrl.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  let safePath = '/';
  try {
    safePath = decodeURIComponent(reqUrl.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const normalized = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
  let targetPath = path.join(DIST_DIR, normalized === '/' ? 'index.html' : normalized);

  if (!targetPath.startsWith(DIST_DIR)) {
    console.error(`[HTTP 403] ${req.method} ${reqUrl.pathname} -> ${targetPath}`);
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(targetPath, (err, stat) => {
    if (!err && stat.isFile()) {
      sendFile(req, res, targetPath, reqUrl.pathname);
      return;
    }
    if (!err && stat.isDirectory()) {
      const idx = path.join(targetPath, 'index.html');
      if (fs.existsSync(idx)) {
        sendFile(req, res, idx, reqUrl.pathname);
        return;
      }
    }
    // Never SPA-fallback missing static assets or data json files
    if (normalized.startsWith('/assets/') || normalized.startsWith('/data/')) {
      console.error(`[HTTP 404] ${req.method} ${reqUrl.pathname}`);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    sendFile(req, res, path.join(DIST_DIR, 'index.html'), reqUrl.pathname);
  });
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

server.listen(PORT, HOST, () => {
  console.log(`Observatório ENAMED listening at http://localhost:${PORT}`);
});
