// 3사 경로 비교의 핵심 로직 (TMAP · 네이버 · 카카오)
// 로컬 서버(server.js)와 Vercel 함수(api/*.js)가 같은 코드를 씁니다.
//
// - API 키는 서버(또는 Vercel 함수)에서만 쓰고 브라우저로 보내지 않습니다.
// - 키가 하나도 없으면 "데모 모드"(가상 경로), 일부만 있으면 키 없는 곳은 비교에서 뺍니다.
// - ACCESS_CODE 를 설정하면, 그 코드를 아는 사람만 검색·경로 비교를 쓸 수 있습니다.
'use strict';

const crypto = require('crypto');

// ───────────────────────── 설정 ─────────────────────────
// 환경변수는 요청 때마다 읽습니다. (Vercel에서 값을 바꾸고 다시 배포해도 바로 반영)
function readKeys() {
  const env = name => String(process.env[name] || '').trim();
  return {
    tmap: env('TMAP_APP_KEY'),
    naverId: env('NAVER_CLIENT_ID'),
    naverSecret: env('NAVER_CLIENT_SECRET'),
    kakao: env('KAKAO_REST_API_KEY'),
    accessCode: env('ACCESS_CODE'),
  };
}

function providersOf(k) {
  return { tmap: !!k.tmap, naver: !!(k.naverId && k.naverSecret), kakao: !!k.kakao };
}

// ───────────────────────── 접근 코드 ─────────────────────────
// 브라우저는 한글 같은 글자를 HTTP 헤더에 그대로 넣지 못합니다. (사파리는 "Type error")
// 그래서 화면에서는 encodeURIComponent 로 바꿔 보내고, 여기서 되돌려 비교합니다.
// 예전 방식(인코딩 없이 보낸 영문·숫자 코드)도 그대로 통과합니다.
function normCode(s) {
  return String(s || '').normalize('NFKC').trim(); // 전각 숫자(１２３)·자모 조합 차이를 맞춤
}
function decodeCodeHeader(raw) {
  const s = String(raw || '');
  try { return decodeURIComponent(s); } catch { return s; }
}
function sameText(a, b) {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}
// expected: Vercel 등에 넣은 ACCESS_CODE 값, given: 요청 헤더 x-access-code 값
function codeMatches(given, expected) {
  const g = normCode(decodeCodeHeader(given));
  if (!g) return false;
  const e = normCode(expected);
  const unquoted = normCode(e.replace(/^(["'])(.*)\1$/, '$2')); // 값에 따옴표까지 넣은 경우
  return sameText(g, e) || sameText(g, unquoted);
}

// 네이버 클라우드 새 Maps 상품의 Directions 5 주소.
// (옛 AI NAVER API 주소 naveropenapi.apigw.ntruss.com 은 2026-11-24에 종료)
function naverUrl() {
  return String(process.env.NAVER_DIRECTIONS_URL || '').trim()
    || 'https://maps.apigw.ntruss.com/map-direction/v1/driving';
}

// ───────────────────────── 경로 API ─────────────────────────

// TMAP 자동차 경로안내 (SK open API)
async function routeTmap(k, s, e) {
  const res = await fetchJson('https://apis.openapi.sk.com/tmap/routes?version=1', {
    method: 'POST',
    headers: { appKey: k.tmap, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      startX: String(s.x), startY: String(s.y), endX: String(e.x), endY: String(e.y),
      reqCoordType: 'WGS84GEO', resCoordType: 'WGS84GEO',
      searchOption: '0', // 0: 추천(교통최적)
      trafficInfo: 'N',
    }),
  });
  const features = res.features || [];
  const props = (features.find(f => f.properties && f.properties.totalTime != null) || {}).properties;
  if (!props) throw new Error('TMAP 응답에 경로 요약이 없습니다');
  const pathPts = [];
  for (const f of features) {
    if (f.geometry && f.geometry.type === 'LineString') {
      for (const [x, y] of f.geometry.coordinates) pathPts.push([y, x]);
    }
  }
  return {
    durationSec: props.totalTime,
    distanceM: props.totalDistance,
    tollWon: props.totalFare ?? null,
    taxiWon: props.taxiFare ?? null,
    path: pathPts,
  };
}

// 네이버 클라우드 Maps Directions 5 (driving)
async function routeNaver(k, s, e) {
  const url = `${naverUrl()}?start=${s.x},${s.y}&goal=${e.x},${e.y}&option=traoptimal`;
  const res = await fetchJson(url, {
    headers: {
      'x-ncp-apigw-api-key-id': k.naverId,
      'x-ncp-apigw-api-key': k.naverSecret,
    },
  });
  if (res.code !== 0) throw new Error(res.message || `네이버 오류 code=${res.code}`);
  const r = res.route && res.route.traoptimal && res.route.traoptimal[0];
  if (!r) throw new Error('네이버 응답에 경로가 없습니다');
  return {
    durationSec: Math.round(r.summary.duration / 1000), // ms → s
    distanceM: r.summary.distance,
    tollWon: r.summary.tollFare ?? null,
    taxiWon: r.summary.taxiFare ?? null,
    fuelWon: r.summary.fuelPrice ?? null,
    path: (r.path || []).map(([x, y]) => [y, x]),
  };
}

// 카카오모빌리티 자동차 길찾기
async function routeKakao(k, s, e) {
  const url = `https://apis-navi.kakaomobility.com/v1/directions?origin=${s.x},${s.y}&destination=${e.x},${e.y}&priority=RECOMMEND`;
  const res = await fetchJson(url, {
    headers: { Authorization: `KakaoAK ${k.kakao}`, 'Content-Type': 'application/json' },
  });
  const r = res.routes && res.routes[0];
  if (!r) throw new Error('카카오 응답에 경로가 없습니다');
  if (r.result_code !== 0) throw new Error(r.result_msg || `카카오 오류 code=${r.result_code}`);
  const pathPts = [];
  for (const sec of r.sections || []) {
    for (const road of sec.roads || []) {
      const v = road.vertexes || [];
      for (let i = 0; i + 1 < v.length; i += 2) pathPts.push([v[i + 1], v[i]]);
    }
  }
  return {
    durationSec: r.summary.duration,
    distanceM: r.summary.distance,
    tollWon: r.summary.fare ? r.summary.fare.toll : null,
    taxiWon: r.summary.fare ? r.summary.fare.taxi : null,
    path: pathPts,
  };
}

const ROUTERS = { tmap: routeTmap, naver: routeNaver, kakao: routeKakao };

// ───────────────────────── 장소 검색 ─────────────────────────

async function searchPlaces(k, has, q, near) {
  if ((has.kakao || has.tmap) && !q.trim()) return [];
  if (has.kakao) return searchKakao(k, q, near);
  if (has.tmap) {
    const url = `https://apis.openapi.sk.com/tmap/pois?version=1&count=10&reqCoordType=WGS84GEO&resCoordType=WGS84GEO&searchKeyword=${encodeURIComponent(q)}`;
    const res = await fetchJson(url, { headers: { appKey: k.tmap, Accept: 'application/json' } });
    const pois = (res.searchPoiInfo && res.searchPoiInfo.pois && res.searchPoiInfo.pois.poi) || [];
    return pois.map(p => ({
      name: p.name,
      address: [p.upperAddrName, p.middleAddrName, p.lowerAddrName, p.roadName].filter(Boolean).join(' '),
      x: Number(p.frontLon || p.noorLon), y: Number(p.frontLat || p.noorLat),
    }));
  }
  // 데모용 장소 목록
  return DEMO_PLACES.filter(p => (p.name + p.address).includes(q.trim()) || !q.trim());
}

// 카카오: 장소(키워드) 검색 + 주소 검색
// 키워드 검색은 "장소"를 찾는 API라서, '망포동'처럼 지역명·주소만 넣으면 결과가 없을 수 있습니다.
// (질의어에서 지역명을 따로 떼어 내고 남은 키워드로 찾음 → meta.same_name)
// 그래서 주소처럼 보이거나 키워드 결과가 비면 주소 검색(search/address)도 함께 씁니다.
async function searchKakao(k, q, near) {
  const headers = { Authorization: `KakaoAK ${k.kakao}` };
  let kwUrl = `https://dapi.kakao.com/v2/local/search/keyword.json?size=10&query=${encodeURIComponent(q)}`;
  if (near) kwUrl += `&x=${near.x}&y=${near.y}&sort=accuracy`;
  const adUrl = `https://dapi.kakao.com/v2/local/search/address.json?size=10&query=${encodeURIComponent(q)}`;
  const settle = p => p.then(value => ({ ok: true, value }), reason => ({ ok: false, reason }));

  const addrLike = looksLikeAddress(q);
  const kwP = settle(fetchJson(kwUrl, { headers }));
  let adP = addrLike ? settle(fetchJson(adUrl, { headers })) : null; // 주소처럼 보이면 동시에 요청
  const kw = await kwP;
  const kwDocs = kw.ok ? kw.value.documents || [] : [];
  const sameName = kw.ok && kw.value.meta && kw.value.meta.same_name;
  const regionOnly = !!(sameName && sameName.region && sameName.region.length && !String(sameName.keyword || '').trim());
  if (!adP && (!kwDocs.length || regionOnly)) adP = settle(fetchJson(adUrl, { headers }));
  const ad = adP ? await adP : { ok: true, value: { documents: [] } };
  if (!kw.ok && !ad.ok) throw kw.reason;

  const places = kwDocs.map(d => ({
    name: d.place_name,
    address: d.road_address_name || d.address_name,
    x: Number(d.x), y: Number(d.y),
  }));
  let addrs = (ad.ok ? ad.value.documents || [] : []).map(kakaoAddressToPlace);
  if (near) addrs.sort((a, b) => haversine(near, a) - haversine(near, b)); // '중앙동'처럼 여러 곳이면 가까운 곳부터
  addrs = addrs.slice(0, 5);
  const merged = addrLike || regionOnly ? [...addrs, ...places] : [...places, ...addrs];
  return uniquePlaces(merged).slice(0, 12);
}

// '망포동', '영통로', '망포동 123-4', '영통로 200', '수원시 영통구 망포동' 처럼 주소·지역명으로 보이는지
function looksLikeAddress(q) {
  return /(동|읍|면|리|로|길|가)(\s*\d+(-\d+)?)?$/.test(q.trim());
}

// 카카오 주소 검색 결과 1건 → 목록 항목
//  REGION(지명: 망포동) · ROAD(도로명만: 영통로) → 그 지역·도로의 대표 지점
//  REGION_ADDR(지번 주소) · ROAD_ADDR(도로명 주소) → 그 주소의 건물
function kakaoAddressToPlace(d) {
  const road = d.road_address || null;
  const jibun = d.address || null;
  const full = d.address_name || (road && road.address_name) || (jibun && jibun.address_name) || '';
  const base = { kind: 'addr', x: Number(d.x), y: Number(d.y) };
  if (d.address_type === 'REGION' || d.address_type === 'ROAD') {
    return { ...base, name: full.split(' ').pop() || full, address: `${full} (지역 대표 지점)` };
  }
  const roadName = road && road.address_name;
  const jibunName = jibun && jibun.address_name;
  const building = road && road.building_name;
  const name = building || roadName || full;
  const sub = building ? (roadName || jibunName || '') : (jibunName && jibunName !== name ? jibunName : '');
  return { ...base, name, address: sub };
}

// 좌표가 없는 항목은 빼고, 같은 이름·같은 위치는 한 번만
function uniquePlaces(list) {
  const seen = new Set();
  return list.filter(p => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !p.x || !p.y || !p.name) return false;
    const key = `${p.name}|${p.x.toFixed(4)}|${p.y.toFixed(4)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const DEMO_PLACES = [
  { name: '서울역', address: '서울 용산구 한강대로 405', x: 126.9707, y: 37.5547 },
  { name: '강남역', address: '서울 강남구 강남대로 396', x: 127.0276, y: 37.4979 },
  { name: '인천국제공항 제1여객터미널', address: '인천 중구 공항로 272', x: 126.4505, y: 37.4492 },
  { name: '판교역', address: '경기 성남시 분당구 판교역로 160', x: 127.1112, y: 37.3948 },
  { name: '수원화성', address: '경기 수원시 팔달구 정조로 825', x: 127.0186, y: 37.2871 },
  { name: '잠실 롯데월드타워', address: '서울 송파구 올림픽로 300', x: 127.1025, y: 37.5126 },
  { name: '일산 킨텍스', address: '경기 고양시 일산서구 킨텍스로 217-60', x: 126.7453, y: 37.6688 },
  { name: '대전역', address: '대전 동구 중앙로 215', x: 127.4346, y: 36.3324 },
];

// ───────────────────────── 데모 경로 ─────────────────────────

function demoRoute(provider, s, e) {
  const seed = hash(`${provider}|${s.x.toFixed(4)},${s.y.toFixed(4)}|${e.x.toFixed(4)},${e.y.toFixed(4)}`);
  const rnd = mulberry32(seed);
  const straight = haversine(s, e);
  const bend = { tmap: 0.12, naver: -0.10, kakao: 0.03 }[provider];
  const pathPts = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const lat = s.y + (e.y - s.y) * t;
    const lng = s.x + (e.x - s.x) * t;
    const off = Math.sin(Math.PI * t) * bend;
    pathPts.push([lat + (e.x - s.x) * off, lng - (e.y - s.y) * off]);
  }
  const distanceM = Math.round(straight * (1.25 + rnd() * 0.15));
  const speedKmh = 38 + rnd() * 22;
  const durationSec = Math.round(distanceM / (speedKmh / 3.6));
  const tollWon = distanceM > 15000 ? Math.round((distanceM / 1000) * (30 + rnd() * 40) / 100) * 100 : 0;
  return { durationSec, distanceM, tollWon, taxiWon: Math.round((4800 + distanceM * 1.1) / 100) * 100, path: pathPts };
}

// ───────────────────────── API 처리 ─────────────────────────

// pathname: '/api/config' | '/api/search' | '/api/routes'
// params: URLSearchParams, headers: 요청 헤더(소문자 키)
// 반환값: { status, body }
async function handleApi(pathname, params, headers = {}) {
  const k = readKeys();
  const has = providersOf(k);
  const locked = !!k.accessCode;
  const codeOk = !locked || codeMatches(headers['x-access-code'], k.accessCode);

  // codeOk: 보낸 접근 코드가 맞는지 (화면에서 코드 입력칸을 보여줄지 정할 때 사용, API 사용량 없음)
  if (pathname === '/api/config') {
    return { status: 200, body: { providers: has, locked, codeOk } };
  }

  // 접근 코드가 설정돼 있으면, 맞는 코드를 보낸 요청만 처리합니다.
  if (!codeOk) {
    return { status: 401, body: { error: '접근 코드가 맞지 않습니다', needCode: true } };
  }

  if (pathname === '/api/search') {
    const q = String(params.get('q') || '').slice(0, 100);
    const nx = Number(params.get('x')), ny = Number(params.get('y'));
    const near = Number.isFinite(nx) && Number.isFinite(ny) && nx && ny ? { x: nx, y: ny } : null;
    return { status: 200, body: { demo: !has.kakao && !has.tmap, places: await searchPlaces(k, has, q, near) } };
  }

  if (pathname === '/api/routes') {
    const s = { x: Number(params.get('sx')), y: Number(params.get('sy')) };
    const e = { x: Number(params.get('ex')), y: Number(params.get('ey')) };
    if (![s.x, s.y, e.x, e.y].every(Number.isFinite)) {
      return { status: 400, body: { error: '좌표가 올바르지 않습니다' } };
    }
    // 키가 하나도 없을 때만 데모(가상) 경로를 보여줍니다.
    // 일부만 있으면 가짜 데이터를 실제 결과와 섞지 않고, 키 없는 곳은 비교에서 뺍니다.
    const anyReal = has.tmap || has.naver || has.kakao;
    const results = await Promise.all(Object.keys(ROUTERS).map(async p => {
      const t0 = Date.now();
      if (!has[p]) {
        if (!anyReal) return { provider: p, ok: true, demo: true, ...demoRoute(p, s, e) };
        return { provider: p, ok: false, skipped: true, error: 'API 키 미등록' };
      }
      try {
        return { provider: p, ok: true, demo: false, ...(await ROUTERS[p](k, s, e)), ms: Date.now() - t0 };
      } catch (err) {
        return { provider: p, ok: false, demo: false, error: String((err && err.message) || err) };
      }
    }));
    return { status: 200, body: { results } };
  }

  return { status: 404, body: { error: 'Not found' } };
}

// Vercel 함수용: api/xxx.js 에서  module.exports = vercelHandler('/api/xxx')
function vercelHandler(pathname) {
  return async (req, res) => {
    const u = new URL(req.url || '/', 'http://localhost');
    try {
      const { status, body } = await handleApi(pathname, u.searchParams, req.headers || {});
      sendJson(res, body, status);
    } catch (err) {
      sendJson(res, { error: String((err && err.message) || err) }, 500);
    }
  };
}

// ───────────────────────── 유틸 ─────────────────────────

async function fetchJson(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    let r;
    try {
      r = await fetch(url, { ...opts, signal: ctrl.signal });
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('응답 시간 초과 (10초)');
      throw new Error(`서버에 연결하지 못했습니다 (${new URL(url).host}). 인터넷 연결을 확인하세요.`);
    }
    const text = await r.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* JSON이 아닌 응답 */ }
    if (!r.ok || !data) {
      const detail = (data && (data.message || data.msg || (data.error && (data.error.message || data.error.msg)) || (data.errorMessage))) || text.slice(0, 200);
      const hint = r.status === 401 || r.status === 403 ? '키가 틀렸거나, 이 API 사용 권한이 꺼져 있습니다'
        : r.status === 429 ? '사용량 한도를 넘었습니다'
        : '요청이 실패했습니다';
      throw new Error(`${hint} (HTTP ${r.status}: ${detail})`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function sendJson(res, obj, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function haversine(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.y - a.y) * rad, dLng = (b.x - a.x) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.y * rad) * Math.cos(b.y * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

module.exports = { handleApi, vercelHandler, sendJson, readKeys, providersOf, codeMatches };
