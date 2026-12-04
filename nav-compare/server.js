// 3사 네비 경로 비교 — PC에서 실행하는 로컬 서버
// 외부 의존성 없이 Node.js 18+ 만으로 실행됩니다.  →  node server.js
// (Vercel에 올리면 이 파일 대신 api/*.js 가 같은 일을 합니다. 핵심 로직은 lib/core.js)

const http = require('http');
const fs = require('fs');
const path = require('path');

loadDotEnv(path.join(__dirname, '.env'));

const { handleApi, sendJson, readKeys, providersOf } = require('./lib/core');

const PORT = Number(process.env.PORT || 3000);

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname.startsWith('/api/')) {
    try {
      const { status, body } = await handleApi(u.pathname, u.searchParams, req.headers);
      return sendJson(res, body, status);
    } catch (err) {
      return sendJson(res, { error: String((err && err.message) || err) }, 500);
    }
  }
  return serveStatic(u.pathname, res);
});

server.listen(PORT, () => {
  console.log(`네비 비교 앱 실행 중 → http://localhost:${PORT}`);
  const k = readKeys();
  const has = providersOf(k);
  const anyKey = Object.values(has).some(Boolean);
  for (const [p, ok] of Object.entries(has)) {
    console.log(`  ${p.padEnd(6)} ${ok ? '실제 API' : anyKey ? '키 없음 → 비교에서 제외' : '키 없음 → 데모(가상) 경로'}`);
  }
  console.log(`  접근 코드 ${k.accessCode ? '사용' : '없음'}`);
});

// ───────────────────────── 유틸 ─────────────────────────

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};
function serveStatic(p, res) {
  const root = path.join(__dirname, 'public');
  const file = path.normalize(path.join(root, p === '/' ? 'index.html' : p));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
