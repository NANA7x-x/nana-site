// ここだけ書き換えればページ全体に反映されます。
// 空欄（""）のリンクは「準備中」として表示されます。
window.NANA_CONFIG = {
  links: {
    youtube: "https://www.youtube.com/@7x_x7x_x7",
    twitch: "https://www.twitch.tv/nana_7x_x_",
    x: "https://x.com/7x_x7x_x7",
    tiktok: "https://www.tiktok.com/@7x_x7x_x7x_x7",
    contact: "https://x.com/7x_x7x_x7",   // 依頼・問い合わせは XのDM
    pgDiscord: "https://discord.gg/gUxwKkU7ua",
    pgSite: "https://nana7x-x.github.io/playgame-site/", // PG公式HP（URLを確認してください）
    fanbox: "https://x-x7x-x7x-x.fanbox.cc/",            // 継続支援：pixivFANBOXのページURL（例 https://xxxx.fanbox.cc/）
    ofuse: "https://ofuse.me/c896d9f3"              // 単発支援：OFUSEのページURL（例 https://ofuse.me/xxxx）
  },

  // 配信状況・数字を入れるJSON。自動更新の仕組みがこのファイルを書き換えます。
  statusUrl: "./data/status.json",
  // 何秒ごとに読み直すか
  pollSeconds: 60,

  // お知らせ（data/news.json）を何件まで出すか。0 なら全部
  newsLimit: 5,

  // 切り抜き・ファンアートのハッシュタグ（決まったら入れる。例 ["#なな絵", "#なな切り抜き"]）。空なら出さない
  fanTags: [],

  // アクセス解析 GoatCounter のコード（https://○○.goatcounter.com の ○○ の部分）。空なら解析しない
  goatcounter: "",

  // PGの次のイベント（PG公式HPのデータを読めるようになったら置き換え可）
  pgNext: {
    name: "PGP VALORANT LEAGUE 01",
    date: "2027年1月23日・24日",
    format: "8チーム総当たり、2日間",
    // この期間は「イベント中」と表示（日本時間、開始日と終了日）
    start: "2027-01-23",
    end: "2027-01-24"
  }
};
