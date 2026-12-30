// 移動を「空路・新幹線・その他」に分ける
self.TL = self.TL || {};
(function (TL) {
  const km = TL.km, H = 3600e3, MIN = 60e3;

  // ---- 新幹線の路線網 -------------------------------------------------
  const LN = TL.LINES, ST = new Map(), ADJ = new Map();
  LN.forEach((l, li) => l.st.forEach(([n, la, lo], i) => {
    if (!ST.has(n)) ST.set(n, [la, lo]);
    if (i) { const a = l.st[i - 1][0], w = l.km[i] - l.km[i - 1]; for (const [x, y] of [[a, n], [n, a]]) { if (!ADJ.has(x)) ADJ.set(x, []); ADJ.get(x).push({ to: y, w, li }); } }
  }));
  TL.STATIONS = [...ST.keys()]; TL.station = n => ST.get(n);
  // 2駅間の経路 → {km, parts:[[路線番号, 駅番号, 駅番号]…]}。線路がつながっていなければ null
  const memo = new Map();
  TL.route = function (a, b) {
    const key = a + '>' + b; if (memo.has(key)) return memo.get(key);
    const D = new Map([[a, 0]]), prev = new Map(), done = new Set();
    for (;;) {
      let u = null, m = Infinity; for (const [k, v] of D) if (!done.has(k) && v < m) { m = v; u = k; }
      if (u == null || u === b) break; done.add(u);
      for (const e of ADJ.get(u) || []) { const v = m + e.w; if (v < (D.get(e.to) ?? Infinity) - 1e-9) { D.set(e.to, v); prev.set(e.to, [u, e.li]); } }
    }
    let r = null;
    if (a !== b && D.has(b)) {
      const parts = []; let x = b;
      while (x !== a) { const [u, li] = prev.get(x), ix = n => LN[li].st.findIndex(s => s[0] === n), p = parts[0]; if (p && p[0] === li) p[1] = ix(u); else parts.unshift([li, ix(u), ix(x)]); x = u; }
      r = { km: D.get(b), parts };
    }
    memo.set(key, r); return r;
  };
  // 線路までの距離と、いちばん近い駅
  function offLine(p) {
    let best = Infinity; const c = Math.cos(p[0] * Math.PI / 180);
    for (const l of LN) for (let i = 1; i < l.st.length; i++) {
      const A = l.st[i - 1], B = l.st[i];
      if (Math.min(A[1], B[1]) - .3 > p[0] || Math.max(A[1], B[1]) + .3 < p[0]) continue;
      const ax = (A[2] - p[1]) * c, ay = A[1] - p[0], dx = (B[2] - A[2]) * c, dy = B[1] - A[1], u = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, 111.2 * Math.hypot(ax + u * dx, ay + u * dy));
    }
    return best;
  }
  function near(p, max = 1e9) { let n = null, d = max; for (const [k, q] of ST) { const x = km(p, q); if (x < d) { d = x; n = k; } } return n && { n, d }; }
  function airport(p) { let d = Infinity, r = null; for (const a of TL.AIRPORTS) { if (Math.abs(a[1] - p[0]) > 1) continue; const x = km(p, [a[1], a[2]]); if (x < d) { d = x; r = a; } } return { d, id: r && r[0], p: r && [r[1], r[2]] }; }
  TL.nearAirport = airport;

  // ---- 位置の列を整える -----------------------------------------------
  TL.track = function (data) {
    const P = data.pts.map(x => ({ t: x.t, p: x.p }));
    for (const v of data.visits) P.push({ t: v.t0, p: v.p }, { t: v.t1, p: v.p });
    if (data.pts.length < data.acts.length) for (const a of data.acts) { if (a.a) P.push({ t: a.t0, p: a.a }); if (a.b) P.push({ t: a.t1, p: a.b }); }
    P.sort((a, b) => a.t - b.t);
    // 一瞬だけ遠くへ飛んで戻る測位の誤りを除く
    const v = (a, b) => km(a.p, b.p) / Math.max((b.t - a.t) / H, 1 / 60), out = [];
    for (let i = 0; i < P.length; i++) {
      const a = out[out.length - 1], b = P[i], c = P[i + 1];
      if (a && c && km(a.p, b.p) > 20 && km(b.p, c.p) > 20 && km(a.p, c.p) < km(a.p, b.p) * .4 && v(a, b) > 150 && v(b, c) > 150) continue;
      out.push(b);
    }
    return out;
  };

  // ---- 乗り物の判定 ---------------------------------------------------
  // 「2km以内にいた最後の時刻」から「10km以上離れた最初の点」までを1ホップとして速さを見る
  function hops(P) {
    const out = []; let i = 0;
    while (i < P.length - 1) {
      let k = i, j = i + 1;
      while (j < P.length && km(P[i].p, P[j].p) < 10) { if (km(P[i].p, P[j].p) < 2) k = j; j++; }
      if (j >= P.length) break;
      if (km(P[j - 1].p, P[j].p) > 60) k = j - 1;               // 大きく飛んだときは直前の点を出発点にする
      const d = km(P[k].p, P[j].p), h = Math.max((P[j].t - P[k].t) / H, 1 / 60);
      out.push({ i: k, j, d, v: d / h, t0: P[k].t, t1: P[j].t, dwell: (P[k].t - P[i].t) / MIN }); i = j;
    }
    return out;
  }

  TL.detect = function (data, flights) {
    const P = TL.track(data), rides = [];
    for (const f of flights) rides.push({ kind: 'air', t0: f.t0, t1: f.t1, km: f.km, name: f.name, log: true, pts: f.pts.map(x => x.p) });
    const inLog = (a, b) => flights.some(f => a < f.t1 + 10 * MIN && b > f.t0 - 10 * MIN);
    const flying = data.acts.filter(a => a.type.includes('fly'));
    const HP = hops(P);
    // 1) 空路：記録がない便だけ、速さと空港からの距離で見つける
    for (const h of HP) {
      if (inLog(h.t0, h.t1)) { h.k = 'log'; continue; }
      if (h.d < 60) continue;
      const A = airport(P[h.i].p), B = airport(P[h.j].p), sa = near(P[h.i].p).d, sb = near(P[h.j].p).d;
      const lab = flying.some(a => Math.min(a.t1, h.t1) - Math.max(a.t0, h.t0) > .5 * (h.t1 - h.t0));
      const trn = data.acts.some(a => /train|rail|driv|vehicle/.test(a.type) && Math.min(a.t1, h.t1) - Math.max(a.t0, h.t0) > .5 * (h.t1 - h.t0));
      const rt = sa < 12 && sb < 12 && h.v < 290 && TL.route(near(P[h.i].p).n, near(P[h.j].p).n);
      h.gap = h.v < 500 && h.d > 60 && h.d < 250 && sa < 12 && sb < 12 && A.d > 3 && B.d > 3 && !lab;   // 記録が途切れた新幹線
      if (h.v > 350 && h.d > 100 && !h.gap) h.k = 'air';
      else if (h.d > 180 && h.v > 100 && A.d < 6 && B.d < 6 && (lab || !trn || h.v > 330 || rt) && (!rt || (A.d < sa + 1 && B.d < sb + 1) || (lab && (A.d < 2.5 || B.d < 2.5)))) h.k = 'air';
      else if (h.d > 250 && h.v > 130 && !rt && (lab || (A.d < 15 && B.d < 15 && !trn))) h.k = 'air';
    }
    for (let a = 0; a < HP.length; a++) {                    // 機内でも測位できていた便：速いホップの連なり
      if (HP[a].k === 'log' || HP[a].v < 380 || HP[a].gap) continue;
      let b = a, d = HP[a].d; while (b + 1 < HP.length && HP[b + 1].k !== 'log' && HP[b + 1].v > 330 && HP[b + 1].t0 - HP[b].t1 < 15 * MIN) d += HP[++b].d;
      if (d > 100) for (let k = a; k <= b; k++) HP[k].k = 'air';
      a = b;
    }
    for (let a = 0; a < HP.length; a++) {
      if (HP[a].k !== 'air') continue;
      let b = a, s = a;
      while (b + 1 < HP.length && HP[b + 1].t0 - HP[b].t1 < 25 * MIN && HP[b + 1].dwell < 25 && (HP[b + 1].k === 'air' || HP[b + 1].v > 260)) b++;
      // 離陸前・着陸後の空港まで広げる
      if (airport(P[HP[s].i].p).d > 6) for (let k = s - 1; k >= 0 && k >= s - 3 && !HP[k].k && HP[s].t0 - HP[k].t1 < 40 * MIN; k--) if (airport(P[HP[k].i].p).d < 6) { s = k; break; }
      if (airport(P[HP[b].j].p).d > 6) for (let k = b + 1; k < HP.length && k <= b + 3 && !HP[k].k && HP[k].t0 - HP[b].t1 < 40 * MIN; k++) if (airport(P[HP[k].j].p).d < 6) { b = k; break; }
      const p = P[HP[s].i], q = P[HP[b].j]; for (let k = s; k <= b; k++) HP[k].k = 'air';
      const A = airport(p.p), B = airport(q.p), pa = A.d < 40 ? A.p : p.p, pb = B.d < 40 ? B.p : q.p, mid = [];
      for (let k = s + 1; k <= b; k++) mid.push(P[HP[k].i].p);
      let line = [pa, ...mid, pb], d = 0; for (let k = 1; k < line.length; k++) d += km(line[k - 1], line[k]);
      if (mid.length < 4 || d > 1.5 * km(pa, pb)) { line = TL.arc(pa, pb); d = km(pa, pb) * 1.04; }
      if (km(pa, pb) > 100) rides.push({ kind: 'air', t0: p.t, t1: q.t, km: d, name: A.d < 40 && B.d < 40 ? A.id + ' → ' + B.id : '', pts: line });
      a = b;
    }
    if (TL.DEBUG) TL.HP = HP.map(h => ({ ...h, a: P[h.i].p, b: P[h.j].p }));
    // 2) 新幹線：線路の近くを速く動いた区間をまとめ、前後の駅に結びつける
    for (const h of HP) if (!h.k) h.r = h.v > 82 && h.v < (h.gap ? 500 : 330) && offLine(P[h.i].p) < 9 && offLine(P[h.j].p) < 9;
    const cores = [];
    for (let a = 0; a < HP.length; a++) {
      if (!HP[a].r) continue;
      let b = a; while (b + 1 < HP.length && HP[b + 1].r && HP[b + 1].t0 - HP[b].t1 < 12 * MIN) b++;
      const hs = HP.slice(a, b + 1), d = hs.reduce((s, h) => s + h.d, 0), h = hs.reduce((s, x) => s + (x.t1 - x.t0), 0) / H;
      if (hs.some(x => x.v >= 130 && x.d >= 12) || (d / h >= 105 && d > 45)) cores.push({ i: hs[0].i, j: hs[hs.length - 1].j });
      a = b;
    }
    // 駅のそばにとどまった時間（分）。乗り継ぎかどうかの目安
    const stay = (i, j) => { let m = [0, null], st = null, s0 = 0; for (let k = i; k <= j; k++) { const x = near(P[k].p); if (x.d < 3 && st === x.n) { const d = (P[k].t - s0) / MIN; if (d > m[0]) m = [d, st]; } else if (x.d < 3) { st = x.n; s0 = P[k].t; } else st = null; } return m; };
    // 同じ向きに続く区間は1本にまとめる。途中の駅で12分以上止まっていたら乗り継ぎとして分ける
    const rail = [];
    for (const c of cores) {
      const r = { s: near(P[c.i].p).n, e: near(P[c.j].p).n, i: c.i, j: c.j }, q = rail[rail.length - 1];
      if (r.s === r.e || !TL.route(r.s, r.e)) continue;
      if (q) {
        const gap = (P[r.i].t - P[q.j].t) / MIN, R1 = TL.route(q.s, q.e), R2 = TL.route(r.s, r.e), R = q.s !== r.e && TL.route(q.s, r.e);
        const fwd = R && R.km > Math.max(R1.km, R2.km) && R.km > (R1.km + R2.km) * .8;
        const mid = q.e === r.s ? 0 : (TL.route(q.e, r.s) || { km: 1e9 }).km, on = () => { for (let k = q.j; k <= r.i; k++) if (offLine(P[k].p) > 5) return false; return true; };
        if (fwd && ((gap < 45 && (mid < 45 || mid / Math.max(gap / 60, .05) > 60)) || (gap < 180 && mid < 45 && on()))) {
          const w = gap < 45 ? stay(q.j, r.i) : [0];
          if (w[0] >= 12 && w[1] !== q.s && w[1] !== r.e) { r.s = q.e = w[1]; r.fix = q.fixE = true; }
          else { q.e = r.e; q.j = r.j; continue; }
        }
      }
      rail.push(r);
    }
    // 前後の点をたどり、列車の速さでつながる先の駅まで広げる
    rail.forEach((r, n) => {
      const lo = n ? rail[n - 1].j : 0, hi = n + 1 < rail.length ? rail[n + 1].i : P.length - 1;
      const grow = (from, dir, lim, own, far) => {
        const p0 = P[from]; let best = near(p0.p), ks = TL.route(own, far).km, t = p0.t;
        for (let k = from + dir; dir < 0 ? k >= lim : k <= lim; k += dir) {
          const dt = Math.abs(P[k].t - p0.t); if (dt > 60 * MIN) break;
          const x = near(P[k].p); if (x.d > 3) continue;
          if (x.n === best.n) { if (x.d < best.d) { best = x; t = P[k].t; } continue; }
          const w = TL.route(x.n, far), v = km(P[k].p, p0.p) / Math.max(dt / H, 1 / 60);
          if (w && w.km > ks + 3 && v > 38) { ks = w.km; best = x; t = P[k].t; }
        }
        return [best.n, t];
      };
      const [a, t0] = r.fix ? [r.s, P[r.i].t] : grow(r.i, -1, lo, r.s, r.e), [b, t1] = r.fixE ? [r.e, P[r.j].t] : grow(r.j, 1, hi, r.e, a), w = a !== b && TL.route(a, b);
      if (w && w.km > 8) rides.push({ kind: 'rail', t0, t1, from: a, to: b, km: w.km });
    });
    rides.sort((x, y) => x.t0 - y.t0);
    for (let i = 1; i < rides.length; i++) if (rides[i].t0 < rides[i - 1].t1) { const m = rides[i - 1], n = rides[i]; if (n.log && !m.log) m.t1 = Math.max(m.t0, n.t0); else n.t0 = Math.min(n.t1, m.t1); }
    return { track: P, rides };
  };

  // 大円に沿った線
  TL.arc = function (a, b, n = 48) {
    const r = Math.PI / 180, v = p => [Math.cos(p[0] * r) * Math.cos(p[1] * r), Math.cos(p[0] * r) * Math.sin(p[1] * r), Math.sin(p[0] * r)], A = v(a), B = v(b);
    const w = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))), out = [];
    for (let i = 0; i <= n; i++) { const u = i / n, s = Math.sin(w) || 1, x = Math.sin((1 - u) * w) / s, y = Math.sin(u * w) / s, q = A.map((c, k) => c * x + B[k] * y); out.push([Math.atan2(q[2], Math.hypot(q[0], q[1])) / r, Math.atan2(q[1], q[0]) / r]); }
    return out;
  };
})(self.TL);
