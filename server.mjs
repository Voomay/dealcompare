import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSync } from './scraper.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const SNAPSHOT_PATH = path.join(__dirname, 'data', 'snapshot.json');
const PORT = Number(process.env.PORT || 3456);

let syncInProgress = false;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

async function readSnapshot() {
  try {
    const raw = await fs.readFile(SNAPSHOT_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (pathname === '/api/data' && req.method === 'GET') {
    const data = await readSnapshot();
    if (!data) {
      return sendJson(res, 200, {
        empty: true,
        lastSynced: null,
        stats: { totalDeals: 0, totalMatches: 0, matchesWithPriceDiff: 0, maxSavingsAmount: 0, avgSpreadPct: 0, bySource: {} },
        matches: [],
        deals: [],
      });
    }
    return sendJson(res, 200, { ...data, syncInProgress });
  }

  if (pathname === '/api/sync' && req.method === 'POST') {
    if (syncInProgress) {
      return sendJson(res, 409, { error: 'A live sync is already running.' });
    }
    syncInProgress = true;
    try {
      const payload = await runSync({ log: false });
      return sendJson(res, 200, { ...payload, syncInProgress: false });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Sync failed.' });
    } finally {
      syncInProgress = false;
    }
  }

  // Static files
  let rel = pathname === '/' ? '/index.html' : pathname;
  rel = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, rel);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      const html = await fs.readFile(path.join(filePath, 'index.html'));
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      return res.end(html);
    }
    const ext = path.extname(filePath).toLowerCase();
    const content = await fs.readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    return res.end(content);
  } catch {
    res.writeHead(404);
    return res.end('Not found');
  }
});

server.listen(PORT, () => {
  console.log(`\nDealCompare SA running at http://localhost:${PORT}\n`);
});
