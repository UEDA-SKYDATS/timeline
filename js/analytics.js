// 閲覧数の計測（Cloudflare Web Analytics）。送るのはページの閲覧情報だけで、選んだファイルや移動の内容は扱わない。
// トークンが空のとき、または公開サイト以外で開いたときは、何も読み込まない
self.TL = self.TL || {};
(function (TL) {
  const TOKEN = '17d664b582c34bf89ad4f045b419ced4', HOST = 'ueda-skydats.github.io';
  if (!TOKEN || location.hostname !== HOST) return;
  const s = document.createElement('script');
  s.type = 'module'; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN, spa: false }));
  document.body.append(s); document.getElementById('stats').hidden = false;
})(self.TL);
