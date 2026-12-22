import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { runSync } from './scraper.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const SNAPSHOT_PATH = path.join(__dirname, 'data', 'snapshot.json');
const PORT = Number(process.env.PORT || 8800);

let syncInProgress = false;

// In-memory pre-gzipped snapshot cache (auto-invalidated by file mtime)
let snapshotCache = { mtimeMs: 0, raw: null, gz: null };

// In-memory static asset cache for instant responses
const staticCache = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.xml', '.txt']);

function acceptsGzip(req) {
  return /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
}

function sendJson(req, res, status, data) {
  const raw = Buffer.from(JSON.stringify(data));
  const useGz = acceptsGzip(req) && raw.length > 1024;
  const body = useGz ? zlib.gzipSync(raw, { level: 6 }) : raw;
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Accept-Encoding',
  };
  if (useGz) headers['Content-Encoding'] = 'gzip';
  res.writeHead(status, headers);
  res.end(body);
}

async function getSnapshotBuffers() {
  try {
    const st = await fs.stat(SNAPSHOT_PATH);
    if (snapshotCache.raw && snapshotCache.mtimeMs === st.mtimeMs) {
      return snapshotCache;
    }
    const raw = await fs.readFile(SNAPSHOT_PATH);
    const gz = zlib.gzipSync(raw, { level: 6 });
    snapshotCache = { mtimeMs: st.mtimeMs, raw, gz };
    return snapshotCache;
  } catch {
    return null;
  }
}

async function serveStatic(req, res, filePath) {
  const st = await fs.stat(filePath);
  const target = st.isDirectory() ? path.join(filePath, 'index.html') : filePath;
  const targetStat = st.isDirectory() ? await fs.stat(target) : st;
  const ext = path.extname(target).toLowerCase();

  let entry = staticCache.get(target);
  if (!entry || entry.mtimeMs !== targetStat.mtimeMs) {
    const raw = await fs.readFile(target);
    const gz = COMPRESSIBLE.has(ext) && raw.length > 512 ? zlib.gzipSync(raw, { level: 6 }) : null;
    entry = { mtimeMs: targetStat.mtimeMs, raw, gz, etag: `"${targetStat.size}-${Math.floor(targetStat.mtimeMs)}"` };
    staticCache.set(target, entry);
  }

  if (req.headers['if-none-match'] === entry.etag) {
    res.writeHead(304, { ETag: entry.etag });
    return res.end();
  }

  const isAsset = ['.jpg', '.jpeg', '.png', '.webp', '.svg', '.ico'].includes(ext);
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    ETag: entry.etag,
    'Cache-Control': isAsset ? 'public, max-age=604800' : 'no-cache',
    Vary: 'Accept-Encoding',
  };

  if (entry.gz && acceptsGzip(req)) {
    headers['Content-Encoding'] = 'gzip';
    res.writeHead(200, headers);
    return res.end(entry.gz);
  }
  res.writeHead(200, headers);
  return res.end(entry.raw);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (pathname === '/api/data' && req.method === 'GET') {
    const cached = await getSnapshotBuffers();
    if (!cached) {
      return sendJson(req, res, 200, {
        empty: true,
        lastSynced: null,
        stats: { totalDeals: 0, totalMatches: 0, matchesWithPriceDiff: 0, maxSavingsAmount: 0, avgSpreadPct: 0, bySource: {} },
        matches: [],
        deals: [],
      });
    }
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-cache',
      Vary: 'Accept-Encoding',
    };
    if (acceptsGzip(req)) {
      headers['Content-Encoding'] = 'gzip';
      res.writeHead(200, headers);
      return res.end(cached.gz);
    }
    res.writeHead(200, headers);
    return res.end(cached.raw);
  }

  if (pathname === '/api/sync' && req.method === 'POST') {
    if (syncInProgress) {
      return sendJson(req, res, 409, { error: 'A live sync is already running.' });
    }
    syncInProgress = true;
    try {
      const payload = await runSync({ log: false });
      snapshotCache.mtimeMs = 0; // force refresh
      return sendJson(req, res, 200, { ...payload, syncInProgress: false });
    } catch (err) {
      return sendJson(req, res, 500, { error: err.message || 'Sync failed.' });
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
    await serveStatic(req, res, filePath);
  } catch {
    res.writeHead(404);
    return res.end('Not found');
  }
});

// Warm snapshot cache on startup
getSnapshotBuffers().catch(() => {});

server.listen(PORT, () => {
  console.log(`\nMy City Deals running at http://localhost:${PORT}\n`);
});
