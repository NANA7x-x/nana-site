// data/status.json を最新にする（GitHub Actions から10分ごとに実行）
// YouTube：キーなしで公開ページを読む（配信中か・登録者数・最新動画）
// Twitch：リポジトリの Secrets に TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET があれば公式APIで読む
// 取れなかった項目は前回の値をそのまま残す（サイトが「…」にならないように）
import { readFile, writeFile } from 'node:fs/promises';

const YT_HANDLE = '7x_x7x_x7';
const TWITCH_LOGIN = 'nana_7x_x_';
const FILE = new URL('../data/status.json', import.meta.url);

const prev = JSON.parse(await readFile(FILE, 'utf8'));
const next = structuredClone(prev);
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; nana-site-status/1.0)', 'accept-language': 'en-US,en;q=0.9', cookie: 'CONSENT=YES+1' };

const get = async (url, headers = UA) => {
  let r;
  for (let i = 0; i < 3; i++) {
    try { r = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(20000) }); break; }
    catch (e) { if (i === 2) throw e; await new Promise((ok) => setTimeout(ok, 2000)); }
  }
  if (!r.ok) throw new Error(`${url} -> ${r.status}`);
  return r.text();
};
const num = (s) => {
  if (!s) return null;
  const m = String(s).replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return null;
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] || '').toUpperCase()] || 1;
  return Math.round(parseFloat(m[1]) * mult);
};
const unesc = (s) => s?.replace(/\\u0026/g, '&').replace(/\\"/g, '"').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

// ---------- YouTube ----------
try {
  const page = await get(`https://www.youtube.com/@${YT_HANDLE}?hl=en&gl=US`);
  const channelId = page.match(/"externalId":"(UC[\w-]{20,})"/)?.[1] || page.match(/"channelId":"(UC[\w-]{20,})"/)?.[1];
  const subs = page.match(/"([\d.,]+[KMB]?) subscribers?"/i)?.[1];
  const n = num(subs); if (n != null) next.youtube.subscribers = n;

  // 配信中か：/live が配信中の動画ページを返すかで判定
  const live = await get(`https://www.youtube.com/@${YT_HANDLE}/live?hl=en&gl=US`);
  const isLive = /"isLiveNow":true/.test(live) || /"isLive":true/.test(live) && /"liveBroadcastDetails"/.test(live) && !/"endTimestamp"/.test(live);
  const vid = live.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1];
  next.youtube.live = Boolean(isLive && vid);
  if (next.youtube.live) {
    next.youtube.liveVideoId = vid;
    next.youtube.liveUrl = `https://www.youtube.com/watch?v=${vid}`;
    next.youtube.liveTitle = unesc(live.match(/<meta name="title" content="([^"]*)"/)?.[1]) || null;
    next.youtube.viewers = num(live.match(/"originalViewCount":"(\d+)"/)?.[1] || live.match(/"([\d,]+) watching now"/)?.[1]);
  } else {
    Object.assign(next.youtube, { liveVideoId: null, liveUrl: null, liveTitle: null, viewers: null });
  }

  // 最新動画：公式のRSS
  if (channelId) {
    const rss = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
    const entry = rss.split('<entry>')[1];
    if (entry) next.youtube.latestVideo = { id: entry.match(/<yt:videoId>([\w-]{11})</)?.[1] || null, title: unesc(entry.match(/<title>([^<]*)<\/title>/)?.[1]) || null, published: entry.match(/<published>([^<]+)</)?.[1] || null };
  }
} catch (e) { console.warn('YouTube:', e.message, e.cause?.code || '', e.cause?.message || ''); }

// ---------- Twitch（キーがある時だけ） ----------
const { TWITCH_CLIENT_ID: cid, TWITCH_CLIENT_SECRET: secret } = process.env;
if (cid && secret) {
  try {
    const tok = await (await fetch('https://id.twitch.tv/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: cid, client_secret: secret, grant_type: 'client_credentials' }) })).json();
    const h = { 'Client-Id': cid, Authorization: `Bearer ${tok.access_token}` };
    const tw = async (p) => (await fetch(`https://api.twitch.tv/helix/${p}`, { headers: h })).json();
    const user = (await tw(`users?login=${TWITCH_LOGIN}`)).data?.[0];
    const stream = (await tw(`streams?user_login=${TWITCH_LOGIN}`)).data?.[0];
    next.twitch.live = Boolean(stream);
    next.twitch.liveTitle = stream?.title || null;
    next.twitch.viewers = stream?.viewer_count ?? null;
    if (user) { const f = await tw(`channels/followers?broadcaster_id=${user.id}`); if (typeof f.total === 'number') next.twitch.followers = f.total; }
    // 最新のアーカイブ（配信のあと残る動画）
    if (user) {
      const vod = (await tw(`videos?user_id=${user.id}&first=1&sort=time`)).data?.[0];
      next.twitch.latestVideo = vod ? { title: vod.title || null, url: vod.url, thumb: (vod.thumbnail_url || '').replace('%{width}', '1280').replace('%{height}', '720') || null, published: vod.created_at || null } : null;
    }
  } catch (e) { console.warn('Twitch:', e.message); }
} else {
  console.log('Twitch: TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET が未設定なのでスキップ');
}


// ---------- TikTok（公開プロフィールを読む。読めない時は前回の値のまま） ----------
try {
  const html = await get('https://www.tiktok.com/@7x_x7x_x7x_x7', { ...UA, 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });
  const f = html.match(/"followerCount":(\d+)/)?.[1];
  if (f) next.tiktok.followers = Number(f); else console.warn('TikTok: followerCount not found');
} catch (e) { console.warn('TikTok:', e.message); }


// ---------- PLAY GAME：公式HPと同じGoogleシートから「次のイベント」を読む ----------
const PG_SHEET = '1LB24cc6LTDr2vjWspo_GD8tI6QsYJ1Y7x2V4LCLdo_0';
const parseCSV = (t) => {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows; return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
};
const ymd = (v) => { const m = String(v || '').normalize('NFKC').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
const lastDay = (d, text) => { const y = (/(\d{4})\D\d{1,2}\D\d{1,2}/.exec(text || '') || [])[1]; let last = d; if (y && d) for (const m of String(text).matchAll(/(?:\d{4}\/)?(\d{1,2})\/(\d{1,2})/g)) { const s = `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; if (s > last) last = s; } return last; };
try {
  const csv = await get(`https://docs.google.com/spreadsheets/d/${PG_SHEET}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent('イベント')}`);
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const evs = parseCSV(csv).map((r) => {
    const d = ymd(r['日付']);
    return { start: d, end: lastDay(d, r['日時']), date: r['日時'] || (d ? d.replace(/-/g, '/') : ''), type: r['種類'] || 'メイン', game: r['ゲーム'] || '', name: r['イベント名'] || '', format: r['詳細'] || r['形式'] || '', status: r['募集状況'] || '', url: r['リンクURL'] || '' };
  }).filter((e) => e.start && e.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  // 名前が決まっている次のイベントを優先。なければ一番近いもの
  const pick = evs.find((e) => e.name && !/未定/.test(e.name)) || evs[0] || null;
  next.pg = pick;
  if (!pick) console.log('PG: 予定のイベントなし');
} catch (e) { console.warn('PG:', e.message); }

// ---------- 配信スケジュール：「Nana 配信スケジュール」シートから、今日以降の予定 ----------
const SCHEDULE_SHEET = '1JTn9-DPJzjKEv9YFX3XhQSh1VQ92q87O-6MtWO0ceyE';
try {
  const csv = await get(`https://docs.google.com/spreadsheets/d/${SCHEDULE_SHEET}/gviz/tq?tqx=out:csv&headers=1`);
  if (/<html/i.test(csv)) throw new Error('シートが「リンクを知っている全員が閲覧可」になっていない');
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  next.schedule = parseCSV(csv).map((r) => ({
    date: ymd(r['日付']), time: ((r['時間'] || '').normalize('NFKC').match(/\d{1,2}:\d{2}/) || [''])[0], platform: (r['媒体'] || '').trim(),
    title: (r['内容'] || '').trim(), url: (r['リンクURL'] || '').trim(),
  })).filter((e) => e.date && e.date >= today && e.title && !/^（例）/.test(e.title))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 8);
} catch (e) { console.warn('Schedule:', e.message); }

// いちばん新しい動画（YouTube と Twitch のうち新しい方）
{
  const yt = next.youtube?.latestVideo, tv = next.twitch?.latestVideo;
  const c = [
    yt?.id && { platform: 'YouTube', title: yt.title, url: `https://www.youtube.com/watch?v=${yt.id}`, thumb: `https://i.ytimg.com/vi/${yt.id}/maxresdefault.jpg`, published: yt.published },
    tv?.url && { platform: 'Twitch', ...tv },
  ].filter(Boolean).sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
  next.latest = c[0] || null;
}

// 新しい動画が出たら、お知らせに自動で1件足す（同じ動画は二度足さない）
if (next.latest?.url && next.latest.url !== prev.latest?.url && prev.latest !== undefined) {
  try {
    const NEWS = new URL('../data/news.json', import.meta.url);
    const news = JSON.parse(await readFile(NEWS, 'utf8'));
    if (!news.items.some((it) => it.link === next.latest.url)) {
      const d = new Date(new Date(next.latest.published || Date.now()).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
      news.items.unshift({ date: d, title: `${next.latest.platform}に新しい動画「${next.latest.title}」`, link: next.latest.url, auto: true });
      await writeFile(NEWS, JSON.stringify(news, null, 2) + '\n');
      console.log('news: added', next.latest.url);
    }
  } catch (e) { console.warn('News:', e.message); }
}

// 変わった時だけ書く（updatedAt だけの変化ではコミットしない）
const strip = (o) => JSON.stringify({ ...o, updatedAt: null });
if (strip(prev) !== strip(next)) {
  next.updatedAt = new Date().toISOString();
  await writeFile(FILE, JSON.stringify(next, null, 2) + '\n');
  console.log('status.json updated', JSON.stringify(next));
} else {
  console.log('no change');
}
