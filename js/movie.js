// 動画の1コマずつの描画（響 HIBIKI ライト）
self.TL = self.TL || {};
(function (TL) {
  const C = { navy: '#0E2233', sky: '#59B7E8', amber: '#F2A93B', dull: '#4A6478', sub: '#6E8CA0', mist: '#A8BFCF', line: '#DCE7EE', land: '#E2EDF5' };
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), f = s => Math.round((p >> s & 255) * (1 - t) + (q >> s & 255) * t); return `rgb(${f(16)},${f(8)},${f(0)})`; };
  const COL = { air: C.sky, rail: C.navy, local: C.amber }, WID = { air: 3.6, rail: 6, local: 4.2 }, ALP = { air: .62, rail: 1, local: 1 };
  const NUM = 'Manrope', JP = '"Noto JP Sub","Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif';
  const OUT = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  const LAYOUT = {
    reel: { W: 1080, H: 1920, X: 84, titleY: 250, numY: 396, num: 156, area: [70, 460, 1010, 1560], panels: [[56, 884, 344, 520, 1], [680, 884, 344, 520, .93]], turn: true },
    square: { W: 1080, H: 1080, X: 60, titleY: 104, numY: 248, num: 152, area: [60, 290, 1020, 1010], panels: [[470, 812, 554, 212, 1], [56, 812, 554, 212, .97]], turn: false },
  };
  TL.FORMATS = LAYOUT;

  // ---- 線をなめらかに --------------------------------------------------
  function resample(q, step, min) {
    const d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const L = d[d.length - 1], n = Math.max(min, Math.floor(L / step) + 1), out = []; let j = 0;
    for (let i = 0; i < n; i++) { const u = L * i / (n - 1); while (j < q.length - 2 && d[j + 1] < u) j++; const w = (u - d[j]) / ((d[j + 1] - d[j]) || 1); out.push([q[j][0] + (q[j + 1][0] - q[j][0]) * w, q[j][1] + (q[j + 1][1] - q[j][1]) * w]); }
    return out;
  }
  function gauss(q, step, sig) {
    const r = resample(q, step, 3), n = r.length, R = Math.min(n - 1, Math.floor(3 * sig)), w = []; let s = 0;
    for (let k = -R; k <= R; k++) { const v = Math.exp(-.5 * (k / sig) ** 2); w.push(v); s += v; }
    const at = i => i < 0 ? [2 * r[0][0] - r[-i][0], 2 * r[0][1] - r[-i][1]] : i >= n ? [2 * r[n - 1][0] - r[2 * n - 2 - i][0], 2 * r[n - 1][1] - r[2 * n - 2 - i][1]] : r[i];
    return r.map((_, i) => { let x = 0, y = 0; for (let k = -R; k <= R; k++) { const p = at(i + k); x += p[0] * w[k + R]; y += p[1] * w[k + R]; } return [x / s, y / s]; });
  }
  function relax(q) { let r = resample(q, 3, 4); for (let k = 0; k < 14; k++) r = r.map((p, i) => i && i < r.length - 1 ? [.25 * r[i - 1][0] + .5 * p[0] + .25 * r[i + 1][0], .25 * r[i - 1][1] + .5 * p[1] + .25 * r[i + 1][1]] : p); return r; }

  // ---- 地図の合わせ方：線が見出しとパネルを避けて最大に収まる向き・大きさを探す --------
  function fit(B, lay, hide) {
    const pts = [], ends = [];
    for (const it of B.items) {
      if (it.parts) for (const [l, i, j] of it.parts) for (let k = Math.min(i, j); k <= Math.max(i, j); k++) pts.push(TL.LINES[l].st[k].slice(1));
      else if (it.line) { const s = Math.max(1, Math.floor(it.line.length / 24)); it.line.forEach((p, i) => { if (i % s === 0 || i === it.line.length - 1) pts.push(p); }); ends.push(it.line[0], it.line[it.line.length - 1]); }
    }
    if (!pts.length) pts.push(...(B.bases.length ? B.bases.map(b => b.p) : [[35.7, 139.7]]));
    const lon = [...new Set(pts.map(p => Math.round(p[1])))].sort((a, b) => a - b); let g = lon[0] + 360 - lon[lon.length - 1], mid = (lon[0] + lon[lon.length - 1]) / 2;
    for (let i = 1; i < lon.length; i++) if (lon[i] - lon[i - 1] > g) { g = lon[i] - lon[i - 1]; mid = (lon[i] + lon[i - 1]) / 2 + 180; }
    const wrap = x => ((x - mid + 540) % 360 + 360) % 360 - 180;
    const la = pts.map(p => p[0]), lat0 = (Math.min(...la) + Math.max(...la)) / 2, cs = Math.cos(lat0 * Math.PI / 180);
    const japan = [...ends, ...pts.filter((_, i) => i % 7 === 0 && !ends.length)].every(([a, o]) => a > 24 && a < 45.8 && o > 122.8 && o < 146 && !(a > 34.75 && o < 131) && !(a > 38 && o < 138));
    // 重なる点をまとめて探索を軽くする
    const seen = new Set(), Q = []; const span = Math.max(Math.max(...la) - Math.min(...la), Math.max(...pts.map(p => wrap(p[1]))) - Math.min(...pts.map(p => wrap(p[1]))), .5);
    for (const p of pts) { const x = wrap(p[1]) * cs, y = -(p[0] - lat0), k = Math.round(x / span * 60) + ',' + Math.round(y / span * 60); if (!seen.has(k)) { seen.add(k); Q.push([x, y]); } }
    const [x0, y0, x1, y1] = lay.area, Kmax = hide ? 420 : 1500; let best = null;
    const span360 = 360 - g > 45;                             // 海外を含む広い範囲は北を上にする
    for (let deg = lay.turn && !span360 ? -75 : 0; deg <= (lay.turn && !span360 ? 75 : 0); deg += 5) {
      const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), R = Q.map(([x, y]) => [c * x - s * y, s * x + c * y]);
      const xs = R.map(p => p[0]), ys = R.map(p => p[1]), ax = Math.min(...xs), bx = Math.max(...xs), ay = Math.min(...ys), by = Math.max(...ys);
      const Kf = Math.min((x1 - x0) / Math.max(bx - ax, 1e-6), (y1 - y0) / Math.max(by - ay, 1e-6), Kmax);
      for (const pn of lay.panels) for (let f = 1; f > .3; f -= .04) {
        const K = Kf * f, sc = K * pn[4] * (1 - .22 * Math.abs(deg) / 90); if (best && sc <= best.sc) break;
        const fx = (x1 - x0) - K * (bx - ax), fy = (y1 - y0) - K * (by - ay); let ok = null;
        for (let i = 0; i <= 10 && !ok; i++) for (let j = 0; j <= 10; j++) {
          const u = .5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / 10, v = .5 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) / 10, tx = x0 + fx * u - K * ax, ty = y0 + fy * v - K * ay;
          if (R.every(([x, y]) => { const X = K * x + tx, Y = K * y + ty; return X < pn[0] - 14 || X > pn[0] + pn[2] + 14 || Y < pn[1] - 14 || Y > pn[1] + pn[3] + 14; })) { ok = [tx, ty]; break; }
        }
        if (ok) { best = { sc, K, c, s, tx: ok[0], ty: ok[1], panel: pn, deg }; break; }
      }
    }
    if (!best) { const K = Math.min((x1 - x0) / (span * cs), Kmax) * .8; best = { K, c: 1, s: 0, tx: (x0 + x1) / 2, ty: (y0 + y1) / 2, panel: lay.panels[0], deg: 0 }; }
    const { K, c, s, tx, ty } = best, raw = (a, o) => { const x = o * cs, y = -(a - lat0); return [K * (c * x - s * y) + tx, K * (s * x + c * y) + ty]; };
    const path = L => { let pv = null; return L.map(p => { let o = wrap(p[1]); if (pv != null) while (Math.abs(o - pv) > 180) o += o < pv ? 360 : -360; pv = o; return raw(p[0], o); }); };
    return { ...best, mid, japan, raw, path, wrap, P: p => raw(p[0], wrap(p[1])) };
  }

  TL.Movie = function (B, opt) {
    const lay = LAYOUT[opt.format] || LAYOUT.reel, { W, H } = lay, FPS = 30, long = opt.seconds >= 30;
    const INTRO = long ? 40 : 34, N = opt.seconds * FPS, HOLD = long ? 110 : 85, RUN = N - INTRO - HOLD, NB = B.bins.length;
    const V = fit(B, lay, opt.hide !== false), [GX, GY, GW, GH] = V.panel, reel = lay === LAYOUT.reel;

    // 新幹線は路線の線を1本だけ持ち、通った区間を重ね塗りしない
    const LN = TL.LINES.map(l => { const q = l.st.map(s => V.P(s.slice(1))), cv = gauss(q, 4, 3.2), ix = []; let k = 0; q.forEach((p, i) => { let b = k, d = Infinity; for (let j = k; j < cv.length; j++) { const e = Math.hypot(cv[j][0] - p[0], cv[j][1] - p[1]); if (e < d) { d = e; b = j; } } if (i === q.length - 1) b = cv.length - 1; ix.push(b); k = b; }); return { cv, ix, cov: new Uint8Array(cv.length) }; });
    const pins = new Map(); TL.LINES.forEach((l, li) => l.st.forEach((s, i) => { const k = s[1] + ',' + s[2]; if (!pins.has(k)) pins.set(k, LN[li].cv[LN[li].ix[i]]); }));
    const px = p => pins.get(p[0] + ',' + p[1]) || V.P(p);
    const IT = B.items.map(it => {
      let q = null;
      if (it.parts) { q = []; for (const [l, i, j] of it.parts) { const a = LN[l].ix[i], b = LN[l].ix[j]; q.push(...(a <= b ? LN[l].cv.slice(a, b + 1) : LN[l].cv.slice(b, a + 1).reverse())); } if (q.length < 2) q = [q[0], q[0]]; }
      else if (it.kind === 'air') { q = gauss(V.path(it.line), 6, 2.6); }
      else if (it.line) { const w = V.path(it.line); q = relax(it.line.map((p, i) => pins.get(p[0] + ',' + p[1]) || w[i])); };
      return { ...it, q };
    });

    // ---- 時間割：距離に比例＋短い移動にも最低限。最初と最後はゆっくり ----
    const nm = IT.filter(x => x.q).length, UB = [0], CK = [0], CM = [Array(NB).fill(0)], CR = [], CA = []; let im = 0, r = 0, a_ = 0;
    const lb = Math.min(.3, 45 / Math.max(1, IT.filter(x => x.kind === 'local').length) + .06), per = Math.max(300, B.total / 200);
    for (const x of IT) {
      if (x.q) im++; if (x.kind === 'rail') r++; if (x.kind === 'air') a_++;
      let b = (x.q ? { local: lb, rail: .55, air: 1.3 }[x.kind] : 0) + x.km / per;
      if (x.q) b = b * (1 + 7 * Math.exp(-(im - 1) / 2.2) + 5 * Math.exp(-(nm - im) / 1.6)) + 9 * Math.exp(-(im - 1) / 1.4) * Math.min(1, nm / 30) + 5 * Math.exp(-(nm - im) / 1.2) * Math.min(1, nm / 30);
      UB.push(UB[UB.length - 1] + b); CK.push(CK[CK.length - 1] + x.km); const m = CM[CM.length - 1].slice(); m[x.bin] += x.km; CM.push(m); CR.push(r); CA.push(a_);
    }
    const tot = UB[UB.length - 1] || 1, AT = [];
    { let i = 0; for (let f = 0; f < N; f++) { const u = Math.min(1, Math.max(0, (f - INTRO + 1) / RUN)) * tot; while (i < IT.length - 1 && UB[i + 1] <= u) i++; AT.push(u >= tot ? [IT.length - 1, 1] : [i, (u - UB[i]) / Math.max(1e-12, UB[i + 1] - UB[i])]); } }
    const U = opt.unit === 'mi' ? .621371 : 1, on = f => f >= INTRO && IT.length, KM = f => on(f) ? CK[AT[f][0]] + IT[AT[f][0]].km * AT[f][1] : 0;
    const MV = f => on(f) ? CM[AT[f][0]].map((v, m) => v * (1 - AT[f][1]) + CM[AT[f][0] + 1][m] * AT[f][1]) : CM[0], MO = f => on(f) ? IT[AT[f][0]].bin : -1;
    const MMAX = Math.max(1, ...B.bins), passed = Array(NB).fill(N); for (let f = N - 1; f >= INTRO; f--) { const m = MO(f); for (let i = 0; i < m; i++) passed[i] = f; }
    const val = { km: f => Math.round(KM(f) * U), rail: f => on(f) ? CR[AT[f][0]] : 0, air: f => on(f) ? CA[AT[f][0]] : 0 }, first = {};
    for (const k in val) { first[k] = []; for (let e = 0; e < 8; e++) { let f = 0; if (e) while (f < N && val[k](f) < 10 ** e) f++; first[k].push(f); } }

    // ---- 動かない背景と陸地 ----
    const base = mk(W, H), land = mk(W, H);
    { const g = base.getContext('2d'), l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#FFFFFF'); l.addColorStop(1, '#EFF6FA'); g.fillStyle = l; g.fillRect(0, 0, W, H); }
    { const g = land.getContext('2d'); g.fillStyle = C.land;
      // 日付変更線をまたぐ輪郭は経度をつなげてから描く
      const trace = (Q, R, off, shut) => { let pv = null, o0 = 0; g.beginPath(); for (let i = 0; i < R.length; i += 2) { let o = R[i] / Q; if (pv == null) o0 = o = V.wrap(o) + V.mid; else while (Math.abs(o - pv) > 180) o += o < pv ? 360 : -360; const p = V.raw(R[i + 1] / Q, o - V.mid + off); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pv = o; } if (shut) { if (Math.abs(pv - o0) > 180) for (const o of [pv, o0]) { const p = V.raw(-400, o - V.mid + off); g.lineTo(p[0], p[1]); } g.closePath(); } };
      const fill = (G, k, offs) => { for (const R of G[k] || []) for (const off of offs) { trace(G.q, R, off, true); g.fill(); } }, all = [-360, 0, 360];
      if (V.japan) fill(TL.GEO.japan, 'rings', [0]);
      else {
        const D = V.K > 45 && TL.GEO.detail, G = D || TL.GEO.world; fill(G, 'rings', all); if (!D) fill(TL.GEO.japan, 'rings', all);
        g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; fill(G, 'water', all); g.globalCompositeOperation = 'source-over';
        for (const [k, w, a] of [['state', 1.4, V.K > 11 ? .75 : 0], ['border', V.K > 11 ? 3 : 1.8, 1]]) if (a) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.lineJoin = 'round'; for (const R of G[k]) for (const off of all) { trace(G.q, R, off, false); g.stroke(); } }
      } }
    const LY = { local: mk(W, H), air: mk(W, H), rail: mk(W, H) };
    const poly = (g, q, i = 0, j = q.length) => { if (j - i < 2) return false; g.beginPath(); g.moveTo(q[i][0], q[i][1]); for (let k = i + 1; k < j; k++) g.lineTo(q[k][0], q[k][1]); return true; };
    const pen = (g, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; };
    let nx = 0, last = -1;
    function reset() { nx = 0; for (const k in LY) LY[k].getContext('2d').clearRect(0, 0, W, H); LN.forEach(l => l.cov.fill(0)); }
    function settle(fr) {
      if (fr < last) reset(); last = fr;
      const lim = fr >= INTRO + RUN - 1 ? IT.length : on(fr) ? AT[fr][0] : 0; let rd = false;
      for (; nx < lim; nx++) {
        const x = IT[nx]; if (!x.q) continue;
        if (x.parts) { for (const [l, i, j] of x.parts) LN[l].cov.fill(1, Math.min(LN[l].ix[i], LN[l].ix[j]), Math.max(LN[l].ix[i], LN[l].ix[j]) + 1); rd = true; }
        else { const g = LY[x.kind].getContext('2d'); if (poly(g, x.q)) { pen(g, rgba(COL[x.kind], ALP[x.kind]), WID[x.kind]); g.stroke(); } }
      }
      if (rd) { const g = LY.rail.getContext('2d'); g.clearRect(0, 0, W, H); pen(g, C.navy, WID.rail); for (const l of LN) for (let i = 0; i < l.cov.length; i++) if (l.cov[i]) { let j = i; while (j < l.cov.length && l.cov[j]) j++; if (poly(g, l.cv, i, j)) g.stroke(); i = j; } }
    }

    // ---- 文字 ----
    const wcache = new Map(), tw = (g, s) => { const k = g.font + s; if (!wcache.has(k)) wcache.set(k, g.measureText(s).width); return wcache.get(k); };
    function text(g, s, x, y, size, col, font, w, al = 'l', ls = 0) {
      g.font = `${w} ${size}px ${font}`; g.fillStyle = col; const ch = [...s], tot = ch.reduce((t, c) => t + tw(g, c) + ls * size, -ls * size);
      if (al === 'c') x -= tot / 2; for (const c of ch) { g.fillText(c, x, y); x += tw(g, c) + ls * size; } return tot;
    }
    function roll(g, key, fr, x, y, size, w, ls, al = 'l', comma = false) {
      const n = val[key](fr); g.font = `${w} ${size}px ${NUM}`; g.fillStyle = C.navy; let dw = 0; for (const d of '0123456789') dw = Math.max(dw, tw(g, d)); const D = dw + ls * size, cw = tw(g, ',') + ls * size, cols = [], ga = g.globalAlpha;
      for (let k = 7; k >= 0; k--) { if (k && n < 10 ** k) continue; const a = k ? Math.min(1, (fr - first[key][k] + 1) / 4) : 1; cols.push([D, a, String(Math.floor(n / 10 ** k) % 10)]); if (comma && k && k % 3 === 0) cols.push([cw, a, ',']); }
      const wd = cols.reduce((s, c) => s + c[0], 0); if (al === 'r') x -= wd - ls * size;
      for (const [w_, a, s] of cols) { g.globalAlpha = ga * a; g.fillText(s, x + (s === ',' ? 0 : (w_ - ls * size - tw(g, s)) / 2), y); x += w_; } g.globalAlpha = ga; return wd;
    }
    const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const ap = (f, d, n = 20) => OUT((f - d) / n), dot = (g, x, y, r_) => { g.beginPath(); g.arc(x, y, r_, 0, 6.2832); };

    // ガラスのパネル。別のキャンバスに描いてからまとめて重ねる
    const small = mk(Math.ceil((GW + 80) / 14), Math.ceil((GH + 80) / 14)), pan = mk(GW + 160, GH + 160), shade = mk(GW + 160, GH + 160);
    { const g = shade.getContext('2d'); g.shadowColor = rgba(C.navy, .16); g.shadowBlur = 56; g.shadowOffsetY = 20; g.fillStyle = '#fff'; rr(g, 86, 86, GW - 12, GH - 12, 26); g.fill(); g.shadowColor = 'transparent'; g.globalCompositeOperation = 'destination-out'; rr(g, 80, 80, GW, GH, 28); g.fill(); }
    const kinds = ['air', 'rail', 'local'].filter(k => k !== 'rail' || B.n.rail).map(k => [opt.labels[k], k]), two = kinds.length < 3;   // 新幹線に乗っていなければ行を出さない
    // 正方形は欄が狭いので、長い英語の名前（Shinkansen）は回数と重ならない大きさにする
    let latin = reel ? 27 : 28;
    const fitLatin = g => { if (reel) return; g.font = `800 42px ${NUM}`; const room = 226 - 30 - 12 - Math.max(...['air', 'rail'].map(k => String(B.n[k] || 0).length)) * tw(g, '0'); g.font = `600 28px ${NUM}`; latin = Math.min(28, ...kinds.filter(([l]) => /^[\x20-\x7e]+$/.test(l)).map(([l]) => Math.floor(28 * room / tw(g, l)))); };
    function panel(o, cvs, fr) {
      const a = ap(fr, 18, 26); if (a <= 0) return; const y0 = Math.round(GY + 30 * (1 - a)), s = small.getContext('2d'), g = pan.getContext('2d');
      s.imageSmoothingQuality = 'high'; s.drawImage(cvs, GX - 40, y0 - 40, GW + 80, GH + 80, 0, 0, small.width, small.height);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pan.width, pan.height); g.drawImage(shade, 0, 0); g.translate(80 - GX, 80 - y0);
      g.save(); rr(g, GX, y0, GW, GH, 28); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(small, GX - 40, y0 - 40, GW + 80, GH + 80); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(GX, y0, GW, GH); g.restore();
      const ed = g.createLinearGradient(GX, y0, GX + GW, y0 + GH); ed.addColorStop(0, '#fff'); ed.addColorStop(1, C.line); rr(g, GX + .75, y0 + .75, GW - 1.5, GH - 1.5, 27); g.strokeStyle = ed; g.lineWidth = 1.5; g.stroke();
      let L = GX + (reel ? 30 : 32), R = reel ? GX + GW - 30 : GX + 258;
      fitLatin(g); kinds.forEach(([lab, k], i) => { const b = ap(fr, 22 + i * 4, 22), y = y0 + (reel ? (two ? 86 : 62) + i * (two ? 88 : 68) : (two ? 86 : 63) + i * (two ? 62 : 54)); if (b <= 0) return; g.globalAlpha = b; g.fillStyle = COL[k]; dot(g, L + 7, y - 10, 7.2); g.fill(); /^[\x20-\x7e]+$/.test(lab) ? text(g, lab, L + 30, y, latin, C.navy, NUM, 600) : text(g, lab, L + 30, y, reel ? 28 : 29, C.navy, JP, 500, 'l', .04); if (val[k]) roll(g, k, fr, R, y + 3, 42, 800, -.03, 'r'); g.globalAlpha = 1; });
      g.fillStyle = C.line; if (reel) g.fillRect(L, y0 + 236, R - L, 1.5); else { g.fillRect(GX + 286, y0 + 32, 1.5, GH - 64); L = GX + 316; R = GX + GW - 32; }
      const bot = y0 + GH - (reel ? 70 : 62), m = MO(fr), mv = MV(fr), ls = reel ? 19 : 20;
      // 12本のときを基準に、少なければ太く、多ければ細くする
      const slot = (R - L) / NB, w12 = reel ? 13 : 12, bw = NB === 12 ? w12 : NB < 12 ? Math.min(28, Math.max(w12, slot * .5)) : Math.min(w12, slot * .6), st = NB === 12 ? (R - L - bw) / 11 : slot, x0 = NB === 12 ? L : L + (slot - bw) / 2;
      g.font = `700 ${ls}px ${NUM}`; const lw = Math.max(...B.labels.map(s => tw(g, s))), every = NB === 12 ? 3 : Math.ceil((lw + 6) / st), gap = Math.ceil((lw + 2) / st);
      for (let i = 0; i < NB; i++) {
        const x = x0 + i * st, cur = i === m; g.fillStyle = rgba(C.mist, .28); dot(g, x + bw / 2, bot - 6.5, Math.min(3, bw / 2)); g.fill();
        if (mv[i] > 0) { const h = Math.max(13, (reel ? 168 : 116) * mv[i] / MMAX); rr(g, x, bot - h, bw, h, bw / 2 - .01); g.fillStyle = mix(C.navy, C.mist, ap(fr, passed[i], 12)); g.fill(); }
        if ((cur || i === NB - 1 || i % every === 0 && NB - 1 - i >= gap) && (cur || m < 0 || Math.abs(i - m) >= gap)) text(g, B.labels[i], x + bw / 2, bot + 34, ls, cur ? C.navy : C.sub, NUM, 700, 'c');
      }
      o.globalAlpha = a; o.drawImage(pan, GX - 80, y0 - 80); o.globalAlpha = 1;
    }

    const title = [...(opt.title || '')], cvs = mk(W, H), o = cvs.getContext('2d', { alpha: false });
    function draw(fr) {
      fr = Math.max(0, Math.min(N - 1, Math.floor(fr))); settle(fr); const done = fr >= INTRO + RUN;
      o.globalAlpha = 1; o.drawImage(base, 0, 0);
      { const a = ap(fr, 0, 34), z = 1.05 - .05 * a, w = W * z, h = H * z; o.globalAlpha = a; o.drawImage(land, (W - w) / 2, (H - h) / 2, w, h); o.globalAlpha = 1; }
      const [ci, cu] = AT[fr], now = IT[ci];
      for (const k of ['local', 'air', 'rail']) { o.drawImage(LY[k], 0, 0); if (on(fr) && !done && now.q && now.kind === k && poly(o, now.q, 0, Math.max(2, Math.round(cu * (now.q.length - 1)) + 1))) { pen(o, rgba(COL[k], ALP[k]), WID[k]); o.stroke(); } }
      if (on(fr)) {
        for (let g = 0; g < 6; g++) {                          // 直前の数コマでたどった道を光らせる
          const f1 = fr - g, f0 = f1 - 1; if (f0 >= INTRO + RUN - 1 || f1 < INTRO) continue;
          const [i0, u0] = f0 >= INTRO ? AT[f0] : [0, 0], [i1, u1] = AT[Math.min(f1, INTRO + RUN - 1)], al = .85 * (1 - g / 6) ** 1.6;
          for (let i = i0; i <= i1; i++) { const x = IT[i]; if (!x.q) continue; const n = x.q.length - 1, a = Math.floor((i === i0 ? u0 : 0) * n), b = Math.ceil((i === i1 ? u1 : 1) * n); if (b > a && poly(o, x.q, a, b + 1)) { pen(o, rgba(x.kind === 'local' ? C.amber : C.sky, al), WID[x.kind] + 3); o.stroke(); } }
        }
        const lf = Math.min(fr, INTRO + RUN - 1); let hp = null;
        for (let i = AT[lf][0]; i >= 0 && !hp; i--) if (IT[i].q) hp = IT[i].q[Math.round((i === AT[lf][0] ? AT[lf][1] : 1) * (IT[i].q.length - 1))];
        if (!hp) { const f = IT.find(x => x.q); hp = f && f.q[0]; }
        const fo = done ? 1 - ap(fr, INTRO + RUN + 6, 24) : 1;  // 最後は点を消し、いまいる場所を残さない
        if (hp && fo > 0) { o.fillStyle = rgba(C.sky, .22 * fo); dot(o, hp[0], hp[1], 19); o.fill(); o.fillStyle = `rgba(255,255,255,${fo})`; dot(o, hp[0], hp[1], 8); o.fill(); pen(o, rgba(C.navy, fo), 3.6); o.stroke(); }
      }
      let x = lay.X; const chf = (ch, sz) => /[\x20-\x7e]/.test(ch) ? `700 ${sz}px ${NUM}` : `500 ${sz}px ${JP}`, tl = title.reduce((s, ch) => { o.font = chf(ch, 34); return s + tw(o, ch) + 4; }, 0), fitw = Math.min(1, (W - lay.X * 2) / Math.max(tl, 1));
      title.forEach((ch, i) => { const lat = /[\x20-\x7e]/.test(ch), sz = (lat ? 34 : 32) * fitw, a = ap(fr, 5 + i * Math.min(2, 14 / title.length), 22); o.font = lat ? `700 ${sz}px ${NUM}` : `500 ${sz}px ${JP}`; const w = tw(o, ch); if (a > 0) { o.globalAlpha = a; o.fillStyle = C.dull; o.fillText(ch, x, lay.titleY + 18 * (1 - a)); o.globalAlpha = 1; } x += w + (lat ? 1.5 : 4) + (lat && title[i + 1] && !/[\x20-\x7e]/.test(title[i + 1]) ? 5 : 0); });
      const a = ap(fr, 14, 24); if (a > 0) { o.globalAlpha = a; const y = lay.numY + 26 * (1 - a), w = roll(o, 'km', fr, lay.X - 7, y, lay.num, 800, -.055, 'l', true); text(o, opt.unit === 'mi' ? 'mi' : 'km', lay.X - 7 + w + 16, y, 39, C.sub, NUM, 600); o.globalAlpha = 1; }
      panel(o, cvs, fr); return cvs;
    }
    return { W, H, N, FPS, INTRO, RUN, canvas: cvs, draw, view: V, KM, val, MV };
  };
  // 狭い範囲を大きく映すときだけ、細かい地図を読み込む
  let dl = null; TL.loadDetail = () => dl || (dl = new Promise((ok, ng) => { const e = document.createElement('script'); e.src = 'data/geo-detail.js'; e.onload = ok; e.onerror = () => { dl = null; ng(new Error('map')); }; document.head.append(e); }));
  TL.loadFonts = () => Promise.all([`600 40px ${NUM}`, `700 40px ${NUM}`, `800 40px ${NUM}`].map(f => document.fonts.load(f, '0123')).concat(document.fonts.load('500 32px "Noto JP Sub"', '年の旅路空路新幹線'))).catch(() => { });
})(self.TL);
