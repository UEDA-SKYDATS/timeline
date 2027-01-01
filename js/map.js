// 動画の地図：線をなめらかにする、画面に合わせる、陸地を描く
self.TL = self.TL || {};
(function (TL) {
  const { C, canvas } = TL.paint;
  const DETAIL_SRC = document.currentScript.dataset.detail;   // 番号（?v=…）を付けるため、場所は index.html に書く

  // ---- 線をなめらかに --------------------------------------------------
  function resample(q, step, min) {
    const d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const L = d[d.length - 1], n = Math.max(min, Math.floor(L / step) + 1), out = []; let j = 0;
    for (let i = 0; i < n; i++) {
      const u = L * i / (n - 1); while (j < q.length - 2 && d[j + 1] < u) j++;
      const w = (u - d[j]) / ((d[j + 1] - d[j]) || 1);
      out.push([q[j][0] + (q[j + 1][0] - q[j][0]) * w, q[j][1] + (q[j + 1][1] - q[j][1]) * w]);
    }
    return out;
  }
  // 両端を動かさずにぼかす（端の外側は点対称に折り返す）
  function gauss(q, step, sig) {
    const r = resample(q, step, 3), n = r.length, R = Math.min(n - 1, Math.floor(3 * sig)), w = []; let s = 0;
    for (let k = -R; k <= R; k++) { const v = Math.exp(-.5 * (k / sig) ** 2); w.push(v); s += v; }
    const flip = (end, p) => [2 * end[0] - p[0], 2 * end[1] - p[1]];
    const at = i => i < 0 ? flip(r[0], r[-i]) : i >= n ? flip(r[n - 1], r[2 * n - 2 - i]) : r[i];
    return r.map((_, i) => {
      let x = 0, y = 0;
      for (let k = -R; k <= R; k++) { const p = at(i + k); x += p[0] * w[k + R]; y += p[1] * w[k + R]; }
      return [x / s, y / s];
    });
  }
  function relax(q) {
    let r = resample(q, 3, 4);
    const avg = (a, b, c) => .25 * a + .5 * b + .25 * c;
    for (let k = 0; k < 14; k++) r = r.map((p, i) => i && i < r.length - 1 ? [avg(r[i - 1][0], p[0], r[i + 1][0]), avg(r[i - 1][1], p[1], r[i + 1][1])] : p);
    return r;
  }

  // ---- 地図の合わせ方：線が見出しとパネルを避けて最大に収まる向き・大きさを探す --------
  // 動画に出る点。ends は線の両端（日本だけの地図でよいかを見る）
  function pointsOf(B) {
    const pts = [], ends = [];
    for (const it of B.items) {
      if (it.parts) for (const [l, i, j] of it.parts) for (let k = Math.min(i, j); k <= Math.max(i, j); k++) pts.push(TL.LINES[l].st[k].slice(1));
      else if (it.line) {
        const last = it.line.length - 1, s = Math.max(1, Math.floor(it.line.length / 24));
        it.line.forEach((p, i) => { if (i % s === 0 || i === last) pts.push(p); });
        ends.push(it.line[0], it.line[last]);
      }
    }
    if (!pts.length) pts.push(...(B.bases.length ? B.bases.map(b => b.p) : [[35.7, 139.7]]));
    return { pts, ends };
  }
  // 経度のいちばん広い空きを画面の端に置く。gap は空きの広さ、mid は中央の経度
  function centerLon(pts) {
    const lon = [...new Set(pts.map(p => Math.round(p[1])))].sort((a, b) => a - b), first = lon[0], last = lon[lon.length - 1];
    let gap = first + 360 - last, mid = (first + last) / 2;
    for (let i = 1; i < lon.length; i++) if (lon[i] - lon[i - 1] > gap) { gap = lon[i] - lon[i - 1]; mid = (lon[i] + lon[i - 1]) / 2 + 180; }
    return { gap, mid };
  }
  const inJapan = ([a, o]) => a > 24 && a < 45.8 && o > 122.8 && o < 146 && !(a > 34.75 && o < 131) && !(a > 38 && o < 138);
  // 0, -.1, .1, -.2 … と中央から順に試す位置（0〜1）
  const TRY = Array.from({ length: 11 }, (_, i) => .5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / 10);

  TL.fit = function (B, lay, hide) {
    const { pts, ends } = pointsOf(B), { gap, mid } = centerLon(pts);
    const wrap = x => ((x - mid + 540) % 360 + 360) % 360 - 180;
    const la = pts.map(p => p[0]), lo = pts.map(p => wrap(p[1])), south = Math.min(...la), north = Math.max(...la);
    const lat0 = (south + north) / 2, cs = Math.cos(lat0 * Math.PI / 180);
    const japan = (ends.length ? ends : pts.filter((_, i) => i % 7 === 0)).every(inJapan);
    // 重なる点をまとめて探索を軽くする
    const seen = new Set(), Q = [], span = Math.max(north - south, Math.max(...lo) - Math.min(...lo), .5);
    for (const p of pts) {
      const x = wrap(p[1]) * cs, y = -(p[0] - lat0), k = Math.round(x / span * 60) + ',' + Math.round(y / span * 60);
      if (!seen.has(k)) { seen.add(k); Q.push([x, y]); }
    }
    const [x0, y0, x1, y1] = lay.area, Kmax = hide ? 420 : 1500; let best = null;
    const turn = lay.turn && 360 - gap <= 45 ? 75 : 0;         // 海外を含む広い範囲は北を上にする
    for (let deg = -turn; deg <= turn; deg += 5) {
      const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), R = Q.map(([x, y]) => [c * x - s * y, s * x + c * y]);
      const xs = R.map(p => p[0]), ys = R.map(p => p[1]), ax = Math.min(...xs), bx = Math.max(...xs), ay = Math.min(...ys), by = Math.max(...ys);
      const Kf = Math.min((x1 - x0) / Math.max(bx - ax, 1e-6), (y1 - y0) / Math.max(by - ay, 1e-6), Kmax);
      for (const panel of lay.panels) for (let f = 1; f > .3; f -= .04) {
        const K = Kf * f, sc = K * panel[4] * (1 - .22 * Math.abs(deg) / 90); if (best && sc <= best.sc) break;
        const fx = (x1 - x0) - K * (bx - ax), fy = (y1 - y0) - K * (by - ay);
        const pos = place(R, panel, K, (u, v) => [x0 + fx * u - K * ax, y0 + fy * v - K * ay]);
        if (pos) { best = { sc, K, c, s, tx: pos[0], ty: pos[1], panel }; break; }
      }
    }
    if (!best) best = { K: Math.min((x1 - x0) / (span * cs), Kmax) * .8, c: 1, s: 0, tx: (x0 + x1) / 2, ty: (y0 + y1) / 2, panel: lay.panels[0] };
    const { K, c, s, tx, ty, panel } = best;
    const raw = (a, o) => { const x = o * cs, y = -(a - lat0); return [K * (c * x - s * y) + tx, K * (s * x + c * y) + ty]; };
    // 日付変更線をまたぐ線は経度をつなげてから置く
    const path = L => { let pv = null; return L.map(p => { pv = unwrap(wrap(p[1]), pv); return raw(p[0], pv); }); };
    return { K, panel, mid, japan, raw, path, wrap, P: p => raw(p[0], wrap(p[1])) };
  };
  // 線がパネルに重ならない置き場所。余白の中で中央に近い順に探す
  function place(R, [px, py, pw, ph], K, at) {
    for (const u of TRY) for (const v of TRY) {
      const [tx, ty] = at(u, v);
      if (R.every(([x, y]) => { const X = K * x + tx, Y = K * y + ty; return X < px - 14 || X > px + pw + 14 || Y < py - 14 || Y > py + ph + 14; })) return [tx, ty];
    }
    return null;
  }
  // 前の経度 pv から180度以内になるように1周分ずらす
  function unwrap(o, pv) { if (pv != null) while (Math.abs(o - pv) > 180) o += o < pv ? 360 : -360; return o; }

  // ---- 陸地 ------------------------------------------------------------
  TL.drawLand = function (V, W, H) {
    const land = canvas(W, H), g = land.getContext('2d'), all = [-360, 0, 360];
    // R は [経度,緯度,…] を Q 倍した整数の列。off は地図を1周ずらして描くときの経度
    function trace(Q, R, off, close) {
      let pv = null, first = 0; g.beginPath();
      const to = (lat, o, f = 'lineTo') => { const p = V.raw(lat, o - V.mid + off); g[f](p[0], p[1]); };
      for (let i = 0; i < R.length; i += 2) {
        const o = i ? unwrap(R[i] / Q, pv) : first = V.wrap(R[i] / Q) + V.mid;
        to(R[i + 1] / Q, o, i ? 'lineTo' : 'moveTo'); pv = o;
      }
      if (!close) return;
      if (Math.abs(pv - first) > 180) { to(-400, pv); to(-400, first); }   // 南極のように地球を一周する輪郭は、画面の外で閉じる
      g.closePath();
    }
    const fill = (G, key, offs) => { for (const R of G[key] || []) for (const off of offs) { trace(G.q, R, off, true); g.fill(); } };
    const stroke = (G, key, width, alpha) => {
      g.strokeStyle = `rgba(255,255,255,${alpha})`; g.lineWidth = width; g.lineJoin = 'round';
      for (const R of G[key]) for (const off of all) { trace(G.q, R, off, false); g.stroke(); }
    };
    g.fillStyle = C.land;
    if (V.japan) { fill(TL.GEO.japan, 'rings', [0]); return land; }
    const detail = TL.needsDetail(V) && TL.GEO.detail, G = detail || TL.GEO.world, close = V.K > 11;
    fill(G, 'rings', all); if (!detail) fill(TL.GEO.japan, 'rings', all);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; fill(G, 'water', all); g.globalCompositeOperation = 'source-over';
    if (close) stroke(G, 'state', 1.4, .75);
    stroke(G, 'border', close ? 3 : 1.8, 1);
    return land;
  };
  // 海外の狭い範囲を大きく映すときだけ、細かい地図を読み込む
  TL.needsDetail = V => !V.japan && V.K > 45;
  let loading = null;
  TL.loadDetail = () => loading || (loading = new Promise((ok, ng) => {
    const e = document.createElement('script'); e.src = DETAIL_SRC; e.onload = ok;
    e.onerror = () => { loading = null; ng(new Error('map')); };
    document.head.append(e);
  }));

  TL.smooth = { gauss, relax };
})(self.TL);
