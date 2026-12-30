// 利用状況の計測（Cloudflare Web Analytics）。選んだファイルや移動の内容は扱わない。
// トークンが空のとき、または公開サイト以外で開いたときは、何も読み込まない
self.TL = self.TL || {};
(function (TL) {
  const TOKEN = '17d664b582c34bf89ad4f045b419ced4', HOST = 'ueda-skydats.github.io';
  const on = TOKEN && location.hostname === HOST;
  // 動画が完成したら、数えるためだけの空ページ（made/）を見えない枠で1回開く。伝わるのは形・長さ・架空データかどうかだけ
  TL.countMade = (format, seconds, sample) => {
    if (!on) return;
    const old = document.getElementById('made'), f = document.createElement('iframe'); if (old) old.remove();
    f.id = 'made'; f.title = ''; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.src = `made/${sample ? 'sample-' : ''}${format}-${seconds}.html`;
    document.body.append(f);
  };
  if (!on) return;
  const s = document.createElement('script');
  s.type = 'module'; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN, spa: false }));
  document.body.append(s); const n = document.getElementById('stats'); if (n) n.hidden = false;
})(self.TL);
