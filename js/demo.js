// トップの動画の例。先に静止画だけを出し、見えている間だけ動画を読み込んで再生する
self.TL = self.TL || {};
(function (TL) {
  const box = document.getElementById('demo'), v = document.getElementById('clip'), b = document.getElementById('clip-btn');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  let want = !calm, seen = false;                             // 動きを減らす設定や通信量の節約中は、押されるまで再生しない
  const label = () => { b.textContent = TL.t(want ? 'pause' : 'play'); };
  const sync = () => { if (want && seen && !box.hidden) v.play().catch(e => { if (e.name === 'NotAllowedError') { want = false; label(); } }); else v.pause(); };
  b.onclick = () => { want = !want; label(); sync(); };
  new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: .25 }).observe(v);
  TL.demo = {
    lang() { label(); const n = 'media/sample-' + (TL.lang === 'ja' ? 'ja' : 'en'); if (v.getAttribute('src') === n + '.mp4') return; v.poster = n + '.webp'; v.src = n + '.mp4'; sync(); },
    end() { box.hidden = true; v.pause(); },                  // 自分の動画のプレビューが出たら役目は終わり
  };
})(self.TL);
