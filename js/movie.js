// 動画の時間割と、1コマずつの描画
self.TL = self.TL || {};
(function (TL) {
  const { C, NUM, JP, rgba, ease, canvas, pen, dot, poly, typesetter } = TL.paint, { gauss, relax } = TL.smooth;
  const COL = TL.COLORS, WIDTH = { air: 3.6, rail: 6, local: 4.2 }, ALPHA = { air: .62, rail: 1, local: 1 }, FPS = 30;

  // area は地図を収める範囲、panels はパネルの置き場所の候補 [x, y, 幅, 高さ, 優先度]
  const LAYOUT = {
    reel: { W: 1080, H: 1920, X: 84, titleY: 250, numY: 396, num: 156, area: [70, 460, 1010, 1560], panels: [[56, 884, 344, 520, 1], [680, 884, 344, 520, .93]], turn: true },
    square: { W: 1080, H: 1080, X: 60, titleY: 104, numY: 248, num: 152, area: [60, 290, 1020, 1010], panels: [[470, 812, 554, 212, 1], [56, 812, 554, 212, .97]], turn: false },
  };

  // ---- 新幹線の線路。1本だけ持ち、通った区間を重ね塗りしない ----
  // cv=なめらかにした線、ix=駅が線の何番目か、cov=通ったところ
  function railways(V) {
    const lines = TL.LINES.map(l => {
      const q = l.st.map(s => V.P(s.slice(1))), cv = gauss(q, 4, 3.2), ix = []; let from = 0;
      q.forEach((p, i) => {
        let near = from, d = Infinity;
        for (let j = from; j < cv.length; j++) { const e = Math.hypot(cv[j][0] - p[0], cv[j][1] - p[1]); if (e < d) { d = e; near = j; } }
        from = i === q.length - 1 ? cv.length - 1 : near; ix.push(from);
      });
      return { cv, ix, cov: new Uint8Array(cv.length) };
    });
    // 駅と同じ場所の点は、なめらかにした線の上に置く
    const pins = new Map(), key = (la, lo) => la + ',' + lo;
    TL.LINES.forEach((l, n) => l.st.forEach(([, la, lo], i) => { const k = key(la, lo); if (!pins.has(k)) pins.set(k, lines[n].cv[lines[n].ix[i]]); }));
    return { lines, pin: p => pins.get(key(p[0], p[1])) };
  }
  // 移動を画面上の線にする。点が動かない移動は null
  function shape(it, V, rail) {
    if (it.parts) {
      const q = it.parts.flatMap(([l, i, j]) => {
        const { cv, ix } = rail.lines[l], a = ix[i], b = ix[j];
        return a <= b ? cv.slice(a, b + 1) : cv.slice(b, a + 1).reverse();
      });
      return q.length < 2 ? [q[0], q[0]] : q;
    }
    if (!it.line) return null;
    const q = V.path(it.line);
    return it.kind === 'air' ? gauss(q, 6, 2.6) : relax(it.line.map((p, i) => rail.pin(p) || q[i]));
  }

  // ---- 時間割：距離に比例＋短い移動にも最低限。最初と最後はゆっくり ----
  // INTRO コマの前置き → RUN コマで全部の移動 → 残りは止まった画面
  function schedule(B, items, seconds, unit) {
    const long = seconds >= 30, N = seconds * FPS, INTRO = long ? 40 : 34, RUN = N - INTRO - (long ? 110 : 85), END = INTRO + RUN;
    const last = a => a[a.length - 1], moves = items.filter(x => x.q).length, NB = B.bins.length;
    const least = { local: Math.min(.3, 45 / Math.max(1, items.filter(x => x.kind === 'local').length) + .06), rail: .55, air: 1.3 };
    const per = Math.max(300, B.total / 200), many = Math.min(1, moves / 30);
    // それぞれの移動の前までの合計。time=配分、kms=距離、binKm=グラフの棒ごとの距離
    const time = [0], kms = [0], binKm = [Array(NB).fill(0)], rides = { rail: [], air: [] }, done = { rail: 0, air: 0 }; let nth = 0;
    for (const x of items) {
      let t = (x.q ? least[x.kind] : 0) + x.km / per;
      if (x.q) {
        const a = nth++, z = moves - nth;                      // 最初から・最後から何番目か
        t = t * (1 + 7 * Math.exp(-a / 2.2) + 5 * Math.exp(-z / 1.6)) + 9 * Math.exp(-a / 1.4) * many + 5 * Math.exp(-z / 1.2) * many;
      }
      if (x.kind in done) done[x.kind]++;
      const m = last(binKm).slice(); m[x.bin] += x.km;
      time.push(last(time) + t); kms.push(last(kms) + x.km); binKm.push(m); rides.rail.push(done.rail); rides.air.push(done.air);
    }
    // コマごとの [何番目の移動か, その中の進み具合 0〜1]
    const total = last(time) || 1, at = []; let i = 0;
    for (let f = 0; f < N; f++) {
      const u = Math.min(1, Math.max(0, (f - INTRO + 1) / RUN)) * total; while (i < items.length - 1 && time[i + 1] <= u) i++;
      at.push(u >= total ? [items.length - 1, 1] : [i, (u - time[i]) / Math.max(1e-12, time[i + 1] - time[i])]);
    }
    const on = f => f >= INTRO && items.length > 0, scale = unit === 'mi' ? TL.MILE : 1;
    const km = f => on(f) ? kms[at[f][0]] + items[at[f][0]].km * at[f][1] : 0;
    const bin = f => on(f) ? items[at[f][0]].bin : -1;
    const bins = f => { if (!on(f)) return binKm[0]; const [i, u] = at[f]; return binKm[i].map((v, m) => v * (1 - u) + binKm[i + 1][m] * u); };
    // 棒ごとに、点が次の棒へ移ったコマ
    const passed = Array(NB).fill(N); for (let f = N - 1; f >= INTRO; f--) passed.fill(f, 0, Math.max(0, bin(f)));
    // 増えていく数字。first[k] は k+1 桁になったコマ
    const counter = value => {
      const first = [0]; for (let k = 1; k < 8; k++) { let f = first[k - 1]; while (f < N && value(f) < 10 ** k) f++; first.push(f); }
      return { at: value, first };
    };
    const rideCount = k => counter(f => on(f) ? rides[k][at[f][0]] : 0);
    return { N, INTRO, END, at, on, bin, bins, passed, distance: counter(f => Math.round(km(f) * scale)), count: { rail: rideCount('rail'), air: rideCount('air') } };
  }

  // ---- 通り終えた道。コマが進むたびに描き足し、戻ったら最初から描き直す ----
  function trails(items, rail, plan, W, H) {
    const layers = { local: canvas(W, H), air: canvas(W, H), rail: canvas(W, H) }; let next = 0, prev = -1;
    const clear = k => { const g = layers[k].getContext('2d'); g.clearRect(0, 0, W, H); return g; };
    function drawRail() {
      const g = clear('rail'); pen(g, COL.rail, WIDTH.rail);
      for (const { cv, cov } of rail.lines) for (let i = 0; i < cov.length; i++) {
        if (!cov[i]) continue;
        let j = i; while (j < cov.length && cov[j]) j++;
        if (poly(g, cv, i, j)) g.stroke(); i = j;
      }
    }
    function update(fr) {
      if (fr < prev) { next = 0; Object.keys(layers).forEach(clear); rail.lines.forEach(l => l.cov.fill(0)); }
      prev = fr;
      const until = fr >= plan.END - 1 ? items.length : plan.on(fr) ? plan.at[fr][0] : 0; let rode = false;
      for (; next < until; next++) {
        const x = items[next]; if (!x.q) continue;
        if (x.parts) {
          for (const [l, i, j] of x.parts) { const { ix, cov } = rail.lines[l]; cov.fill(1, Math.min(ix[i], ix[j]), Math.max(ix[i], ix[j]) + 1); }
          rode = true;
        } else { const g = layers[x.kind].getContext('2d'); if (poly(g, x.q)) strokeTrail(g, x.kind); }
      }
      if (rode) drawRail();
    }
    return { layers, update };
  }
  function strokeTrail(g, kind) { pen(g, rgba(COL[kind], ALPHA[kind]), WIDTH[kind]); g.stroke(); }

  function drawBase(W, H) {
    const c = canvas(W, H), g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, H);
    l.addColorStop(0, '#FFFFFF'); l.addColorStop(1, '#EFF6FA'); g.fillStyle = l; g.fillRect(0, 0, W, H); return c;
  }

  // B は TL.build の結果。opt = {format, seconds, title, unit, labels, hide}
  TL.Movie = function (B, opt) {
    const lay = LAYOUT[opt.format], { W, H } = lay, V = TL.fit(B, lay, opt.hide), rail = railways(V);
    const items = B.items.map(it => ({ ...it, q: shape(it, V, rail) })), plan = schedule(B, items, opt.seconds, opt.unit), { N, INTRO, END, at, on } = plan;
    const base = drawBase(W, H), land = TL.drawLand(V, W, H), trail = trails(items, rail, plan, W, H), ts = typesetter();
    const panel = TL.createPanel(B, opt, V.panel, plan, ts), title = [...opt.title], out = canvas(W, H), o = out.getContext('2d', { alpha: false });

    function drawMap(fr) {
      const a = ease(fr, 0, 34), z = 1.05 - .05 * a, w = W * z, h = H * z;
      o.globalAlpha = 1; o.drawImage(base, 0, 0);
      o.globalAlpha = a; o.drawImage(land, (W - w) / 2, (H - h) / 2, w, h); o.globalAlpha = 1;
    }
    function drawTrails(fr) {
      const [i, u] = at[fr], now = items[i], moving = on(fr) && fr < END && now.q;
      for (const k of ['local', 'air', 'rail']) {
        o.drawImage(trail.layers[k], 0, 0);
        if (moving && now.kind === k && poly(o, now.q, 0, Math.max(2, Math.round(u * (now.q.length - 1)) + 1))) strokeTrail(o, k);
      }
    }
    // 直前の数コマでたどった道を光らせる
    function drawGlow(fr) {
      for (let g = 0; g < 6; g++) {
        const f1 = fr - g, f0 = f1 - 1; if (f0 >= END - 1 || f1 < INTRO) continue;
        const [i0, u0] = f0 >= INTRO ? at[f0] : [0, 0], [i1, u1] = at[Math.min(f1, END - 1)], alpha = .85 * (1 - g / 6) ** 1.6;
        for (let i = i0; i <= i1; i++) {
          const { q, kind } = items[i]; if (!q) continue;
          const n = q.length - 1, a = Math.floor((i === i0 ? u0 : 0) * n), b = Math.ceil((i === i1 ? u1 : 1) * n);
          if (b > a && poly(o, q, a, b + 1)) { pen(o, rgba(kind === 'local' ? C.amber : C.sky, alpha), WIDTH[kind] + 3); o.stroke(); }
        }
      }
    }
    // いまいる点。動かない移動の間は、直前の線の終わりに置く
    function position(fr) {
      const [now, u] = at[Math.min(fr, END - 1)];
      for (let i = now; i >= 0; i--) { const { q } = items[i]; if (q) return q[Math.round((i === now ? u : 1) * (q.length - 1))]; }
      const first = items.find(x => x.q); return first && first.q[0];
    }
    function drawDot(fr) {
      const p = position(fr), a = fr >= END ? 1 - ease(fr, END + 6, 24) : 1;   // 最後は点を消し、いまいる場所を残さない
      if (!p || a <= 0) return;
      o.fillStyle = rgba(C.sky, .22 * a); dot(o, p[0], p[1], 19); o.fill();
      o.fillStyle = `rgba(255,255,255,${a})`; dot(o, p[0], p[1], 8); o.fill(); pen(o, rgba(C.navy, a), 3.6); o.stroke();
    }
    // 見出し。1文字ずつ出し、長ければ幅に収まるまで小さくする
    function drawTitle(fr) {
      const font = (latin, size) => latin ? `700 ${size}px ${NUM}` : `500 ${size}px ${JP}`;
      const full = title.reduce((s, ch) => { o.font = font(TL.isLatin(ch), 34); return s + ts.width(o, ch) + 4; }, 0), fit = Math.min(1, (W - lay.X * 2) / Math.max(full, 1));
      let x = lay.X;
      title.forEach((ch, i) => {
        const latin = TL.isLatin(ch), next = title[i + 1], a = ease(fr, 5 + i * Math.min(2, 14 / title.length), 22);
        o.font = font(latin, (latin ? 34 : 32) * fit); const w = ts.width(o, ch);
        if (a > 0) { o.globalAlpha = a; o.fillStyle = C.dull; o.fillText(ch, x, lay.titleY + 18 * (1 - a)); o.globalAlpha = 1; }
        x += w + (latin ? 1.5 : 4) + (latin && next && !TL.isLatin(next) ? 5 : 0);
      });
    }
    function drawDistance(fr) {
      const a = ease(fr, 14, 24), x = lay.X - 7, y = lay.numY + 26 * (1 - a); if (a <= 0) return;
      o.globalAlpha = a; const w = ts.number(o, plan.distance, fr, x, y, { size: lay.num, ls: -.055, comma: true });
      ts.text(o, opt.unit, x + w + 16, y, { size: 39, col: C.sub, font: NUM, weight: 600 }); o.globalAlpha = 1;
    }

    function draw(fr) {
      fr = Math.max(0, Math.min(N - 1, Math.floor(fr))); trail.update(fr);
      drawMap(fr); drawTrails(fr); if (on(fr)) { drawGlow(fr); drawDot(fr); }
      drawTitle(fr); drawDistance(fr); panel(o, fr); return out;
    }
    return { W, H, N, FPS, canvas: out, draw, view: V };
  };
})(self.TL);
