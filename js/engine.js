// 判定した移動を、起きた順の1列（items）に組み立てる
self.TL = self.TL || {};
(function (TL) {
  const { km, pathKm, MIN, HOUR: H, DAY } = TL;
  const bear = (a, b) => Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI;

  // ---- 動画のグラフの目盛り：31日までは日ごと、24か月までは月ごと、それより長ければ年ごと ----
  TL.bins = function (y0, y1) {
    const a = new Date(y0), z = new Date(y1 - 1), Y = a.getFullYear(), M = a.getMonth(), D = a.getDate();
    // 夏時間でずれないように日付で数える
    const day = t => { const d = new Date(t); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(Y, M, D)) / DAY); };
    const mon = t => { const d = new Date(t); return (d.getFullYear() - Y) * 12 + d.getMonth() - M; }, year = t => new Date(t).getFullYear() - Y;
    const [at, name] = day(z) < 31 ? [day, i => new Date(Y, M, D + i).getDate()] : mon(z) < 24 ? [mon, i => (M + i) % 12 + 1] : [year, i => Y + i];
    return { labels: Array.from({ length: at(z) + 1 }, (_, i) => String(name(i))), at: t => at(Math.max(y0, Math.min(y1 - 1, t))) };
  };

  // ---- 拠点（長くいる街）を見つけ、代表地点（主要駅・都市の中心）に置き換える ----
  const PL = [...TL.HUBS, ...TL.CITIES];
  function rep(p) {
    let big = null, nr = null, nd = Infinity;
    for (const c of PL) {
      if (Math.abs(c[1] - p[0]) > 3) continue;
      const d = km(p, [c[1], c[2]]);
      if (d < 25 && (!big || c[3] > big[3])) big = c;
      if (d < nd) { nd = d; nr = c; }
    }
    // 円の半径は最大45km。遠い街を中心にすると長くいた場所が円の外に出るため、余裕を10km見て35kmまでにする
    const c = big || (nd < 35 ? nr : null);
    // 近くに都市がなければ、おおまかな格子の中心に丸める（海外の名称は英語）
    return c ? { name: c[0], p: [c[1], c[2]] } : { name: '', p: [Math.round(p[0] * 4) / 4, Math.round(p[1] * 4) / 4] };
  }
  // 短い期間だけで数えると、ほとんど家にいない旅行中などに自宅を見落とす。期間が1年より短ければ前後を含む1年分で数え、期間中に近くにいた場所だけを返す
  TL.findBases = function (data, track, p0, p1) {
    const pad = Math.max(0, (365 * 24 * H - (p1 - p0)) / 2), y0 = p0 - pad, y1 = p1 + pad;
    const near = pad <= 36 * H ? null : [
      ...track.filter(x => x.t >= p0 && x.t < p1).map(x => x.p),
      ...data.visits.filter(v => v.t1 > p0 && v.t0 < p1).map(v => v.p),
    ];
    const radius = x => Math.min(45, Math.max(20, x.far + 10)), use = x => !near || near.some(p => km(p, x.p) < radius(x));
    const m = new Map(), add = (p, h) => {
      const r = rep(p), k = r.p.join(); if (!m.has(k)) m.set(k, { ...r, h: 0, far: 0 });
      const o = m.get(k); o.h += h; if (h > 4) o.far = Math.max(o.far, km(p, r.p));
    };
    const vs = data.visits.filter(v => v.t1 > y0 && v.t0 < y1);
    if (vs.length) for (const v of vs) add(v.p, (Math.min(v.t1, y1) - Math.max(v.t0, y0)) / H);
    else for (let i = 1; i < track.length; i++) { const a = track[i - 1], b = track[i]; if (a.t >= y0 && b.t < y1 && km(a.p, b.p) < 1) add(a.p, Math.min(24, (b.t - a.t) / H)); }
    const all = [...m.values()], tot = all.reduce((s, x) => s + x.h, 0);
    return all.filter(x => (x.h > 36 || x.h > tot * .1) && use(x)).sort((a, b) => b.h - a.h).slice(0, 20)
      .map(x => ({ name: x.name, p: x.p, r: Math.round(radius(x)), hours: Math.round(x.h) }));
  };

  // ---- 組み立て --------------------------------------------------------
  // rides: 空路・新幹線（時刻順）。返り値の items は {t, kind, km, line, bin}。bin はグラフの何本目か。line が null のものは点が止まったまま距離だけ増える
  TL.build = function (data, det, rides, y0, y1, bases) {
    const BN = TL.bins(y0, y1), bin = BN.at;
    const BP = new Map(bases.map(b => [b, b.p]));
    // 拠点の円に入った点は代表地点へ。新幹線の駅が代表地点のそばなら駅にそろえて線をつなぐ
    for (const b of bases) { const s = TL.nearStation(b.p); if (s.d < 6) BP.set(b, TL.station(s.n)); }
    const snap = p => {
      let r = null, m = Infinity;
      for (const b of bases) { const d = km(p, b.p); if (d < b.r && d < m) { m = d; r = b; } }
      return r ? { p: BP.get(r), b: r } : { p, b: null };
    };

    // その期間の乗り物。駅名で決まる区間は路線の線、空路は記録の軌跡
    const TE = rides.filter(r => r.t0 >= y0 && r.t0 < y1).sort((a, b) => a.t0 - b.t0).map(r => {
      if (r.kind === 'rail') { const w = TL.route(r.from, r.to); return { ...r, km: w.km, parts: w.parts, a: TL.station(r.from), b: TL.station(r.to) }; }
      return { ...r, line: r.pts, a: r.pts[0], b: r.pts[r.pts.length - 1] };
    });
    for (let i = 1; i < TE.length; i++) if (TE[i].t0 < TE[i - 1].t1) TE[i - 1].t1 = Math.max(TE[i - 1].t0, TE[i].t0);

    // 乗り物以外の距離。Google が記録した移動距離を使い、乗り物と重なる分は除く
    const over = (a, b) => { let s = 0; for (const r of TE) s += Math.max(0, Math.min(b, r.t1) - Math.max(a, r.t0)); return s; };
    const INC = []; const T = det.track.filter(x => x.t >= y0 && x.t < y1);
    const acts = data.acts.filter(a => a.t0 >= y0 && a.t0 < y1 && a.km > 0);
    if (acts.length) for (const a of acts) {
      const dur = Math.max(a.t1 - a.t0, MIN), v = a.km / (dur / H), f = 1 - Math.min(1, over(a.t0, a.t1) / dur);
      const limit = /train|rail/.test(a.type) ? 360 : 200;
      if (a.type.includes('fly') || a.km > 700 || (f < 1 && (v > 110 || a.km > 150)) || (v > limit && a.km > 20) || f < .15) continue;
      const n = Math.max(1, Math.ceil(a.km / 25)); for (let i = 0; i < n; i++) INC.push([a.t0 + dur * (i + .5) / n, a.km * f / n]);
    } else for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i], d = km(a.p, b.p), v = d / Math.max((b.t - a.t) / H, 1 / 60);
      if (d > .05 && v < 360 && !over(a.t, b.t)) INC.push([(a.t + b.t) / 2, d]);
    }
    INC.sort((a, b) => a[0] - b[0]);

    // 乗り物を降りた地点 → 現地の移動 → 次に乗る地点、を必ずつなぐ
    const ways = new Map();
    function chain(t0, t1, A, B) {
      const seq = A ? [{ t: t0, p: A, b: null }] : []; let prev = null;
      for (const x of T) {
        if (x.t < t0) continue; if (x.t > t1) break;
        const s = snap(x.p);
        if (prev && s.p[0] === prev.p[0] && s.p[1] === prev.p[1]) continue;
        if (prev && !s.b !== !prev.b) {                       // 代表地点との出入りは方角ごとに同じ道筋へまとめる
          const h = s.b ? s : prev, o = s.b ? prev : s, k = h.p.join() + Math.round(bear(h.p, o.p) / 30);
          if (!ways.has(k)) ways.set(k, o.p); if (km(ways.get(k), o.p) < 40) seq.push({ t: x.t, p: ways.get(k), b: null });
        }
        seq.push({ t: x.t, p: s.p, b: s.b }); prev = s;
      }
      if (B) seq.push({ t: t1, p: B, b: null });
      const out = []; let cur = [];
      seq.forEach((s, i) => {
        const l = cur[cur.length - 1];
        if (l && !s.b && i < seq.length - 1 && km(s.p, l.p) < 4) return;
        cur.push(s); if (s.b && cur.length > 1) { out.push(cur); cur = [s]; }
      });
      if (cur.length > 1) out.push(cur);
      return out;
    }

    const items = []; let ip = 0;
    const still = (t, b) => {
      const g = new Map();
      while (ip < INC.length && INC[ip][0] < b) { const [x, k] = INC[ip++], m = bin(x); g.set(m, (g.get(m) || 0) + k); }
      for (const [m, k] of g) items.push({ t, kind: null, km: k, line: null, bin: m });
    };
    const edge = [{ t1: y0 - 1, b: null }, ...TE, { t0: y1, a: null }];
    for (let i = 0; i + 1 < edge.length; i++) {
      const e = edge[i], n = edge[i + 1]; let cu = Math.max(e.t1, y0 - 1);
      for (const c of chain(cu, n.t0, e.b, n.a)) {
        const q = c.map(x => x.p), L = pathKm(q), ext = q.reduce((m, p) => Math.max(m, km(q[0], p)), 0);
        if (L < .8 || (km(q[0], q[q.length - 1]) < 3 && ext < 12)) continue;      // 代表地点のまわりだけの動きは点を止めたまま
        const ta = Math.max(cu, c[0].t), tb = Math.max(cu, c[c.length - 1].t); still(cu, ta);
        const cap = L * 1.5 + 2; let acc = 0; cu = ta;
        while (ip < INC.length && INC[ip][0] < tb && acc + INC[ip][1] <= cap) { acc += INC[ip][1]; cu = Math.max(cu, INC[ip][0]); ip++; }
        items.push({ t: ta, kind: 'local', km: acc, line: q, bin: bin(ta) });
      }
      still(cu, n.t0);
      if (n.kind) items.push({ t: n.t0, kind: n.kind, km: n.km, line: n.line || null, parts: n.parts || null, bin: bin(n.t0) });
    }
    const sum = k => items.filter(x => (x.kind || 'local') === k).reduce((s, x) => s + x.km, 0), cnt = k => items.filter(x => x.kind === k).length;
    const bins = Array(BN.labels.length).fill(0); items.forEach(x => { bins[x.bin] += x.km; });
    return {
      items, bases, bins, labels: BN.labels, total: items.reduce((s, x) => s + x.km, 0),
      km: { air: sum('air'), rail: sum('rail'), local: sum('local') }, n: { air: cnt('air'), rail: cnt('rail') },
    };
  };

  // ---- 記録のある年 ----------------------------------------------------
  // 年ごとの記録の数 n と、記録のある日 days
  function tally(data) {
    const years = new Map(), add = t => {
      const d = new Date(t), y = d.getFullYear(); if (!years.has(y)) years.set(y, { n: 0, days: new Set() });
      const o = years.get(y); o.n++; o.days.add(d.getMonth() * 31 + d.getDate());
    };
    data.pts.forEach(x => add(x.t)); data.acts.forEach(x => add(x.t0)); data.visits.forEach(x => add(x.t0));
    return years;
  }
  // 選べる年（新しい順）と、最初に選ぶ年。年が明けたばかりで記録が少ない年は避け、記録が十分ある最新の年にする
  TL.years = function (data) {
    const by = tally(data), most = Math.max(...[...by.values()].map(o => o.n));
    const list = [...by].filter(([, { n }]) => n > most * .01 && n > 5).map(([y]) => y).sort((a, b) => b - a);
    const days = y => by.get(y).days.size, full = Math.max(...list.map(days));
    return { list, main: list.find(y => days(y) >= full * .25) };
  };
})(self.TL);
