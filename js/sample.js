// お試し用の架空のデータ（実在の人の記録ではない）。実際のファイルと同じ形で作り、同じ読み込み処理を通す
self.TL = self.TL || {};
TL.sample = function () {
  const now = new Date(), Y = now.getFullYear() - (now.getMonth() === 11 ? 0 : 1), segs = [], csv = ['Timestamp,UTC,Callsign,Position,Altitude,Speed,Direction'];
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, iso = t => new Date(t).toISOString(), geo = p => `geo:${p[0].toFixed(6)},${p[1].toFixed(6)}`;
  const HOME = [35.690, 139.700], at = (m, d, h) => +new Date(Y, m - 1, d, h);
  const path = (t0, t1, pts) => segs.push({ startTime: iso(t0), endTime: iso(t1), timelinePath: pts.map(([t, p]) => ({ point: geo(p), durationMinutesOffsetFromStartTime: String(Math.round((t - t0) / 60000)) })) });
  const visit = (t0, t1, p) => segs.push({ startTime: iso(t0), endTime: iso(t1), visit: { topCandidate: { placeLocation: geo(p) } } });
  const act = (t0, t1, a, b, km, type) => segs.push({ startTime: iso(t0), endTime: iso(t1), activity: { start: geo(a), end: geo(b), distanceMeters: String(Math.round(km * 1000)), topCandidate: { type } } });
  function go(t, a, b, kmh, type) { const d = TL.km(a, b), n = Math.max(2, Math.ceil(d / 4)), dt = d * 1.25 / kmh * 3600e3, q = []; for (let i = 0; i <= n; i++) q.push([t + dt * i / n, [a[0] + (b[0] - a[0]) * i / n + (i && i < n ? (rnd() - .5) * .02 : 0), a[1] + (b[1] - a[1]) * i / n + (i && i < n ? (rnd() - .5) * .02 : 0)]]); path(t, t + dt, q); act(t, t + dt, a, b, d * 1.25, type); return t + dt; }
  function train(t, a, b) { const r = TL.route(a, b), q = [[t, TL.station(a)]]; let u = t + 6 * 60e3; q.push([u, TL.station(a)]); let pv = TL.station(a); for (const [l, i, j] of r.parts) for (let k = i; k !== j;) { k += Math.sign(j - i); const s = TL.LINES[l].st[k].slice(1), d = TL.km(pv, s), n = Math.max(1, Math.round(d / 12)); for (let m = 1; m <= n; m++) q.push([u + d / 215 * 3600e3 * m / n, [pv[0] + (s[0] - pv[0]) * m / n, pv[1] + (s[1] - pv[1]) * m / n]]); u += d / 215 * 3600e3; pv = s; } path(t, u, q); act(t, u, TL.station(a), pv, r.km, 'in train'); return u; }
  const AP = { HND: [35.552, 139.780], CTS: [42.775, 141.692], OKA: [26.196, 127.646], FUK: [33.586, 130.451] };
  function fly(t, a, b, no, log) { const q = TL.arc(AP[a], AP[b], 60), D = TL.km(AP[a], AP[b]), dt = (D / 720 + .4) * 3600e3; if (log) q.forEach((p, i) => { const u = t + dt * i / 60; csv.push(`${Math.round(u / 1000)},${iso(u)},${no},"${p[0].toFixed(5)},${p[1].toFixed(5)}",0,0,0`); }); else path(t, t + dt, [[t, AP[a]], [t + dt, AP[b]]]); act(t, t + dt, AP[a], AP[b], D, 'flying'); return t + dt; }
  // [月, 日, 泊数, 行き方, 行き先の駅・空港, 現地で回る場所…]
  const trips = [[1, 18, 1, 'S', '京都', [35.01, 135.68], [34.89, 135.80]], [2, 11, 1, 'S', '金沢', [36.56, 136.66], [36.80, 136.75]], [3, 7, 1, 'S', '新大阪', [34.69, 135.50], [34.69, 135.83]], [4, 3, 2, 'A', 'FUK', [33.59, 130.41], [33.28, 131.50], [33.24, 131.61]], [5, 3, 2, 'S', '仙台', [38.37, 141.06], [38.25, 140.33]], [6, 13, 1, 'S', '名古屋', [35.18, 136.90], [34.46, 136.73]], [7, 18, 3, 'A', 'CTS', [43.06, 141.35], [43.19, 140.99], [43.34, 142.38], [42.32, 140.97]], [8, 9, 1, 'S', '広島', [34.39, 132.46], [34.30, 132.32]], [9, 19, 1, 'S', '長野', [36.66, 138.19], [36.24, 137.97]], [10, 10, 3, 'A', 'OKA', [26.21, 127.68], [26.69, 127.88]], [11, 14, 1, 'S', '新青森', [40.60, 140.46], [40.47, 140.88]], [12, 26, 2, 'S', '鹿児島中央', [31.59, 130.56], [31.25, 130.64]]];
  const away = new Set(); trips.forEach(x => { for (let i = 0; i <= x[2]; i++) away.add(Math.floor(at(x[0], x[1] + i, 12) / 864e5)); });
  for (let d = at(1, 1, 0); d < at(12, 31, 23); d += 864e5) {
    if (away.has(Math.floor((d + 432e5) / 864e5))) continue; const w = new Date(d).getDay(), wk = w % 6 === 0;
    const o = wk ? [35.3 + rnd() * .7, 139.35 + rnd() * .8] : [35.665, 139.755], t0 = d + (wk ? 10 : 8) * 3600e3; visit(d, t0, HOME);
    if (wk && rnd() < .5) { visit(t0, d + 864e5, HOME); continue; }
    const u = go(t0, HOME, o, wk ? 40 : 28, wk ? 'in passenger vehicle' : 'in subway'), e = d + (wk ? 16 : 19) * 3600e3; visit(u, e, o); visit(go(e, o, HOME, 30, 'in train'), d + 864e5, HOME);
  }
  trips.forEach(([m, d, n, how, to, ...sp], k) => {
    let t = at(m, d, 7); const S = how === 'S', st = S ? '東京' : 'HND', a = S ? TL.station('東京') : AP.HND, z = S ? TL.station(to) : AP[to]; visit(at(m, d, 0), t, HOME); t = go(t, HOME, a, 30, 'in train') + 12 * 60e3;
    t = S ? train(t, st, to) : fly(t + 18e5, 'HND', to, 'DEMO' + (100 + k), true); let p = z; t += 9e5;
    sp.forEach((s, i) => { t = go(t, p, s, 45, 'in passenger vehicle'); const e = i < n ? at(m, d + i + 1, 10) : t + 2 * 3600e3; visit(t, Math.max(t + 36e5, e), s); t = Math.max(t + 36e5, e); p = s; });
    t = Math.max(t, at(m, d + n, 13)); t = go(t, p, z, 45, 'in passenger vehicle') + 9e5; t = S ? train(t, to, st) : fly(t + 18e5, to, 'HND', 'DEMO' + (200 + k), k !== 3); go(t + 9e5, a, HOME, 30, 'in train');
  });
  return { timeline: segs, csv: csv.join('\n') };
};
