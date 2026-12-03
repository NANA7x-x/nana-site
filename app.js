(() => {
  const cfg = window.NANA_CONFIG || { links: {} };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- split headings into letters for their animation ---------- */
  $$('[data-split]').forEach((el) => {
    const text = el.textContent; el.setAttribute('aria-label', text);
    el.replaceChildren(...[...text].map((c, i) => { const s = document.createElement('span'); s.className = 'ch'; s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--i', i); s.textContent = c === ' ' ? '\u00a0' : c; return s; }));
  });

  // the script version of each title sits behind it as a faint shadow
  $$('.head__en, .kv__mark, .menu__en, .profile__name').forEach((el) => { el.dataset.ghost = el.getAttribute('aria-label') || el.textContent; });

  /* ---------- links from config ---------- */
  $$('[data-link]').forEach((a) => {
    const url = cfg.links?.[a.dataset.link];
    if (url) {
      a.href = url;
      if (/^https?:/.test(url)) { a.target = '_blank'; a.rel = 'noopener'; }
      a.removeAttribute('aria-disabled');
    } else {
      a.setAttribute('aria-disabled', 'true');
      a.removeAttribute('href');
      const id = a.querySelector('.link-list__id, .way__desc');
      if (id) id.textContent = '準備中';
      else if (a.classList.contains('btn')) a.textContent = a.textContent + '（準備中）';
    }
  });

  /* ---------- PG next event ---------- */
  if (cfg.pgNext) $$('[data-pg]').forEach((el) => { const v = cfg.pgNext[el.dataset.pg]; if (v) el.textContent = v; });

  /* ---------- live status & numbers ---------- */
  const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('ja-JP') : '…');
  const setChannel = (key, d) => {
    const box = $(`[data-channel="${key}"]`);
    if (!box || !d) return;
    const live = !!d.live;
    box.classList.toggle('is-live', live);
    $('[data-state]', box).textContent = live ? '配信中' : 'おやすみ中';
    $('[data-title]', box).textContent = live
      ? (d.liveTitle || '配信中です')
      : 'いまは配信していません。';
    // 数字は取れたものだけ出す。「いま見ている人」は配信中だけ
    $$('[data-stat]', box).forEach((el) => {
      const k = el.dataset.stat; const row = el.parentElement;
      const show = typeof d[k] === 'number' && (k !== 'viewers' || live);
      row.hidden = !show; if (show) el.textContent = fmt(d[k]);
    });
    const go = $('[data-go]', box);
    if (go && live && d.liveUrl) go.href = d.liveUrl;
    if (go) go.textContent = live ? '配信を見る' : 'チャンネルを開く';
  };

  const apply = (s) => {
    // 配信スケジュール（シートから自動）
    {
      const list = $('[data-schedule]'), empty = $('[data-schedule-empty]');
      const items = Array.isArray(s.schedule) ? s.schedule : [];
      if (list) list.replaceChildren(...items.map((e) => {
        const li = document.createElement('li'); li.className = 'sched__item';
        const d = new Date(`${e.date}T00:00:00+09:00`);
        const when = document.createElement('p'); when.className = 'sched__when';
        const t = document.createElement('time'); t.dateTime = e.date + (e.time ? `T${e.time}` : '');
        t.textContent = d.toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', weekday: 'short' }) + (e.time ? `　${e.time}〜` : '');
        when.append(t);
        if (e.platform) { const p = document.createElement('span'); p.className = 'sched__where'; p.textContent = e.platform; when.append(p); }
        const ttl = document.createElement('p'); ttl.className = 'sched__title';
        const href = e.url || cfg.links?.[(e.platform || '').toLowerCase()];
        if (href) { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = e.title; ttl.append(a); } else ttl.textContent = e.title;
        li.append(when, ttl); return li;
      }));
      if (empty) empty.hidden = items.length > 0;
    }
    setChannel('youtube', s.youtube);
    setChannel('twitch', s.twitch);
    const liveOn = [s.youtube?.live && 'YouTube', s.twitch?.live && 'Twitch'].filter(Boolean);
    window.__nanaLive = liveOn.length ? (s.youtube?.live ? (s.youtube.liveUrl || cfg.links.youtube) : (cfg.links.twitch)) : null;
    // 「いま」：配信中 > PGイベント中（status.json の event:true か、config の開催期間）> 配信おやすみ中
    const jst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    // PLAY GAME：シートから読んだ次のイベント（status.json の pg）があればそれを出す。なければ config.js の pgNext
    const pg = s.pg && s.pg.name ? s.pg : null;
    if (pg) {
      const fmt = String(pg.game || '').split(/\s*[／/]\s*/).filter(Boolean).join('、');
      $$('[data-pg]').forEach((el) => { const v = { name: pg.name, date: pg.date, format: fmt || '詳しくはサーバーで' }[el.dataset.pg]; if (v) el.textContent = v; });
    }
    const span = pg ? { start: pg.start, end: pg.end } : cfg.pgNext;
    const ev = s.event === true || (s.event !== false && span?.start && jst >= span.start && jst <= (span.end || span.start));
    const nowText = liveOn.length ? `${liveOn.join('、')}で配信中` : ev ? 'PGでイベント中' : (s.now || '配信おやすみ中');
    const mini = $('[data-live-mini]'); if (mini) mini.textContent = liveOn.length && ev ? `${liveOn.join('、')}で配信中、イベント中` : nowText;
    const sl = $('[data-status-line]'); if (sl) { sl.textContent = liveOn.length || ev ? (liveOn.length && ev ? `${liveOn.join('、')}で配信中、イベント中` : nowText) : ''; sl.parentElement.style.visibility = liveOn.length || ev ? "" : "hidden"; } document.documentElement.classList.toggle('is-live', !!liveOn.length);
    const mLive = $('[data-menu-now="live"]'); if (mLive) mLive.hidden = !liveOn.length;
    const mEv = $('[data-menu-now="event"]'); if (mEv) mEv.hidden = !ev;
    const bd = $('[data-burger-dot]'); if (bd) bd.hidden = !(liveOn.length || ev);
    const pill = $('[data-live-pill]');
    if (pill) { pill.hidden = !liveOn.length; $('[data-live-pill-text]').textContent = liveOn.length ? `${liveOn.join('と')}で配信中` : ''; }

    // ホームのボタン：登録者数・フォロワー数（取れた時だけ）。メンバー／サブスクの人数も入れば並べる
    const counts = { youtube: [['登録者', s.youtube?.subscribers], ['メンバー', s.youtube?.members]], twitch: [['フォロワー', s.twitch?.followers], ['サブスク', s.twitch?.subs]], tiktok: [['フォロワー', s.tiktok?.followers]], x: [['フォロワー', s.x?.followers]] };
    Object.entries(counts).forEach(([k, rows]) => {
      const b = $(`.kv__actions [data-link="${k}"]`); if (!b) return;
      let box = $('.btn__count', b); const have = rows.filter(([, n]) => typeof n === 'number');
      if (!have.length) { if (box) box.remove(); return; }
      if (!box) { box = document.createElement('span'); box.className = 'btn__count'; b.append(box); }
      box.replaceChildren(...have.map(([l, n]) => { const r = document.createElement('span'); r.textContent = `${l} ${n.toLocaleString('ja-JP')}`; return r; }));
    });
    // ホームのボタン：ピンク（差し色）は「いまNANAがいる場所」。配信中はそのサービス、配信していない時は動画が見られるYouTube
    const here = ['youtube', 'twitch', 'tiktok'].filter((k) => s[k]?.live);
    $$('.kv__actions .btn').forEach((b) => {
      const k = b.dataset.link; const on = here.length ? here.includes(k) : k === 'youtube';
      b.classList.toggle('btn--glass', !on); b.classList.toggle('is-here', on);
      let tag = b.querySelector('.btn__now'); if (here.includes(k)) { if (!tag) { tag = document.createElement('span'); tag.className = 'btn__now'; b.append(tag); } tag.textContent = 'Live now'; } else if (tag) tag.remove();
    });
    const onair = $('.onair'); const live = s.youtube?.live ? s.youtube : (s.twitch?.live ? s.twitch : null);
    if (onair) onair.classList.toggle('is-live', !!live);
    const badge = $('[data-onair-badge]'); if (badge) badge.textContent = live ? '配信中' : '最新の動画';
    if (live && live.liveTitle) { $('[data-latest-title]').textContent = live.liveTitle; if (live.liveUrl) { const l = $('[data-latest-link]'); l.href = live.liveUrl; } }
    const lv = s.latest || (s.youtube?.latestVideo?.id ? { platform: 'YouTube', title: s.youtube.latestVideo.title, url: `https://www.youtube.com/watch?v=${s.youtube.latestVideo.id}`, thumb: `https://i.ytimg.com/vi/${s.youtube.latestVideo.id}/maxresdefault.jpg`, published: s.youtube.latestVideo.published } : null);
    const v = s.youtube?.live && s.youtube.liveVideoId
      ? { platform: 'YouTube', title: s.youtube.liveTitle, url: s.youtube.liveUrl, thumb: `https://i.ytimg.com/vi/${s.youtube.liveVideoId}/maxresdefault.jpg` }
      : s.twitch?.live ? { platform: 'Twitch', title: s.twitch.liveTitle, url: cfg.links?.twitch, thumb: lv?.thumb } : lv;
    if (v) {
      if (v.thumb && window.hallmarkSlots) window.hallmarkSlots({ latest: { src: v.thumb, alt: v.title || '最新の動画' } });
      const link = $('[data-latest-link]'); if (v.url) link.href = v.url; link.target = '_blank'; link.rel = 'noopener'; link.dataset.link = v.platform.toLowerCase();
      $('[data-latest-title]').textContent = v.title || '最新の動画';
      const meta = $('[data-latest-meta]');
      if (meta) {
        if (live) meta.textContent = `${v.platform}で配信中`;
        else if (v.published) { const d = new Date(v.published); meta.textContent = `${v.platform}　${d.toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })} 投稿`; }
        else meta.textContent = v.platform;
      }
    }
    const up = $('[data-updated]');
    if (up) up.textContent = s.updatedAt
      ? `${new Date(s.updatedAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} 時点`
      : '数字は自動更新の準備中です';
  };

  const load = async () => {
    try {
      const r = await fetch(`${cfg.statusUrl || './data/status.json'}?t=${Date.now()}`, { cache: 'no-store' });
      if (r.ok) apply(await r.json());
    } catch { const up = $('[data-updated]'); if (up) up.textContent = '配信状況を読み込めませんでした'; }
  };
  load();
  setInterval(load, (cfg.pollSeconds || 60) * 1000);

  /* ---------- the crosswalk keyboard ---------- */
  let ctx;
  const play = (freq) => {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.32, t + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    out.connect(ctx.destination);
    [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12]].forEach(([h, type, g]) => {
      const o = ctx.createOscillator(); const og = ctx.createGain();
      o.type = type; o.frequency.value = freq * h; og.gain.value = g;
      o.connect(og).connect(out); o.start(t); o.stop(t + 1.7);
    });
  };
  const street = $('.mini');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const press = (key, ev) => {
    play(+key.dataset.freq);
    key.classList.add('is-down');
    setTimeout(() => key.classList.remove('is-down'), 140);
    if (reduce.matches || !street) return;
    const sr = street.getBoundingClientRect(); const kr = key.getBoundingClientRect();
    const x = ev && ev.clientX ? ev.clientX - sr.left : kr.left - sr.left + kr.width / 2;
    const y = ev && ev.clientY ? ev.clientY - sr.top : kr.top - sr.top + kr.height * 0.7;
    const s = document.createElement('span'); s.className = 'splat'; s.style.left = `${x}px`; s.style.top = `${y}px`;
    street.appendChild(s); s.addEventListener('animationend', () => s.remove(), { once: true });
  };
  $$('.key').forEach((k) => k.addEventListener('pointerdown', (e) => { e.preventDefault(); press(k, e); }));
  $$('.key').forEach((k) => k.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(k); } }));
  const map = Object.fromEntries($$('.key').filter((k) => k.dataset.pc).map((k) => [k.dataset.pc, k]));
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    const k = map[e.key.toLowerCase()]; if (k) press(k);
  });


  /* ---------- outfits ---------- */
  const track = $('[data-outfits]');
  if (track) {
    const items = $$('.outfits__item', track);
    const prev = $('[data-outfit-prev]'), next = $('[data-outfit-next]'), count = $('[data-outfit-count]');
    let idx = 0;
    const sync = () => { count.textContent = `${idx + 1} / ${items.length}`; prev.disabled = idx === 0; next.disabled = idx === items.length - 1; };
    const go = (i) => { idx = Math.max(0, Math.min(items.length - 1, i)); track.scrollTo({ left: items[idx].offsetLeft - track.offsetLeft, behavior: reduce.matches ? 'auto' : 'smooth' }); sync(); };
    prev.addEventListener('click', () => go(idx - 1));
    next.addEventListener('click', () => go(idx + 1));
    track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / track.clientWidth); if (i !== idx) { idx = i; sync(); } }, { passive: true });
    track.tabIndex = 0;
    track.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); } });
    sync();
  }

  /* ---------- Q&A: よくある質問（data/faq.json）を上から順に ---------- */
  (async () => {
    const sec = $('[data-qa]'); if (!sec) return;
    try {
      const r = await fetch(`./data/faq.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) return;
      const items = ((await r.json()).items || []).filter((x) => x.q && x.a);
      const list = $('[data-qa-list]');
      list.replaceChildren(...items.map((x, i) => {
        const d = document.createElement('details'); d.className = 'qa__item'; if (i === 0) d.open = true;
        const s = document.createElement('summary'); s.textContent = x.q;
        const a = document.createElement('p'); a.className = 'qa__a'; a.textContent = x.a;
        d.append(s, a);
        if (x.template) {
          const box = document.createElement('div'); box.className = 'qa__tpl';
          const pre = document.createElement('pre'); pre.textContent = x.template;
          const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'btn btn--glass qa__copy'; cp.textContent = 'テンプレートをコピー';
          cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(x.template); cp.textContent = 'コピーしたよ'; } catch { cp.textContent = '長押しでコピーしてね'; } setTimeout(() => { cp.textContent = 'テンプレートをコピー'; }, 2000); });
          box.append(pre, cp); d.append(box);
        }
        if (x.links?.length) {
          const row = document.createElement('p'); row.className = 'qa__links';
          x.links.forEach((l) => { const b = document.createElement('a'); b.className = 'btn btn--glass'; b.textContent = l.label; b.href = l.url; if (/^https?:/.test(l.url)) { b.target = '_blank'; b.rel = 'noopener'; } row.append(b); });
          d.append(row);
        }
        return d;
      }));
      sec.hidden = false;
    } catch {}
  })();

  /* ---------- sparkles: twinkling stars in the hero, a faint dust over the page, a trail behind the pointer ---------- */
  if (!reduce.matches) {
    const css = getComputedStyle(document.documentElement);
    const tones = ['--color-accent', '--color-violet', '--color-glow'].map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
    const star = (g, x, y, r, a, rot, col) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a; g.fillStyle = col; g.beginPath();
      for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.quadraticCurveTo(0, 0, 0, -r); g.quadraticCurveTo(0, 0, r * 0.18, -r * 0.18); }
      g.fill(); g.restore();
    };
    const rim = css.getPropertyValue('--color-ice').trim(), rim2 = css.getPropertyValue('--color-lilac').trim(), shine = css.getPropertyValue('--color-shine').trim(), pinkC = css.getPropertyValue('--color-accent').trim();
    // a soap-like bubble: clear middle, tinted rim, a bright window highlight and a small glint
    const drawBubble = (g, x, y, r, pop) => {
      g.save();
      if (pop) { g.globalAlpha = Math.max(0, 1 - pop); g.strokeStyle = shine; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * (1 + pop * 0.8), 0, 6.283); g.stroke(); g.restore(); return; }
      const body = g.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.1, x, y, r);
      body.addColorStop(0, 'transparent'); body.addColorStop(0.72, 'transparent');
      body.addColorStop(0.9, rim); body.addColorStop(0.97, rim2); body.addColorStop(1, 'transparent');
      g.globalAlpha = 0.6; g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.globalAlpha = 0.35; g.strokeStyle = pinkC; g.lineWidth = Math.max(0.6, r * 0.03); g.beginPath(); g.arc(x, y, r * 0.96, 0.4, 1.6); g.stroke();
      g.globalAlpha = 0.9; g.fillStyle = shine; g.beginPath(); g.ellipse(x - r * 0.38, y - r * 0.42, r * 0.28, r * 0.13, -0.7, 0, 6.283); g.fill();
      g.globalAlpha = 0.8; g.beginPath(); g.arc(x + r * 0.4, y + r * 0.45, Math.max(0.8, r * 0.07), 0, 6.283); g.fill();
      g.restore();
    };
    const layers = $$('[data-sparkle]').map((cv) => {
      const g = cv.getContext('2d'); const hero = cv.dataset.sparkle === 'hero';
      const L = { cv, g, hero, stars: [], trail: [], w: 0, h: 0 };
      const size = () => {
        const dpr = Math.min(devicePixelRatio || 1, 2); const box = hero ? cv.parentElement.getBoundingClientRect() : { width: innerWidth, height: innerHeight };
        L.w = box.width; L.h = box.height; cv.width = L.w * dpr; cv.height = L.h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const n = hero ? Math.round(L.w * L.h / 3500) : Math.round(L.w * L.h / 3800);
        L.stars = Array.from({ length: n }, () => ({ x: Math.random() * L.w, y: Math.random() * L.h, r: (hero ? 5 : 3) + Math.random() ** 2.4 * (hero ? 18 : 16), p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.6, vy: -(0.05 + Math.random() * 0.25), rot: Math.random() * 6.28, col: tones[(Math.random() * tones.length) | 0] }));
      };
      // her marks drift among the stars: the x of her eyes and the 7 of her name
      size(); addEventListener('resize', size);
      L.bubbles = []; L.marks = Array.from({ length: hero ? 4 : 6 }, () => ({ x: Math.random() * L.w, y: Math.random() * L.h, s: 8 + Math.random() * 14, kind: Math.random() < 0.55 ? 'x' : '7', rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.004, vx: (Math.random() - 0.5) * 0.12, vy: -0.05 - Math.random() * 0.12, p: Math.random() * 6.28, col: Math.random() < 0.5 ? tones[0] : tones[2] || tones[0] }));
      return L;
    });
    const page = layers.find((l) => !l.hero);
    if (page && matchMedia('(pointer: fine)').matches) {
      let last = 0;
      addEventListener('pointermove', (e) => {
        const now = performance.now(); const over = e.target.closest?.('a, button, .glass, .ticket'); if (now - last < (over ? 12 : 22)) return; last = now;
        page.trail.push({ x: e.clientX + (Math.random() - 0.5) * 16, y: e.clientY + (Math.random() - 0.5) * 16, r: 4 + Math.random() * (over ? 10 : 6), life: 1, vx: (Math.random() - 0.5) * 0.8, vy: 0.4 + Math.random() * 0.8, rot: Math.random() * 6.28, col: tones[(Math.random() * tones.length) | 0] });
      }, { passive: true });
      addEventListener('click', (e) => {
        (page.hits ||= []).push({ x: e.clientX, y: e.clientY, life: 1, col: tones[0] });
        for (let k = 0; k < 22; k++) { const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 4.5; page.trail.push({ x: e.clientX, y: e.clientY, r: 4 + Math.random() * 8, life: 1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: a, col: tones[(Math.random() * tones.length) | 0] }); }
      });
    }
    window.__nanaBurst = (x, y, n) => { if (!page) return; for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, sp = 2 + Math.random() * 6; page.trail.push({ x, y, r: 4 + Math.random() * 10, life: 1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: a, col: tones[(Math.random() * tones.length) | 0] }); } };
    let run = true; document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run) requestAnimationFrame(tick); });
    const heroLayer = layers.find((l) => l.hero); let heroOn = true;
    if (heroLayer && 'IntersectionObserver' in window) new IntersectionObserver(([en]) => { heroOn = en.isIntersecting; }).observe(heroLayer.cv);
    function tick(t) {
      if (!run) return;
      if (document.documentElement.classList.contains('still')) { requestAnimationFrame(tick); return; }
      for (const L of layers) {
        if (L.hero && !heroOn) continue;
        L.g.clearRect(0, 0, L.w, L.h);
        for (const s of L.stars) {
          s.y += s.vy; if (s.y < -10) { s.y = L.h + 10; s.x = Math.random() * L.w; }
          const tw = (Math.sin(t / 1000 * s.s + s.p) + 1) / 2;
          star(L.g, s.x, s.y, s.r * (0.25 + tw ** 2 * 0.95), (L.hero ? 0.1 : 0.08) + tw ** 3 * (L.hero ? 0.9 : 0.85), s.rot + t / 4000, s.col);
        }
        for (const m of L.marks) {
          m.x += m.vx; m.y += m.vy; m.rot += m.vr; if (m.y < -30) { m.y = L.h + 30; m.x = Math.random() * L.w; } if (m.x < -30) m.x = L.w + 30; if (m.x > L.w + 30) m.x = -30;
          const tw = (Math.sin(t / 1400 + m.p) + 1) / 2; const g = L.g; g.save(); g.translate(m.x, m.y); g.rotate(m.rot); g.globalAlpha = (L.hero ? 0.25 : 0.12) + tw * (L.hero ? 0.45 : 0.25);
          g.strokeStyle = m.col; g.fillStyle = m.col; g.lineCap = 'round'; g.lineWidth = Math.max(2, m.s * 0.16);
          if (m.kind === 'x') { g.beginPath(); g.moveTo(-m.s / 2, -m.s / 2); g.lineTo(m.s / 2, m.s / 2); g.moveTo(m.s / 2, -m.s / 2); g.lineTo(-m.s / 2, m.s / 2); g.stroke(); }
          else { g.font = `900 ${m.s * 1.6}px "M PLUS Rounded 1c", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = Math.max(1.5, m.s * 0.1); g.strokeText('7', 0, 0); }
          g.restore();
        }
        for (const h of L.hits || []) {
          h.life -= 0.045; const k = 1 - h.life, g = L.g; g.save(); g.translate(h.x, h.y); g.globalAlpha = Math.max(0, h.life); g.strokeStyle = h.col; g.lineCap = 'round'; g.lineWidth = 3;
          const a1 = 7 + k * 8, a2 = 15 + k * 10; g.beginPath(); [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => { g.moveTo(sx * a1, sy * a1); g.lineTo(sx * a2, sy * a2); }); g.stroke(); g.restore();
        }
        L.hits = (L.hits || []).filter((h) => h.life > 0);
        L.trail = L.trail.filter((p) => p.life > 0);
        for (const p of L.trail) { p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy = p.vy * 0.96 + 0.04; p.life -= 0.022; p.rot += 0.08; star(L.g, p.x, p.y, p.r * p.life, p.life, p.rot, p.col); }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- the art leans toward the pointer ---------- */
  if (!reduce.matches) {
    const root = document.documentElement; let tx = 0, ty = 0, cx = 0, cy = 0;
    addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
    const lean = () => { cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06; root.style.setProperty('--mx', cx.toFixed(3)); root.style.setProperty('--my', cy.toFixed(3)); requestAnimationFrame(lean); };
    requestAnimationFrame(lean);
  }

  /* ---------- Nanaに聞く：「どうしたの？」の吹き出し。立ち絵を押すと立ち絵がしゃべり、右下の小窓だと右下からのぞき込む ---------- */
  const bub = $('[data-nbub]'), peek = $('[data-peek]');
  if (bub && peek) {
    const sayEl = $('[data-nbub-say]', bub), youEl = $('[data-nbub-you]', bub), form = $('[data-nbub-form]', bub), inp = $('input', form);
    const chara = $('.home__chara'), call = $('[data-peek-call]'), home = $('#home');
    let mode = null, typing = 0, leaving = 0;
    let qaPool = [], df = null, nomatch = 'それはまたこんどね。どうしても気になったら、XのDMで聞いてみて', greet = 'やほー！どうしたの？';
    fetch('./data/talk.json', { cache: 'no-store' }).then((r) => r.ok ? r.json() : {}).then((t) => { if (t.nomatch) nomatch = t.nomatch; if (t.greet) greet = t.greet; }).catch(() => {});
    Promise.all([
      fetch('./data/faq.json', { cache: 'no-store' }).then((r) => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] })),
      fetch('./data/qa.json', { cache: 'no-store' }).then((r) => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] })),
    ]).then(([f, d]) => { qaPool = [...(f.items || []).map((x) => ({ q: x.q, answer: x.a, keys: x.keys || [], faq: true })), ...(d.items || []).filter((x) => x.answer)]; df = null; });
    // いちばん近い質問を探す：キーワードが当たれば強く、よく出る2文字は弱く数える
    const pieces = (s) => { const t = s.replace(/[\s？?！!。、,.・「」『』（）()]/g, '').toLowerCase(); const out = new Set(); for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2)); return out; };
    const findAnswer = (text) => {
      if (!qaPool.length) return null;
      if (!df) { df = new Map(); qaPool.forEach((it) => { it._p = pieces(it.q); it._p.forEach((b) => df.set(b, (df.get(b) || 0) + 1)); }); }
      const q = text.toLowerCase(); const qp = pieces(text); const N = qaPool.length;
      let best = null, score = 0;
      qaPool.forEach((it) => {
        let s = 0;
        let keyHit = false;
        (it.keys || []).forEach((k) => { const kk = String(k).toLowerCase(); if (kk && q.includes(kk)) { s += 4 + kk.length * 0.5; keyHit = true; } });
        if (it.faq && keyHit) s += 10; // よくある質問のキーワードに当たったら優先
        qp.forEach((b) => { if (it._p.has(b)) s += Math.log(N / (df.get(b) || 1)); });
        s += [...it._p].filter((b) => qp.has(b)).length / Math.max(1, it._p.size) * 4;
        if (s > score) { score = s; best = it; }
      });
      return score >= 7 ? best : null;
    };
    const reply = (text) => /^(こんにち|こんばん|おはよ|やほ|はじめまして|hello|hi\b|hey)/i.test(text.trim()) ? greet : (findAnswer(text)?.answer || nomatch);
    // Q&Aページの「NANAに聞く」欄も同じ答えを使う
    const askForm = $('[data-ask]');
    if (askForm) {
      const out = $('[data-ask-answer]', askForm), ai = $('input', askForm);
      askForm.addEventListener('submit', (e) => {
        e.preventDefault(); const v = ai.value.trim(); if (!v) return;
        const you = document.createElement('span'); you.className = 'peek__you'; you.textContent = v;
        const a = document.createElement('span'); a.style.display = 'block'; a.textContent = reply(v);
        out.replaceChildren(you, a); ai.select();
      });
    }
    const type = (text) => {
      clearInterval(typing); if (reduce.matches) { sayEl.textContent = text; return; }
      sayEl.textContent = ''; const chars = [...text]; let i = 0;
      typing = setInterval(() => { sayEl.textContent += chars[i++] || ''; if (i >= chars.length) clearInterval(typing); }, 45);
    };
    // 右下の小窓モードで、ホームの立ち絵が見えている時は右下の立ち絵を出さない
    let heroSeen = false;
    const syncArt = () => peek.classList.toggle('is-on', mode === 'corner' && !(heroSeen && home?.classList.contains('is-active')));
    if (chara && 'IntersectionObserver' in window) new IntersectionObserver((es) => { heroSeen = es.some((x) => x.isIntersecting); syncArt(); }, { threshold: 0.25 }).observe(chara);
    addEventListener('hashchange', () => setTimeout(syncArt, 350));

    let thanksT = 0;
    const open = (where, first, opts = {}) => {
      clearTimeout(leaving); bub.classList.remove('is-leaving'); peek.classList.remove('is-leaving');
      mode = where;
      if (where === 'hero' && chara) { chara.append(bub); chara.classList.add('is-talking'); } else { document.body.append(bub); chara?.classList.remove('is-talking'); }
      clearTimeout(thanksT); bub.classList.toggle('is-thanks', !!opts.thanks);
      bub.dataset.mode = where; bub.hidden = false; youEl.hidden = true; inp.value = '';
      syncArt(); call?.classList.toggle('is-hidden', where === 'corner');
      type(first || (window.__nanaLive ? 'いま配信してるよ！どうしたの？' : 'どうしたの？'));
      if (opts.thanks) thanksT = setTimeout(close, 5000); else setTimeout(() => inp.focus({ preventScroll: true }), 250);
    };
    const close = () => {
      if (!mode) return; const was = mode; mode = null; clearInterval(typing);
      const done = () => { bub.hidden = true; bub.classList.remove('is-leaving'); peek.classList.remove('is-leaving', 'is-on'); chara?.classList.remove('is-talking'); call?.classList.remove('is-hidden'); };
      if (reduce.matches) return done();
      bub.classList.add('is-leaving'); if (was === 'corner') peek.classList.add('is-leaving');
      leaving = setTimeout(done, 560);
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault(); const v = inp.value.trim(); if (!v) return;
      youEl.textContent = v; youEl.hidden = false; inp.value = '';
      setTimeout(() => type(reply(v)), 250);
    });
    $('[data-nbub-close]', bub).addEventListener('click', (e) => { e.stopPropagation(); close(); });
    bub.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode) close(); });

    if (chara) {
      chara.setAttribute('role', 'button'); chara.tabIndex = 0; chara.setAttribute('aria-label', 'Nanaと話す');
      chara.addEventListener('click', (e) => { if (e.target.closest('[data-nbub], a, button')) return; if (mode !== 'hero') open('hero', 'わっ、呼んだ？どうしたの？'); });
      chara.addEventListener('keydown', (e) => { if (e.target !== chara) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open('hero', 'わっ、呼んだ？どうしたの？'); } });
    }
    call?.addEventListener('click', () => (mode === 'corner' ? close() : open('corner')));
  }

  /* ---------- light and dark ---------- */
  const tt = $('[data-theme-toggle]');
  if (tt) {
    const label = () => { const dark = document.documentElement.dataset.theme === 'dark'; tt.setAttribute('aria-label', dark ? 'ライトモードに切り替え' : 'ダークモードに切り替え'); tt.setAttribute('aria-pressed', String(dark)); };
    label();
    tt.addEventListener('click', () => { const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = next; try { localStorage.setItem('nana-theme', next); } catch {} label(); });
  }

  /* ---------- the stop-all-motion switch ---------- */
  const mt = $('[data-motion]');
  if (mt) {
    const setStill = (v) => { document.documentElement.classList.toggle('still', v); mt.setAttribute('aria-pressed', String(v)); mt.textContent = v ? '動きを戻す' : '動きを止める'; try { localStorage.setItem('nana-still', v ? '1' : ''); } catch {} };
    let saved = false; try { saved = localStorage.getItem('nana-still') === '1'; } catch {}
    setStill(saved);
    mt.addEventListener('click', () => setStill(!document.documentElement.classList.contains('still')));
  }

  /* ---------- jelly: pressables lean toward the pointer and wobble when touched ---------- */
  if (!reduce.matches) {
    const jelly = '.btn, .round, .sns a, .to-top, .nav__list a, .key';
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest?.('.btn, .round, .sns a, .to-top, .nav__list a'); if (!el) return;
      const r = el.getBoundingClientRect(); const dx = (e.clientX - r.left) / r.width - 0.5; const dy = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--jx', `${(dx * 10).toFixed(1)}px`); el.style.setProperty('--jy', `${(dy * 8).toFixed(1)}px`);
    }, { passive: true });
    document.addEventListener('pointerout', (e) => { const el = e.target.closest?.('.btn, .round, .sns a, .to-top, .nav__list a'); if (el && !el.contains(e.relatedTarget)) { el.style.removeProperty('--jx'); el.style.removeProperty('--jy'); } });
    document.addEventListener('pointerover', (e) => { const el = e.target.closest?.(jelly); if (!el || el.contains(e.relatedTarget)) return; el.classList.remove('is-poke'); void el.offsetWidth; el.classList.add('is-poke'); el.addEventListener('animationend', () => el.classList.remove('is-poke'), { once: true }); });
    document.addEventListener('pointerdown', (e) => { const el = e.target.closest?.(jelly); if (!el) return; el.classList.remove('is-wobble'); void el.offsetWidth; el.classList.add('is-wobble'); el.addEventListener('animationend', () => el.classList.remove('is-wobble'), { once: true }); });
  }

  /* ---------- frames on springs: they lean toward the pointer, stretch with its speed and settle ---------- */
  if (!reduce.matches) {
    const frames = $$('.glass:not(.peek__bubble), .ticket, .onair__frame, .outfits__art').filter((el) => !el.closest('.peek'));
    const st = new Map(frames.map((el) => [el, { rx: 0, ry: 0, trx: 0, try: 0, sk: 0, vsk: 0, sq: 0, vsq: 0, on: false }]));
    let px = 0, py = 0, pvx = 0, running = false;
    const kick = () => { if (!running) { running = true; requestAnimationFrame(step); } };
    addEventListener('pointermove', (e) => {
      pvx = e.clientX - px; const pvy = e.clientY - py; px = e.clientX; py = e.clientY;
      const el = e.target.closest?.('.glass:not(.peek__bubble), .ticket, .onair__frame, .outfits__art'); const s = el && st.get(el);
      st.forEach((v, k) => { if (k !== el && v.on) { v.on = false; v.trx = 0; v.try = 0; } });
      if (s) {
        const r = el.getBoundingClientRect(); const lx = (px - r.left) / r.width * 2 - 1, ly = (py - r.top) / r.height * 2 - 1;
        s.on = true; s.trx = -ly * 3; s.try = lx * 4;
        s.vsk += Math.max(-0.5, Math.min(0.5, pvx * 0.012)); s.vsq += Math.min(0.004, Math.hypot(pvx, pvy) * 0.00006);
      }
      kick();
    }, { passive: true });
    addEventListener('pointerdown', (e) => { const el = e.target.closest?.('.glass:not(.peek__bubble), .ticket, .onair__frame, .outfits__art'); const s = el && st.get(el); if (s) { s.vsq += 0.035; s.vsk += (Math.random() - 0.5) * 2; kick(); } });
    function step() {
      let busy = false;
      st.forEach((s, el) => {
        s.rx += (s.trx - s.rx) * 0.12; s.ry += (s.try - s.ry) * 0.12;
        s.vsk += -s.sk * 0.09; s.vsk *= 0.86; s.sk = Math.max(-2.5, Math.min(2.5, s.sk + s.vsk));
        s.vsq += -s.sq * 0.12; s.vsq *= 0.84; s.sq = Math.max(-0.04, Math.min(0.04, s.sq + s.vsq));
        const moving = Math.abs(s.rx - s.trx) > 0.01 || Math.abs(s.ry - s.try) > 0.01 || Math.abs(s.sk) > 0.005 || Math.abs(s.vsk) > 0.005 || Math.abs(s.sq) > 0.0003 || Math.abs(s.vsq) > 0.0003;
        if (moving || s.on) busy = true;
        el.style.setProperty('--jrx', `${s.rx.toFixed(2)}deg`); el.style.setProperty('--jry', `${s.ry.toFixed(2)}deg`);
        el.style.setProperty('--jsk', `${s.sk.toFixed(2)}deg`); el.style.setProperty('--jsq', s.sq.toFixed(4));
      });
      if (busy) requestAnimationFrame(step); else running = false;
    }
  }

  /* ---------- views: one at a time, switched from the menu with a slanted wipe ---------- */
  const views = $$('[data-view]'); const menuList = $('[data-menu]'); const links = $$('[data-go-view]');
  const wipe = $('.wipe');
  const placeCursor = () => {
    const cur = menuList && $('a[aria-current="page"]', menuList); if (!cur) return;
    menuList.style.setProperty('--cursor-y', `${cur.offsetTop}px`); menuList.style.setProperty('--cursor-h', `${cur.offsetHeight}px`);
  };
  // 配信と同じハートのスティンガーを canvas で描く（make_stinger.py と同じ時間・形・色。iPhone でも動く）
  const stinger = (() => {
    const cv = $('[data-stinger]'); if (!cv || !cv.getContext) return null;
    const g = cv.getContext('2d'); const logo = new Image(); logo.src = './assets/stinger-logo.png';
    const T = { dur: 1.8, inEnd: 0.78, outStart: 1.02, outEnd: 1.76, logoIn: 0.5, logoInDur: 0.24, logoOut: 1.05, logoOutDur: 0.3, rot: 8 };
    const C = { black: '#0B0612', purple: '#6D28D9', pink: '#FF4FB0', edge: '#FF8FD0', spark: '#FFFFFF', glow: '#FFB3E6' };
    const N = 180, HX = [], HY = [];
    for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2; HX.push(16 * Math.sin(t) ** 3); HY.push(-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))); }
    const mid = (Math.max(...HY) + Math.min(...HY)) / 2; for (let i = 0; i < N; i++) { HX[i] /= 32; HY[i] = (HY[i] - mid) / 32; }
    const cl = (x) => Math.max(0, Math.min(1, x)); const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
    const eio = (x) => { x = cl(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
    const back = (x, s = 1.8) => { x = cl(x); return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2; };
    let W = 0, H = 0, sFull = 0, sMin = 0, stars = [], raf = 0, t0 = 0, onSwap = null, swapped = false;
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      sFull = 1.98 * Math.max(W, H * 16 / 9); sMin = 30 * W / 1920;
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      stars = Array.from({ length: Math.round(70 * (W * H) / (1920 * 1080)) + 20 }, () => ({ x: rnd() * W, y: rnd() * H, r: (7 + rnd() * 19) * (rnd() < 0.8 ? 1 : 1.4) * Math.max(0.6, W / 1920), ph: rnd() * 6.28, sp: (0.7 + rnd() * 0.6) * 2.2, rot: rnd() < 0.66 ? 0 : Math.PI / 4 }));
    };
    const zoom = (p) => { p = cl(p); return sMin * (sFull / sMin) ** sm(p) * cl(p / 0.12); };
    const heart = (s, rotDeg) => { const a = rotDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a); g.beginPath(); for (let i = 0; i < N; i++) { const x = HX[i] * s, y = HY[i] * s; const X = W / 2 + x * ca - y * sa, Y = H / 2 + x * sa + y * ca; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); };
    const star = (x, y, r, rot) => { g.beginPath(); for (let i = 0; i < 8; i++) { const an = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.22 : r; g.lineTo(x + rr * Math.cos(an), y + rr * Math.sin(an)); } g.closePath(); g.fill(); };
    const bg = () => {
      const gx = 0.65 / W, gy = 0.35 / H, k = 1 / (gx * gx + gy * gy);
      const lg = g.createLinearGradient(0, 0, gx * k, gy * k); lg.addColorStop(0, C.black); lg.addColorStop(0.55, C.purple); lg.addColorStop(1, C.pink);
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
      const rg = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 900 * W / 1920); rg.addColorStop(0, 'rgba(255,79,176,.3)'); rg.addColorStop(1, 'rgba(255,79,176,0)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    };
    const frame = (now) => {
      const t = (now - t0) / 1000;
      if (!swapped && t >= 0.9) { swapped = true; onSwap && onSwap(); }
      if (t >= T.dur) { g.clearRect(0, 0, W, H); cv.classList.remove('is-on'); return; }
      let s, rot, full = false;
      if (t <= T.inEnd) { const p = t / T.inEnd; s = zoom(p); rot = T.rot * (1 - eio(p)); }
      else if (t < T.outStart) { full = true; s = sFull; rot = 0; }
      else { const p = cl((t - T.outStart) / (T.outEnd - T.outStart)); s = zoom(1 - p); rot = -T.rot * eio(p); }
      g.clearRect(0, 0, W, H);
      if (s < 1) { raf = requestAnimationFrame(frame); return; }
      g.save(); if (!full) { heart(s, rot); g.clip(); }
      bg();
      // キラキラ
      g.shadowColor = C.glow; g.shadowBlur = 10;
      stars.forEach((st) => { let tw = 0.5 + 0.5 * Math.sin(st.ph + t * st.sp * 2 * Math.PI); tw = tw ** 2.5; if (tw < 0.05) return; g.fillStyle = `rgba(255,255,255,${tw})`; star(st.x, st.y, st.r * (0.5 + 0.5 * tw), st.rot); });
      g.shadowBlur = 0;
      // ロゴ
      const pin = (t - T.logoIn) / T.logoInDur, pout = (t - T.logoOut) / T.logoOutDur;
      const a = eio(pin) * (1 - eio(pout));
      if (a > 0.003 && logo.complete && logo.naturalWidth) {
        const sc = (0.6 + 0.4 * back(pin)) * (1 - 0.25 * eio(pout)) * Math.min(W / 1920 * 1.6, 1.1);
        const lw = logo.naturalWidth * sc, lh = logo.naturalHeight * sc;
        g.globalAlpha = a; g.drawImage(logo, W / 2 - lw / 2, H / 2 - lh / 2, lw, lh); g.globalAlpha = 1;
      }
      g.restore();
      // 動いている間のハートのふち
      if (!full) { heart(s, rot); g.strokeStyle = C.edge; g.lineWidth = 4; g.shadowColor = C.edge; g.shadowBlur = 12; g.stroke(); g.shadowBlur = 0; }
      raf = requestAnimationFrame(frame);
    };
    addEventListener('resize', () => { if (cv.classList.contains('is-on')) size(); });
    return {
      play(swap) { cancelAnimationFrame(raf); size(); onSwap = swap; swapped = false; cv.classList.add('is-on'); t0 = performance.now(); raf = requestAnimationFrame(frame); },
    };
  })();
  const showView = (id, animate) => {
    // a hash can name a view (#profile) or a part inside one (#news, #links on home)
    const el = id ? document.getElementById(id) : null;
    const target = views.find((v) => v.id === id) || (el && el.closest('[data-view]')) || views[0];
    const part = el && el !== target && target.contains(el) ? el : null;
    if (target.classList.contains('is-active') && document.documentElement.dataset.view === target.id) { if (part) part.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' }); else window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' }); return; }
    const swap = () => {
      views.forEach((v) => v.classList.toggle('is-active', v === target));
      document.documentElement.dataset.view = target.id; setTimeout(() => dispatchEvent(new Event('resize')), 30);
      $$('.menu__list a').forEach((a) => { if (a.getAttribute('href') === `#${target.id}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      placeCursor(); if (part) setTimeout(() => part.scrollIntoView(), 40); else window.scrollTo(0, 0);
      if (window.__nanaBurst) window.__nanaBurst(innerWidth * 0.6, innerHeight * 0.4, 30);
      const h = $('h1, h2', target); if (animate && h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      document.title = target.id === 'home' ? 'Nana' : `${(h && (h.getAttribute('aria-label') || h.textContent)) || ''}｜Nana`;
      const share = `https://x.com/intent/post?text=${encodeURIComponent(document.title === 'Nana' ? 'Nanaのサイト' : document.title)}&url=${encodeURIComponent('https://nana7x-x.github.io/nana-site/' + (target.id === 'home' ? '' : '#' + target.id))}`;
      $$('[data-share-x]').forEach((a) => { a.href = share; });
    };
    // ネオンフィルムの膜：先のページへは左→右、前のページへは右→左。覆い切った瞬間に中身を入れ替える
    const from = views.findIndex((v) => v.id === document.documentElement.dataset.view), to = views.indexOf(target);
    if (animate && window.playViewTransition && !reduce.matches && !document.documentElement.classList.contains('still')) window.playViewTransition(to >= from ? 1 : -1, swap, target); else if (animate && wipe && !reduce.matches) { wipe.classList.remove('is-on'); void wipe.offsetWidth; wipe.classList.add('is-on'); setTimeout(swap, 280); setTimeout(() => wipe.classList.remove('is-on'), 700); }
    else swap();
  };
  const route = (animate) => showView((location.hash || '#home').slice(1), animate);
  addEventListener('hashchange', () => route(true));
  route(false); addEventListener('resize', placeCursor);
  // arrow keys move through the menu, Enter opens
  if (menuList) {
    const items = $$('a', menuList);
    document.addEventListener('keydown', (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (!document.documentElement.classList.contains('menu-open')) return;
      if (!menuList.contains(document.activeElement)) { if (document.activeElement && document.activeElement !== document.body) return; }
      e.preventDefault();
      const i = items.indexOf(document.activeElement); const cur = i >= 0 ? i : items.findIndex((a) => a.getAttribute('aria-current') === 'page');
      const next = items[(cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]; next.focus();
    });
    // 色の付いたカーソルは今いるページに固定。カーソルを当てた項目は縁取りで見せる
  }

  /* ---------- home background: an LED board scrolling NANA ---------- */
  {
    const cv = $('[data-led]');
    if (cv) {
      const g = cv.getContext('2d');
      const F = {
        N: ['1...1','11..1','11..1','1.1.1','1..11','1..11','1...1'],
        A: ['.111.','1...1','1...1','11111','1...1','1...1','1...1'],
        X: ['.....','1...1','.1.1.','..1..','.1.1.','1...1','.....'],
        7: ['11111','....1','...1.','..1..','..1..','..1..','..1..'],
        ' ': ['...','...','...','...','...','...','...']
      };
      const msg = 'NANA ';
      // columns of the message, one entry per LED column (each glyph pixel = S x S LEDs)
      const S = 5; const cols = [];
      [...msg].forEach((ch) => {
        const gl = F[ch]; const w = gl[0].length;
        for (let x = 0; x < w; x++) for (let s = 0; s < S; s++) cols.push(gl.map((r) => r[x] === '1'));
        for (let s = 0; s < S; s++) cols.push(Array(7).fill(false));
      });
      let P = 9, W = 0, H = 0, off = 0, last = 0, on = false, raf = 0;
      const css = getComputedStyle(document.documentElement);
      const size = () => {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        const box = cv.parentElement.getBoundingClientRect(); cv._w = box.width; cv._h = box.height;
        P = box.width < 520 ? 4 : 6;
        W = cv.width = box.width * dpr; H = cv.height = box.height * dpr;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      const draw = (t) => {
        const lit = css.getPropertyValue('--color-led').trim() || '#ff6fae';
        const dim = css.getPropertyValue('--color-led-off').trim() || 'rgba(255,255,255,.05)';
        const w = cv._w || 0, h = cv._h || 0;
        g.clearRect(0, 0, w, h);
        const nx = Math.ceil(w / P) + 1, ny = Math.ceil(h / P);
        const rows = 7 * S; const top = Math.max(0, Math.round((ny - rows) / 2));
        const shift = Math.floor(off);
        for (let y = 0; y < ny; y++) {
          const ry = Math.floor((y - top) / S); const inBand = y >= top && y < top + rows;
          for (let x = 0; x < nx; x++) {
            const c = cols[(((x + shift) % cols.length) + cols.length) % cols.length];
            const isOn = inBand && c[ry];
            g.fillStyle = isOn ? lit : dim;
            g.beginPath(); g.arc(x * P + P / 2, y * P + P / 2, isOn ? P * 0.36 : P * 0.22, 0, 6.283); g.fill();
          }
        }
      };
      const loop = (t) => {
        if (!on) return;
        if (t - last > 70) { off += 1; last = t; draw(t); }
        raf = requestAnimationFrame(loop);
      };
      const sync = () => {
        const want = document.documentElement.dataset.view === 'home' && !document.hidden;
        if (want && !on) { on = true; size(); draw(0); if (!reduce.matches && !document.documentElement.classList.contains('still')) raf = requestAnimationFrame(loop); }
        if (!want && on) { on = false; cancelAnimationFrame(raf); }
      };
      addEventListener('resize', () => { if (on) { size(); draw(0); } });
      addEventListener('hashchange', () => setTimeout(sync, 300));
      document.addEventListener('visibilitychange', sync);
      new MutationObserver(() => { if (on) draw(0); sync(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-view', 'class'] });
      sync();
    }
  }

  /* ---------- hamburger: the menu opens over the page ---------- */
  {
    const btn = $('[data-burger]'); const panel = $('[data-menu-panel]'); const root = document.documentElement;
    if (btn && panel) {
      const set = (open) => {
        root.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
        if (open) { const cur = $('a[aria-current="page"]', panel) || $('a', panel); setTimeout(() => cur && cur.focus({ preventScroll: true }), 60); }
      };
      btn.addEventListener('click', () => set(!root.classList.contains('menu-open')));
      $$('a', panel).forEach((a) => a.addEventListener('click', () => set(false)));
      $$('[data-go-view]').forEach((a) => { if (!panel.contains(a)) a.addEventListener('click', () => set(false)); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { set(false); btn.focus(); } });
      panel.addEventListener('click', (e) => { if (e.target === panel) set(false); });
    }
  }

  /* ---------- fan works: data/fanworks.json。0件の間は欄ごと隠す ---------- */
  (async () => {
    const sec = $('[data-fan-sec]'), list = $('[data-fan]'); if (!sec || !list) return;
    try {
      const d = await (await fetch(`./data/fanworks.json?t=${Date.now()}`, { cache: 'no-store' })).json();
      const items = (d.items || []).filter((it) => it && it.url);
      const ft = cfg.fanTags || {}; const lead = $('[data-fan-lead]');
      const tags = [['ファンアート', ft.art], ['切り抜き', ft.clip]].filter(([, t]) => t);
      if (!items.length && !tags.length) return;
      const yt = (u) => (String(u).match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/) || [])[1];
      list.replaceChildren(...items.map((it) => {
        const li = document.createElement('li'); li.className = 'fan__item';
        const a = document.createElement('a'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener'; a.className = 'fan__link';
        const img = it.image || (yt(it.url) ? `https://i.ytimg.com/vi/${yt(it.url)}/hqdefault.jpg` : '');
        if (img) { const f = document.createElement('img'); f.src = img; f.alt = it.title || ''; f.loading = 'lazy'; f.decoding = 'async'; f.width = 480; f.height = 270; f.className = 'fan__img'; a.append(f); }
        const t = document.createElement('span'); t.className = 'fan__type'; t.textContent = it.type || '';
        const n = document.createElement('span'); n.className = 'fan__title'; n.textContent = it.title || '';
        const by = document.createElement('span'); by.className = 'fan__by'; by.textContent = it.author ? `by ${it.author}` : '';
        a.append(t, n, by); li.append(a); return li;
      }));
      if (lead && tags.length) {
        const tagLink = (t) => { const a = document.createElement('a'); a.href = `https://x.com/hashtag/${encodeURIComponent(t.replace(/^#/, ''))}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = t; return a; };
        const parts = tags.flatMap(([label, t], i) => [i ? `、${label}は ` : `${label}は `, tagLink(t)]);
        lead.replaceChildren(items.length ? '作ってくれてありがとう！ ' : '', ...parts, ' を付けてポストしてくれたら、見に行きます！');
      }
      sec.hidden = false;
    } catch (e) {}
  })();

  /* ---------- news: data/news.json, newest first; the latest one also shows on home ---------- */
  (async () => {
    const list = $('[data-news]'); if (!list) return;
    try {
      const r = await fetch(`./data/news.json?t=${Date.now()}`, { cache: 'no-store' }); const d = await r.json();
      const lim = cfg.newsLimit || 0; const items = (d.items || []).filter((it) => it && it.title && it.date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, lim > 0 ? lim : undefined);
      const dot = (s) => (s || '').replaceAll('-', '.');
      list.replaceChildren(...items.map((it) => {
        const li = document.createElement('li'); li.className = 'news__item';
        const t = document.createElement('time'); t.dateTime = it.date; t.textContent = dot(it.date);
        const h = document.createElement('h3'); h.className = 'news__title';
        if (it.link) { const a = document.createElement('a'); a.href = it.link; a.textContent = it.title; if (/^https?:/.test(it.link)) { a.target = '_blank'; a.rel = 'noopener'; } h.append(a); } else h.textContent = it.title;
        li.append(t, h);
        if (it.body) { const p = document.createElement('p'); p.className = 'news__body'; p.textContent = it.body; li.append(p); }
        return li;
      }));
      const top = items[0]; const box = $('[data-news-latest]');
      if (top && box) { $('[data-news-date]', box).textContent = dot(top.date); $('[data-news-date]', box).dateTime = top.date; $('[data-news-title]', box).textContent = top.title; box.hidden = false; }
    } catch { list.innerHTML = '<li class="news__item"><p class="news__body">お知らせはまだありません。</p></li>'; }
  })();

  /* ---------- profile card: follows the pointer, holo sheen, flips to the support side ---------- */
  {
    const card = $('[data-pcard]');
    if (card) {
      const inner = $('.pcard__inner', card);
      const front = $('.pcard__front', card), back = $('.pcard__back', card);
      const setFlip = (on) => {
        card.classList.toggle('is-flipped', on);
        front.setAttribute('aria-hidden', String(on)); back.setAttribute('aria-hidden', String(!on));
        front.inert = on; back.inert = !on;
        setTimeout(() => $(on ? '.pcard__back [data-pcard-flip]' : '.pcard__front [data-pcard-flip]', card)?.focus({ preventScroll: true }), 420);
      };
      back.inert = true;
      $$('[data-pcard-flip]', card).forEach((b) => b.addEventListener('click', () => setFlip(!card.classList.contains('is-flipped'))));
      const still = () => reduce.matches || document.documentElement.classList.contains('still');
      let raf = 0;
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || still()) return;
        const r = card.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          card.style.setProperty('--tilt-x', `${((x - 0.5) * 10).toFixed(2)}deg`);
          card.style.setProperty('--tilt-y', `${((0.5 - y) * 8).toFixed(2)}deg`);
          card.style.setProperty('--holo-x', `${(x * 100).toFixed(1)}%`);
          card.style.setProperty('--holo-y', `${(y * 100).toFixed(1)}%`);
          card.classList.add('is-hover');
        });
      });
      card.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); card.classList.remove('is-hover'); card.style.setProperty('--tilt-x', '0deg'); card.style.setProperty('--tilt-y', '0deg'); });
    }
  }
})();
