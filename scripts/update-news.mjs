// data/news.json に「自動のお知らせ」を足す（GitHub Actions から status と一緒に実行）。手で書いたお知らせはそのまま残す。
// 足すもの：
//   ・PLAY GAME のシート「お知らせ」に「〜の情報を公開しました」が出たら →「PLAY GAMEで「イベント名」を開催します」
//   ・YouTube の登録者数・TikTok のフォロワー数が節目（100, 200, 300, 500, 1000 …）をこえたら →「〜人になりました」
// 二度足さないように、見たものは news.json の "_auto" に記録する。
// はじめての実行（"_auto" がない）ときは、今の状態を記録するだけで足さない（昔の分が一気に並ばないように）。
// 試すだけ：node scripts/update-news.mjs --dry
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../data/news.json', import.meta.url);
const STATUS = new URL('../data/status.json', import.meta.url);
const PG_SHEET = '1LB24cc6LTDr2vjWspo_GD8tI6QsYJ1Y7x2V4LCLdo_0';
const MILESTONES = [100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000, 20000, 30000, 50000, 100000];
const DRY = process.argv.includes('--dry');

export function parseCSV(t) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head = [], ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
}
const ymd = (v) => { const m = String(v || '').normalize('NFKC').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
const today = (now = Date.now()) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
const reached = (n) => MILESTONES.filter((m) => n >= m).pop() || 0;

/** news.json（中身）・status.json・PGシートの「お知らせ」から、新しい news.json を作る。変化がなければ null */
export function nextNews(news, status, pgNews, now = Date.now()) {
  const first = !news._auto;
  const auto = structuredClone(news._auto || { seen: [], milestones: {} });
  const seen = new Set(auto.seen);
  const items = [...(news.items || [])];
  const add = [];

  // PLAY GAME：新しく情報を公開したイベント
  for (const r of pgNews) {
    const m = /「(.+?)」(?:（(.+?)）)?の情報を公開しました/.exec(r['タイトル'] || '');
    if (!m) continue;
    const key = `pg|${m[1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (first || items.some((it) => (it.title || '').includes(m[1]))) continue; // 手で書いた分と重ねない
    add.push({ date: ymd(r['日付']) || today(now), title: `PLAY GAMEで「${m[1]}」を開催します`, body: `${m[2] ? m[2] + '。' : ''}詳しくはPLAY GAMEのページから。`, link: '#pg', auto: key });
  }

  // 登録者・フォロワーの節目
  const counts = { youtube: [status?.youtube?.subscribers, 'YouTubeのチャンネル登録者'], tiktok: [status?.tiktok?.followers, 'TikTokのフォロワー'] };
  for (const [k, [n, label]] of Object.entries(counts)) {
    if (typeof n !== 'number') continue;
    const m = reached(n), before = auto.milestones[k] ?? 0;
    if (m > before) {
      if (!first) add.push({ date: today(now), title: `${label}が${m.toLocaleString('en-US')}人になりました`, body: 'いつも見てくれてありがとう！これからもよろしくね。', auto: `${k}|${m}` });
      auto.milestones[k] = m;
    }
  }

  auto.seen = [...seen];
  const next = { ...news, items: [...add, ...items], _auto: auto };
  return JSON.stringify(next) === JSON.stringify(news) ? null : { next, added: add };
}

async function main() {
  const news = JSON.parse(await readFile(FILE, 'utf8'));
  let status = {};
  try { status = JSON.parse(await readFile(STATUS, 'utf8')); } catch { /* なくてもOK */ }
  let pgNews = [];
  try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${PG_SHEET}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent('お知らせ')}`, { signal: AbortSignal.timeout(20000) });
    if (r.ok) pgNews = parseCSV(await r.text()); else console.warn('PGシート:', r.status);
  } catch (e) { console.warn('PGシート:', e.message); }
  const res = nextNews(news, status, pgNews);
  if (!res) { console.log('news: no change'); return; }
  for (const a of res.added) console.log('news: 追加', a.title);
  if (DRY) return;
  await writeFile(FILE, JSON.stringify(res.next, null, 2) + '\n');
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
