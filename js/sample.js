// お試し用の架空のデータ（実在の人の記録ではない）。実際のファイルと同じ形で作り、同じ読み込み処理を通す
self.TL = self.TL || {};
TL.sample = function () {
  const { km, MIN, HOUR, DAY } = TL, now = new Date(), Y = now.getFullYear() - (now.getMonth() === 11 ? 0 : 1);
  const segs = [], csv = ['Timestamp,UTC,Callsign,Position,Altitude,Speed,Direction'];
  const iso = t => new Date(t).toISOString(), geo = p => `geo:${p[0].toFixed(6)},${p[1].toFixed(6)}`, at = (m, d, h) => +new Date(Y, m - 1, d, h);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;   // 毎回同じになる乱数

  // ---- タイムラインの1件 ----
  const seg = (t0, t1, o) => segs.push({ startTime: iso(t0), endTime: iso(t1), ...o });
  const path = (t0, t1, pts) => seg(t0, t1, { timelinePath: pts.map(([t, p]) => ({ point: geo(p), durationMinutesOffsetFromStartTime: String(Math.round((t - t0) / MIN)) })) });
  const visit = (t0, t1, p) => seg(t0, t1, { visit: { topCandidate: { placeLocation: geo(p) } } });
  const act = (t0, t1, a, b, d, type) => seg(t0, t1, { activity: { start: geo(a), end: geo(b), distanceMeters: String(Math.round(d * 1000)), topCandidate: { type } } });

  // ---- 移動。着いた時刻を返す ----
  function go(t, a, b, kmh, type) {
    const d = km(a, b), n = Math.max(2, Math.ceil(d / 4)), dt = d * 1.25 / kmh * HOUR, q = [];
    for (let i = 0; i <= n; i++) q.push([t + dt * i / n, [0, 1].map(k => a[k] + (b[k] - a[k]) * i / n + (i && i < n ? (rnd() - .5) * .02 : 0))]);
    path(t, t + dt, q); act(t, t + dt, a, b, d * 1.25, type); return t + dt;
  }
  function train(t, a, b) {
    const r = TL.route(a, b), A = TL.station(a), q = [[t, A]]; let u = t + 6 * MIN, prev = A; q.push([u, A]);
    for (const [, ...s] of TL.stops(r.parts).slice(1)) {
      const d = km(prev, s), n = Math.max(1, Math.round(d / 12));
      for (let m = 1; m <= n; m++) q.push([u + d / 215 * HOUR * m / n, [0, 1].map(k => prev[k] + (s[k] - prev[k]) * m / n)]);
      u += d / 215 * HOUR; prev = s;
    }
    path(t, u, q); act(t, u, A, prev, r.km, 'in train'); return u;
  }
  const AP = { HND: [35.552, 139.780], CTS: [42.775, 141.692], OKA: [26.196, 127.646], FUK: [33.586, 130.451] };
  // log ならフライトのCSVに、そうでなければタイムラインだけに残す
  function fly(t, a, b, no, log) {
    const A = AP[a], B = AP[b], d = km(A, B), dt = (d / 720 + .4) * HOUR;
    if (log) TL.arc(A, B, 60).forEach((p, i) => { const u = t + dt * i / 60; csv.push(`${Math.round(u / 1000)},${iso(u)},${no},"${p[0].toFixed(5)},${p[1].toFixed(5)}",0,0,0`); });
    else path(t, t + dt, [[t, A], [t + dt, B]]);
    act(t, t + dt, A, B, d, 'flying'); return t + dt;
  }

  // [月, 日, 泊数, 行き方, 行き先の駅・空港, 現地で回る場所…]
  const trips = [
    [1, 18, 1, 'S', '京都', [35.01, 135.68], [34.89, 135.80]],
    [2, 11, 1, 'S', '金沢', [36.56, 136.66], [36.80, 136.75]],
    [3, 7, 1, 'S', '新大阪', [34.69, 135.50], [34.69, 135.83]],
    [4, 3, 2, 'A', 'FUK', [33.59, 130.41], [33.28, 131.50], [33.24, 131.61]],
    [5, 3, 2, 'S', '仙台', [38.37, 141.06], [38.25, 140.33]],
    [6, 13, 1, 'S', '名古屋', [35.18, 136.90], [34.46, 136.73]],
    [7, 18, 3, 'A', 'CTS', [43.06, 141.35], [43.19, 140.99], [43.34, 142.38], [42.32, 140.97]],
    [8, 9, 1, 'S', '広島', [34.39, 132.46], [34.30, 132.32]],
    [9, 19, 1, 'S', '長野', [36.66, 138.19], [36.24, 137.97]],
    [10, 10, 3, 'A', 'OKA', [26.21, 127.68], [26.69, 127.88]],
    [11, 14, 1, 'S', '新青森', [40.60, 140.46], [40.47, 140.88]],
    [12, 26, 2, 'S', '鹿児島中央', [31.59, 130.56], [31.25, 130.64]],
  ];

  // ---- 旅行のない日：平日は通勤、休みは近場へ出かけるか家にいる ----
  const HOME = [35.690, 139.700], away = new Set(); trips.forEach(([m, d, n]) => { for (let i = 0; i <= n; i++) away.add(Math.floor(at(m, d + i, 12) / DAY)); });
  for (let d = at(1, 1, 0); d < at(12, 31, 23); d += DAY) {
    if (away.has(Math.floor((d + DAY / 2) / DAY))) continue;
    const off = new Date(d).getDay() % 6 === 0, to = off ? [35.3 + rnd() * .7, 139.35 + rnd() * .8] : [35.665, 139.755], out = d + (off ? 10 : 8) * HOUR, back = d + (off ? 16 : 19) * HOUR;
    visit(d, out, HOME);
    if (off && rnd() < .5) { visit(out, d + DAY, HOME); continue; }
    visit(go(out, HOME, to, off ? 40 : 28, off ? 'in passenger vehicle' : 'in subway'), back, to);
    visit(go(back, to, HOME, 30, 'in train'), d + DAY, HOME);
  }
  // ---- 旅行 ----
  trips.forEach(([m, d, nights, how, to, ...spots], k) => {
    const rail = how === 'S', a = rail ? TL.station('東京') : AP.HND, z = rail ? TL.station(to) : AP[to]; let t = at(m, d, 7), p = z;
    visit(at(m, d, 0), t, HOME); t = go(t, HOME, a, 30, 'in train') + 12 * MIN;
    t = rail ? train(t, '東京', to) : fly(t + 30 * MIN, 'HND', to, 'DEMO' + (100 + k), true); t += 15 * MIN;
    spots.forEach((s, i) => {
      t = go(t, p, s, 45, 'in passenger vehicle');
      const end = Math.max(t + HOUR, i < nights ? at(m, d + i + 1, 10) : t + 2 * HOUR); visit(t, end, s); t = end; p = s;
    });
    t = go(Math.max(t, at(m, d + nights, 13)), p, z, 45, 'in passenger vehicle') + 15 * MIN;
    t = rail ? train(t, to, '東京') : fly(t + 30 * MIN, to, 'HND', 'DEMO' + (200 + k), k !== 3);   // 1便だけ、フライトの記録がない例にする
    go(t + 15 * MIN, a, HOME, 30, 'in train');
  });
  return { timeline: segs, csv: csv.join('\n') };
};
