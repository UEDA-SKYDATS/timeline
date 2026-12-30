// ファイルの読み込み。どの形式でも同じ形（点・移動・滞在）にそろえる
self.TL = self.TL || {};
(function (TL) {
  const R = Math.PI / 180;
  // 2点間の距離(km)。p=[緯度,経度]
  TL.km = (p, q) => {
    const a = Math.sin((q[0] - p[0]) * R / 2) ** 2 + Math.cos(p[0] * R) * Math.cos(q[0] * R) * Math.sin((q[1] - p[1]) * R / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
  };
  const ok = p => p && isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 && (p[0] || p[1]) ? p : null;
  // "geo:35.1,136.9" / "35.1°, 136.9°" / {latLng:"…"} / {latitudeE7,…}
  function pos(v) {
    if (!v) return null;
    if (typeof v === 'string') { const m = v.match(/-?\d+(?:\.\d+)?/g); return m && m.length >= 2 ? ok([+m[0], +m[1]]) : null; }
    if (v.latLng) return pos(v.latLng);
    const la = v.latitudeE7 ?? v.latE7, lo = v.longitudeE7 ?? v.lngE7;
    if (la != null) { const w = x => x > 1800000000 ? x - 4294967296 : x; return ok([w(la) / 1e7, w(lo) / 1e7]); }
    return null;
  }
  const ms = s => { const t = typeof s === 'number' ? s : /^\d{12,}$/.test(s) ? +s : Date.parse(s); return isFinite(t) ? t : null; };
  const kind = s => String(s || '').toLowerCase().replace(/_/g, ' ');

  TL.parseTimeline = function (json) {
    const pts = [], acts = [], visits = [];
    const pt = (t, p) => { if (t != null && p) pts.push({ t, p }); };
    const visit = (t0, t1, p) => { if (t0 != null && t1 != null && p) { visits.push({ t0, t1, p }); } };
    const act = (t0, t1, a, b, m, type) => {
      if (t0 == null || t1 == null) return;
      acts.push({ t0, t1, a, b, km: isFinite(m) && m != null ? m / 1000 : a && b ? TL.km(a, b) : 0, type: kind(type) });
    };
    const segs = Array.isArray(json) ? json : json && json.semanticSegments;
    if (segs) {                                              // iPhone / Android の「タイムラインを書き出し」
      for (const s of segs) {
        const t0 = ms(s.startTime), t1 = ms(s.endTime);
        for (const q of s.timelinePath || []) pt(q.time ? ms(q.time) : t0 + 60000 * (+q.durationMinutesOffsetFromStartTime || 0), pos(q.point));
        const c = (s.visit || {}).topCandidate, a = s.activity;
        if (c) visit(t0, t1, pos(c.placeLocation));
        if (a) act(t0, t1, pos(a.start), pos(a.end), a.distanceMeters == null ? null : +a.distanceMeters, (a.topCandidate || {}).type);
      }
    } else if (json && json.timelineObjects) {               // 以前の Google データエクスポート（月ごと）
      for (const o of json.timelineObjects) {
        const s = o.placeVisit || o.activitySegment; if (!s) continue;
        const d = s.duration || {}, t0 = ms(d.startTimestamp ?? d.startTimestampMs), t1 = ms(d.endTimestamp ?? d.endTimestampMs);
        if (o.placeVisit) visit(t0, t1, pos(s.location));
        else {
          act(t0, t1, pos(s.startLocation), pos(s.endLocation), s.distance, s.activityType);
          pt(t0, pos(s.startLocation)); pt(t1, pos(s.endLocation));
          for (const q of (s.simplifiedRawPath || {}).points || []) pt(ms(q.timestamp ?? q.timestampMs), pos(q));
        }
      }
    } else if (json && json.locations) {                     // Records.json
      for (const q of json.locations) pt(ms(q.timestamp ?? q.timestampMs), pos(q));
    } else throw new Error('Googleマップのタイムラインとして読めませんでした');
    if (!pts.length && !acts.length && !visits.length) throw new Error('位置の記録が入っていません');
    return { pts, acts, visits };
  };

  // ---- フライト -------------------------------------------------------
  function csvRows(text) {
    const rows = []; let row = [], c = '', q = false;
    const sep = (text.slice(0, 2000).split('\n')[0].match(/\t/g) || []).length > 1 ? '\t' : ',';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(c); c = ''; }
      else if (ch === '\n' || ch === '\r') { if (c || row.length) { row.push(c); rows.push(row); } row = []; c = ''; }
      else c += ch;
    }
    if (c || row.length) { row.push(c); rows.push(row); }
    return rows;
  }
  // 日時に時差の指定がなければ世界標準時として読む（Flightradar24 の記録と同じ）
  function when(s) {
    s = String(s || '').trim();
    if (/^\d{9,10}(\.\d+)?$/.test(s)) return +s * 1000;
    if (/^\d{12,13}$/.test(s)) return +s;
    s = s.replace(/ ?UTC$/i, 'Z').replace(/^(\d{4})\/(\d+)\/(\d+)/, (_, y, m, d) => `${y}-${m.padStart(2, 0)}-${d.padStart(2, 0)}`).replace(/^(\d{4}-\d\d-\d\d) /, '$1T');
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(s)) s += 'Z';
    const t = Date.parse(s); return isFinite(t) ? t : null;
  }
  function parseCSV(text) {
    const rows = csvRows(text.replace(/^\uFEFF/, ''));
    const h = (rows[0] || []).map(x => x.trim().toLowerCase());
    const col = (...n) => h.findIndex(x => n.includes(x));
    const it = col('timestamp', 'time', 'datetime', 'date_time', 'utc', '時刻', '日時'), ip = col('position', 'latlng', 'coordinates');
    const ia = col('latitude', 'lat', '緯度'), io = col('longitude', 'lon', 'lng', 'long', '経度'), ic = col('callsign', 'flight', 'flight_number', '便名');
    if (it < 0 || (ip < 0 && (ia < 0 || io < 0))) throw new Error('時刻と位置の列が見つかりません（Timestamp と Position、または Latitude / Longitude が必要です）');
    return rows.slice(1).map(r => ({ t: when(r[it]), p: ip >= 0 ? pos(r[ip]) : ok([parseFloat(r[ia]), parseFloat(r[io])]), name: ic >= 0 ? (r[ic] || '').trim() : '' })).filter(x => x.t != null && x.p);
  }
  // XMLパーサーに頼らず必要なタグだけ拾う（巨大な説明文が入っていても速い）
  function parseKML(text) {
    const strip = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').trim();
    const nm = text.match(/<name>([\s\S]*?)<\/name>/), name = nm ? strip(nm[1]) : '';
    const out = [];
    const ll = s => { const a = s.trim().split(/[\s,]+/).map(Number); return ok([a[1], a[0]]); };
    for (const m of text.matchAll(/<gx:Track[\s\S]*?<\/gx:Track>/g)) {
      const w = [...m[0].matchAll(/<when>([\s\S]*?)<\/when>/g)], c = [...m[0].matchAll(/<gx:coord>([\s\S]*?)<\/gx:coord>/g)];
      w.forEach((x, i) => { if (c[i]) out.push({ t: when(x[1]), p: ll(c[i][1]), name }); });
    }
    if (!out.length) for (const m of text.matchAll(/<Placemark[\s\S]*?<\/Placemark>/g)) {
      const w = m[0].match(/<when>([\s\S]*?)<\/when>/), c = m[0].match(/<Point>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/);
      if (w && c) out.push({ t: when(w[1]), p: ll(c[1]), name });
    }
    const r = out.filter(x => x.t != null && x.p);
    if (!r.length) throw new Error('時刻つきの位置が入っていないKMLです');
    return r;
  }
  // 1ファイルに複数の便が入っていても、便名か2時間以上の空きで分ける
  TL.parseFlights = function (text, file) {
    const raw = /<kml|<gx:|<Placemark/i.test(text.slice(0, 5000)) ? parseKML(text) : parseCSV(text);
    const by = new Map(); for (const x of raw) { if (!by.has(x.name)) by.set(x.name, []); by.get(x.name).push(x); }
    const out = [];
    for (const [name, a] of by) {
      a.sort((x, y) => x.t - y.t);
      let cur = [];
      const flush = () => {
        const v = cur.filter((x, i) => !i || TL.km(cur[i - 1].p, x.p) > .02 || i === cur.length - 1);
        let km = 0; for (let i = 1; i < v.length; i++) km += TL.km(v[i - 1].p, v[i].p);
        if (v.length > 1 && km > 30) out.push({ name: name || file || '', t0: v[0].t, t1: v[v.length - 1].t, km, pts: v.map(x => ({ t: x.t, p: x.p })) });
        cur = [];
      };
      for (const x of a) { const l = cur[cur.length - 1], gap = l ? x.t - l.t : 0; if (gap > 12 * 3600e3 || (gap > 2 * 3600e3 && TL.km(x.p, l.p) < 100)) flush(); cur.push(x); }
      flush();
    }
    if (!out.length) throw new Error('フライトの軌跡が見つかりませんでした');
    return out;
  };
})(self.TL);
