/* ============================================================
   nana-transition.js  v2
   セクション遷移「ネオンフィルム」— nana-site 用

   使い方:
     playViewTransition(direction, swapFn, viewEl?)
       direction : 1 = 次のセクションへ（左→右に膜が流れる）
                  -1 = 前のセクションへ（右→左に流れる）
       swapFn    : 膜が画面を覆い切った瞬間に実行する関数。
                   ここで既存のビュー切替（.is-active の付け替え等）を行う。
       viewEl    : 任意。新しいビュー要素を渡すと、受け側の
                   ふわっとした出現アニメーションを付ける。

   既存サイトへの組み込み例:
     playViewTransition(dir, () => showView(id, false), targetEl);
   ============================================================ */

(function () {
  let overlay = null;
  let busy = false;

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.className = "nt-overlay";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML =
      '<div class="nt-layer">' +
      '<div class="nt-shine"></div><div class="nt-shine nt-shine2"></div>' +
      '<div class="nt-band"><div class="nt-band-inner"></div></div>' +
      '<div class="nt-lines"></div>' +
      "</div>" +
      '<div class="nt-center"><div class="nt-sign">Nana</div></div>';
    document.body.appendChild(overlay);
    return overlay;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- キラキラ粒子 ---------- */
  // パレットは紫・黒・ピンクに限定。黒は、暗い膜の上でも輪郭が残る
  // 「ほぼ黒の濃紫」で表現する。
  const SPARK_COLORS = ["#f0abfc", "#f9a8d4", "#e879f9", "#c084fc", "#a855f7", "#3b0764"];

  function makeSpark(ov, xPct, yPct, size) {
    const s = document.createElement("div");
    s.className = "nt-spark";
    const color = SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)];
    s.style.left = xPct + "%";
    s.style.top = yPct + "%";
    s.style.width = size + "px";
    s.style.height = size + "px";
    s.style.background = color;
    s.style.filter = `drop-shadow(0 0 ${Math.round(size * 0.55)}px ${color})`;
    ov.appendChild(s);
    return s;
  }

  // 膜の先端に沿って流れるキラキラ（覆う最中）
  function trailSparks(ov, dir, durationMs) {
    const N = 18;
    for (let i = 0; i < N; i++) {
      setTimeout(() => {
        if (!ov.classList.contains("is-on")) return;
        const progress = i / N;
        const edgeX = dir === 1 ? progress * 100 : 100 - progress * 100;
        const s = makeSpark(
          ov,
          Math.max(1, Math.min(97, edgeX + (Math.random() * 10 - 5))),
          Math.random() * 96 + 2,
          6 + Math.random() * 11
        );
        const anim = s.animate(
          [
            { transform: "scale(0) rotate(0deg)", opacity: 0 },
            { transform: "scale(1) rotate(70deg)", opacity: 1, offset: 0.35 },
            {
              transform: `scale(0.15) rotate(150deg) translateY(${10 + Math.random() * 16}px)`,
              opacity: 0,
            },
          ],
          { duration: 620 + Math.random() * 300, easing: "ease-out", fill: "forwards" }
        );
        anim.onfinish = () => s.remove();
      }, (durationMs * i) / N);
    }
  }

  // 覆い切った瞬間、署名の周りに弾けるキラキラ
  function burstSparks(ov) {
    for (let i = 0; i < 22; i++) {
      const s = makeSpark(ov, 50, 50, 7 + Math.random() * 13);
      const ang = Math.random() * Math.PI * 2;
      const dist = 70 + Math.random() * 190;
      const dx = Math.cos(ang) * dist;
      const dy = Math.sin(ang) * dist * 0.62 - 14;
      const anim = s.animate(
        [
          { transform: "translate(-50%, -50%) scale(0) rotate(0deg)", opacity: 0 },
          { transform: "translate(-50%, -50%) scale(1.15) rotate(80deg)", opacity: 1, offset: 0.3 },
          {
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.1) rotate(190deg)`,
            opacity: 0,
          },
        ],
        { duration: 800 + Math.random() * 380, easing: "cubic-bezier(0.17, 0.67, 0.3, 1)", fill: "forwards" }
      );
      anim.onfinish = () => s.remove();
    }
  }

  async function playViewTransition(direction, swapFn, viewEl) {
    const dir = direction < 0 ? -1 : 1;

    // モーション軽減時：膜は出さず、短いフェードで切り替える
    if (reduceMotion.matches) {
      if (typeof swapFn === "function") swapFn();
      if (viewEl) restartViewIn(viewEl);
      return;
    }

    // 連打対策：実行中は最新の切替だけを即時反映して戻る
    if (busy) {
      if (typeof swapFn === "function") swapFn();
      if (viewEl) restartViewIn(viewEl);
      return;
    }
    busy = true;

    const ov = ensureOverlay();
    const layer = ov.querySelector(".nt-layer");
    const sign = ov.querySelector(".nt-sign");
    const band = ov.querySelector(".nt-band");
    const lines = ov.querySelector(".nt-lines");

    // ラインと柄の帯は、遷移方向に合わせて斜めの向きを反転する
    // （進む：右上→左下 ／ 戻る：左上→右下。光の流れも追随する）
    band.style.transform = `rotate(${28 * dir}deg)`;
    lines.style.transform = `rotate(${28 * dir}deg)`;

    ov.classList.add("is-on");

    const IN_MS = 430;   // 覆うまで
    const HOLD_MS = 280; // ハート＋署名を見せる間
    const OUT_MS = 500;  // 抜けるまで

    try {
      trailSparks(ov, dir, IN_MS);

      // --- 覆う：進行方向から膜が流れ込む。先端は少し斜め＋丸み ---
      const cover = layer.animate(
        [
          {
            transform: `translateX(${-125 * dir}%) skewX(${-7 * dir}deg)`,
            borderRadius: "0 50% 50% 0 / 0 40% 40% 0",
          },
          {
            transform: "translateX(0%) skewX(0deg)",
            borderRadius: "0 0% 0% 0 / 0 0% 0% 0",
            offset: 0.8,
          },
          // ゼリーの「ぷるん」：行き過ぎて戻る
          {
            transform: `translateX(${1.6 * dir}%) skewX(${0.8 * dir}deg)`,
            offset: 0.91,
          },
          { transform: "translateX(0%) skewX(0deg)" },
        ],
        { duration: IN_MS + HOLD_MS, easing: "cubic-bezier(0.7, 0, 0.25, 1)", fill: "forwards" }
      );

      // 署名：覆い切る頃にふわっと出る
      sign.animate(
        [
          { opacity: 0, transform: "scale(0.96) translateY(4px)" },
          { opacity: 1, transform: "scale(1) translateY(0)", offset: 0.45 },
          { opacity: 1, offset: 0.84 },
          { opacity: 0, transform: "scale(1.02) translateY(-2px)" },
        ],
        { duration: IN_MS + HOLD_MS + 110, easing: "ease-out", fill: "forwards" }
      );

      await cover.finished;

      // 覆い切った瞬間、署名の周りにキラキラを弾けさせる
      burstSparks(ov);

      // --- 覆い切った瞬間にビューを差し替える ---
      if (typeof swapFn === "function") swapFn();
      if (viewEl) restartViewIn(viewEl);

      // --- 抜ける：同じ方向へ、少しだけ跳ね返りながら去る ---
      const leave = layer.animate(
        [
          { transform: "translateX(0%) skewX(0deg)" },
          {
            transform: `translateX(${118 * dir}%) skewX(${6 * dir}deg)`,
            offset: 0.78,
          },
          {
            transform: `translateX(${113 * dir}%) skewX(${5 * dir}deg)`,
            offset: 0.9,
          },
          { transform: `translateX(${125 * dir}%) skewX(${7 * dir}deg)` },
        ],
        { duration: OUT_MS, easing: "cubic-bezier(0.55, 0, 0.2, 1)", fill: "forwards" }
      );
      await leave.finished;
    } finally {
      ov.classList.remove("is-on");
      ov.querySelectorAll("*").forEach((el) => {
        el.getAnimations().forEach((a) => a.cancel());
      });
      ov.querySelectorAll(".nt-spark").forEach((el) => el.remove());
      busy = false;
    }
  }

  function restartViewIn(el) {
    el.classList.remove("nt-view-in");
    // リフローを挟んでアニメーションを再始動
    void el.offsetWidth;
    el.classList.add("nt-view-in");
  }

  window.playViewTransition = playViewTransition;
})();
