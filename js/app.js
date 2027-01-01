// 画面の動き
(function () {
  const $ = id => document.getElementById(id), t = TL.t, S = { files: [], tl: [], fl: [], rides: [], bases: [], off: new Set(), year: null, range: null, bad: false, mv: null, titleTouched: false };
  const say = (el, t, ng) => { el.textContent = t; el.classList.toggle('ng', !!ng); };
  const pickv = n => document.querySelector(`input[name=${n}]:checked`).value, dist = k => TL.num(k * (pickv('unit') === 'mi' ? .621371 : 1)) + ' ' + pickv('unit'), num = TL.num, rest = () => new Promise(r => setTimeout(r, 30));
  const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };

  // ---- 読み込み ----
  function addText(name, text) {
    const x = text.replace(/^\uFEFF/, '').trimStart();
    if (x[0] === '{' || x[0] === '[') { let j; try { j = JSON.parse(x); } catch (e) { throw new Error(t('e_json')); } const d = TL.parseTimeline(j); S.tl.push(d); const n = num(d.pts.length + d.visits.length); return () => t('tlok', n); }
    if (x.startsWith('PK')) throw new Error(t('e_zip'));
    const f = TL.parseFlights(x, name.replace(/\.\w+$/, '')).filter(z => !S.fl.some(y => Math.abs(y.t0 - z.t0) < 6e5)); S.fl.push(...f);
    return () => f.length ? t('flok', f.length) : t('dup');
  }
  function drawFiles() { $('files').replaceChildren(...S.files.map(([n, f, ng]) => el('li', { className: ng ? 'ng' : '' }, el('span', { textContent: n }), el('span', { textContent: f() })))); }
  async function take(files) {
    say($('msg'), t('reading')); await rest();
    for (const f of files) {
      let note, ng = false; try { note = addText(f.name, typeof f.text === 'string' ? f.text : await f.text()); } catch (e) { note = () => e.message; ng = true; }
      S.files.push([f.name, note, ng]); drawFiles();
    }
    if (!S.tl.length) return say($('msg'), S.fl.length ? t('next') : t('need'), !S.fl.length);
    say($('msg'), t('working')); await rest();
    try { analyze(); say($('msg'), ''); } catch (e) { console.error(e); say($('msg'), t('fail', e.message), true); }
  }
  function merged() { const cat = k => S.tl.length === 1 ? S.tl[0][k] : S.tl.flatMap(d => d[k]); return { pts: cat('pts'), acts: cat('acts'), visits: cat('visits') }; }
  function analyze() {
    S.data = merged(); const ys = TL.years(S.data); if (!ys.length) throw new Error(t('e_date'));
    if (!ys.includes(S.year)) S.year = TL.mainYear(S.data);
    S.years = ys; S.det = TL.detect(S.data, S.fl); S.rides = S.det.rides.map(r => ({ ...r })); if (S.range && !hasData(...S.range)) S.range = null; drawPeriod(); setPeriod();
    for (const i of ['s-check', 's-make', 'view']) $(i).hidden = false; TL.demo.end();
  }
  // ---- 期間。年を選ぶか、開始日と終了日で指定する（S.range は [開始日の0時, 終了日の翌日の0時]） ----
  const span = () => S.range || [+new Date(S.year, 0, 1), +new Date(S.year + 1, 0, 1)];
  const iso = x => { const d = new Date(x); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v, i) => String(v).padStart(i ? 2 : 4, 0)).join('-'); };
  const hasData = (a, b) => S.det.track.some(x => x.t >= a && x.t < b) || S.data.acts.some(x => x.t0 >= a && x.t0 < b) || S.data.visits.some(x => x.t1 > a && x.t0 < b) || S.rides.some(x => x.t0 >= a && x.t0 < b);
  function drawPeriod() {
    $('year').replaceChildren(...S.years.map(y => el('option', { value: y, textContent: t('yearv', y), selected: !S.range && y === S.year })), el('option', { value: 'custom', textContent: t('custom'), selected: !!S.range }));
    const [a, b] = span(); $('span').hidden = !S.range; $('d0').value = iso(a); $('d1').value = iso(b - 1); badPeriod('');
    for (const i of ['d0', 'd1']) { $(i).min = S.years[S.years.length - 1] + '-01-01'; $(i).max = S.years[0] + '-12-31'; }
  }
  // 期間が正しくない間は、前の期間のまま動画を作ってしまわないようにボタンを止める
  function badPeriod(m) { S.bad = !!m; say($('msgd'), m, true); $('make').disabled = S.bad || !!S.making; }
  function pickDates() {
    const a = $('d0'), b = $('d1'); stop(); clearDone();
    if (!a.validity.valid || !b.validity.valid) return badPeriod(t('e_range', S.years[S.years.length - 1], S.years[0]));
    const day = (v, n) => { const [y, m, d] = v.split('-').map(Number); return +new Date(y, m - 1, d + n); }, r = [day(a.value, 0), day(b.value, 1)];
    if (r[0] >= r[1]) return badPeriod(t('e_order')); if (!hasData(...r)) return badPeriod(t('e_none'));
    badPeriod(''); S.range = r; setPeriod();
  }
  // 見出しなどに出す期間の名前。1年なら年だけ、月の初めから終わりまでなら日を省く
  function periodName() {
    const [x, y] = span(), a = new Date(x), b = new Date(y - 1), n = new Date(y), Y = a.getFullYear(), same = Y === b.getFullYear(), whole = a.getDate() === 1 && n.getDate() === 1, sm = same && a.getMonth() === b.getMonth();
    if (whole && a.getMonth() === 0 && n.getMonth() === 0) return same ? t('yearv', Y) : t('tospan', t('yearv', Y), t('yearv', b.getFullYear()));
    const f = (d, yr) => t('datev', yr ? d.getFullYear() : 0, d.getMonth(), whole ? 0 : d.getDate()), ja = TL.lang === 'ja';
    return (whole ? sm : sm && a.getDate() === b.getDate()) ? f(a, true) : t('tospan', f(a, ja || !same), f(b, !ja || !same));
  }
  const autoTitle = () => S.range ? t('titlep', periodName()) : t('titlev', S.year);
  function setPeriod() { S.bases = TL.findBases(S.data, S.det.track, ...span()); S.off.clear(); if (!S.titleTouched) $('title').value = autoTitle(); drawBases(); drawRides(); rebuild(); }

  // ---- 組み立てと表示 ----
  function rebuild() {
    const bases = S.bases.filter(b => !S.off.has(b)); S.B = TL.build(S.data, S.det, S.rides, ...span(), bases);
    const B = S.B, cell = (c, n, k, x) => el('div', {}, el('i', { style: 'background:' + c }), n, el('b', { textContent: dist(k) }), x);
    $('sum').replaceChildren(el('div', { className: 'all' }, dist(B.total).split(' ')[0], el('small', { textContent: pickv('unit') })), cell('#59B7E8', t('air'), B.km.air, t('times', B.n.air, 'air')), ...(B.n.rail ? [cell('#0E2233', t('rail'), B.km.rail, t('times', B.n.rail, 'rail'))] : []), cell('#F2A93B', t('local'), B.km.local, ''));
    movie();
  }
  const options = () => ({ format: pickv('format'), seconds: +pickv('sec'), title: $('title').value.trim(), unit: pickv('unit'), labels: { air: t('air'), rail: t('rail'), local: t('local') }, hide: S.off.size < S.bases.length || !S.bases.length });
  function movie() {
    const keep = S.mv ? S.mv.f / S.mv.m.N : 1, m = new TL.Movie(S.B, options()); m.canvas.id = 'cv'; $('stage').replaceChildren(m.canvas);
    S.mv = { m, f: Math.round(keep * (m.N - 1)) }; $('seek').max = m.N - 1; show(S.mv.f); clearDone();
    if (!m.view.japan && m.view.K > 45 && !TL.GEO.detail) S.detail = TL.loadDetail().then(() => { if (S.mv && S.mv.m === m) { stop(); movie(); } }, () => say($('msg2'), t('e_map')));
  }
  const show = f => { S.mv.f = Math.max(0, Math.min(S.mv.m.N - 1, f)); S.mv.m.draw(S.mv.f); $('seek').value = S.mv.f; };
  let playing = 0;
  function stop() { cancelAnimationFrame(playing); playing = 0; $('play').textContent = t('play'); }
  $('play').onclick = () => {
    if (playing) return stop(); const s = S.mv, from = s.f >= s.m.N - 1 ? 0 : s.f, t0 = performance.now(); $('play').textContent = t('pause');
    const step = u => { if (s !== S.mv) return stop(); const f = from + Math.floor(Math.max(0, u - t0) / 1000 * s.m.FPS); show(f); if (f >= s.m.N - 1) return stop(); playing = requestAnimationFrame(step); }; playing = requestAnimationFrame(step);
  };
  $('seek').oninput = e => { stop(); show(+e.target.value); };

  // ---- 拠点 ----
  function drawBases() {
    $('bases').replaceChildren(...S.bases.map((b, i) => { const c = el('input', { type: 'checkbox', checked: !S.off.has(b), id: 'b' + i }); c.onchange = () => { c.checked ? S.off.delete(b) : S.off.add(b); stop(); rebuild(); }; return el('label', { className: 'base' }, c, el('span', { textContent: b.name ? t('around', TL.nm(b.name)) : t('near', b.p[0], b.p[1]) }), el('small', { textContent: b.hours >= 48 ? t('days', Math.round(b.hours / 24)) : t('hours', b.hours) })); }));
    if (!S.bases.length) $('bases').append(el('p', { className: 'note', textContent: t('nobase') }));
  }

  // ---- 乗り物の修正 ----
  function stations(sel) { const s = el('select'); for (const l of TL.LINES) { const g = el('optgroup', { label: TL.nm(l.name) }); for (const [n] of l.st) g.append(el('option', { value: n, textContent: TL.nm(n) })); s.append(g); } if (sel) s.value = sel; return s; }
  const when = x => { const d = new Date(x), [y0, y1] = span(), far = new Date(y0).getFullYear() !== new Date(y1 - 1).getFullYear(); if (TL.lang !== 'ja') return d.toLocaleString('en-GB', { year: far ? 'numeric' : undefined, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); return `${far ? d.getFullYear() + '/' : ''}${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, 0)}`; };
  function changed() { stop(); drawRides(); rebuild(); }
  function drawRides() {
    const [y0, y1] = span(), L = S.rides.filter(r => r.t0 >= y0 && r.t0 < y1).sort((a, b) => a.t0 - b.t0); $('ridecount').textContent = t('count', L.length);
    $('rides').replaceChildren(...L.map(r => {
      const del = el('button', { type: 'button', textContent: t('del') }); del.onclick = () => { S.rides.splice(S.rides.indexOf(r), 1); changed(); };
      const btns = el('div', { className: 'btns' }); let mid;
      if (r.kind === 'rail') {
        const a = stations(r.from), b = stations(r.to); a.setAttribute('aria-label', t('from')); b.setAttribute('aria-label', t('to')); mid = el('div', { className: 'pair' }, a, b);
        const upd = () => { const w = TL.route(a.value, b.value); if (!w) { a.value = r.from; b.value = r.to; return say($('msg2'), t('noline'), true); } say($('msg2'), ''); r.from = a.value; r.to = b.value; r.km = w.km; changed(); }; a.onchange = b.onchange = upd;
        const names = TL.route(r.from, r.to).parts.flatMap(([l, i, j]) => { const o = []; for (let k = i; k !== j; k += Math.sign(j - i)) o.push(TL.LINES[l].st[k][0]); return o; }).slice(1);
        if (names.length) { const sp = el('button', { type: 'button', textContent: t('split') }); sp.onclick = () => { const s = el('select', { ariaLabel: t('change') }, el('option', { value: '', textContent: t('change') }), ...names.map(n => el('option', { value: n, textContent: TL.nm(n) }))); s.onchange = () => { if (!s.value) return; const f = TL.route(r.from, s.value).km / r.km, tm = r.t0 + (r.t1 - r.t0) * f; S.rides.splice(S.rides.indexOf(r), 1, { ...r, to: s.value, t1: tm, km: TL.route(r.from, s.value).km }, { ...r, from: s.value, t0: tm + 1, km: TL.route(s.value, r.to).km }); changed(); }; sp.replaceWith(s); s.focus(); }; btns.append(sp); }
      } else mid = el('div', { textContent: '✈ ' + (r.name || t('plane')) + (r.log ? '' : t('guess')) + ' ' + dist(r.km) });
      btns.append(del); return el('div', { className: 'ride' }, el('time', { textContent: when(r.t0) }), mid, btns);
    }));
  }
  function drawAdd() { for (const [id, v, k] of [['a-from', '東京', 'from'], ['a-to', '新大阪', 'to']]) { const o = $(id), n = stations(o.value || v); n.id = id; n.setAttribute('aria-label', t(k)); o.replaceWith(n); } }
  $('a-k').onchange = e => { $('a-rail').hidden = e.target.value !== 'rail'; $('a-air').hidden = e.target.value !== 'air'; };
  $('add').onsubmit = e => {
    e.preventDefault(); const at = +new Date($('a-t').value), [y0, y1] = span(); if (!(at >= y0 && at < y1)) return say($('msg2'), t('badyear', periodName()), true); let r;
    if ($('a-k').value === 'rail') { const w = TL.route($('a-from').value, $('a-to').value); if (!w) return say($('msg2'), t('noline'), true); r = { kind: 'rail', t0: at, t1: at + w.km / 200 * 3600e3, from: $('a-from').value, to: $('a-to').value, km: w.km }; }
    else { const f = id => TL.AIRPORTS.find(a => a[0] === $(id).value.trim().toUpperCase()), a = f('a-af'), b = f('a-at'); if (!a || !b || a === b) return say($('msg2'), t('badap'), true); const p = a.slice(1), q = b.slice(1), k = TL.km(p, q) * 1.04; r = { kind: 'air', t0: at, t1: at + (k / 750 + .4) * 3600e3, km: k, name: a[0] + ' → ' + b[0], pts: TL.arc(p, q) }; }
    say($('msg2'), ''); S.rides.push(r); changed();
  };

  // ---- 操作 ----
  const own = f => { if (S.sample) { S.tl = []; S.fl = []; S.files = []; S.sample = false; } take(f); };   // 架空のデータと自分のデータを混ぜない
  $('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) own(f); };
  const dz = $('drop'); for (const n of ['dragover', 'dragenter']) dz.addEventListener(n, e => { e.preventDefault(); dz.classList.add('over'); }); dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files.length) own([...e.dataTransfer.files]); });
  $('sample').onclick = () => { S.tl = []; S.fl = []; S.files = []; S.sample = true; const s = TL.sample(); take([{ name: 'sample-timeline.json', text: JSON.stringify(s.timeline) }, { name: 'sample-flights.csv', text: s.csv }]); };
  $('year').onchange = e => { stop(); const c = e.target.value === 'custom'; S.range = c ? span() : null; if (!c) S.year = +e.target.value; drawPeriod(); setPeriod(); };
  $('d0').onchange = $('d1').onchange = pickDates;
  document.querySelectorAll('input[name=format],input[name=sec]').forEach(x => { x.onchange = () => { stop(); movie(); }; });
  document.querySelectorAll('input[name=unit]').forEach(x => { x.onchange = () => { stop(); drawRides(); rebuild(); }; });
  document.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { TL.setLang(b.dataset.lang); redraw(); }; });
  function redraw() { TL.demo.lang(); say($('msg'), ''); say($('msg2'), ''); drawFiles(); drawAdd(); $('play').textContent = t('play'); if (!S.B) return; stop(); if (!S.titleTouched) $('title').value = autoTitle(); drawPeriod(); drawBases(); drawRides(); rebuild(); }
  let tt; $('title').oninput = () => { S.titleTouched = true; clearTimeout(tt); tt = setTimeout(() => { stop(); movie(); }, 350); };

  // ---- 書き出し ----
  let url = null, ac = null; const clearDone = () => { $('done').hidden = true; if (url) { URL.revokeObjectURL(url); url = null; } };
  // 投稿。スマホは共有画面に動画を渡す。PCのSNSは外から動画を渡せないので、保存してから投稿先を開く
  const SITE = 'https://ueda-skydats.github.io/timeline/', phone = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
  function post(file, can) {
    const sheet = can && phone; $('share').hidden = !sheet; $('sns').hidden = sheet; $('postnote').textContent = t(sheet ? 'notesheet' : 'notepc');
    $('ptext').value = t('tag') + '\n' + SITE; $('copy').textContent = t('copy');
    // 文章を一緒に渡すと動画を受け取らないアプリがあるため、動画だけを渡す
    $('share').onclick = () => navigator.share({ files: [file] }).then(() => say($('msg2'), ''), e => { if (e.name !== 'AbortError') say($('msg2'), t('noshare'), true); });
  }
  document.querySelectorAll('[data-sns]').forEach(a => { a.onclick = () => { if (a.dataset.sns === 'x') a.href = 'https://x.com/intent/post?text=' + encodeURIComponent($('ptext').value); $('save').click(); }; });
  $('copy').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText($('ptext').value); } catch (e) { $('ptext').select(); ok = document.execCommand('copy'); } $('copy').textContent = t(ok ? 'copied' : 'nocopy'); };
  $('stop').onclick = () => ac && ac.abort();
  $('make').onclick = async () => {
    stop(); clearDone(); say($('msg2'), ''); S.making = true; $('make').disabled = true; $('prog').hidden = false; ac = new AbortController(); const o = options();
    if (S.detail) await S.detail; let lock = null; try { lock = await navigator.wakeLock.request('screen'); } catch (e) { /* なくても作れる */ }
    try {
      const m = new TL.Movie(S.B, o), r = await TL.exportVideo(m, p => { $('bar').value = p; $('pct').textContent = Math.round(p * 100) + '%'; }, ac.signal), name = `tabiji-${S.range ? span().map((x, i) => iso(x - i).replace(/-/g, '')).join('-') : S.year}-${o.format}-${o.seconds}s.${r.ext}`;
      url = URL.createObjectURL(r.blob); $('save').href = url; $('save').download = name; $('doneinfo').textContent = t('done', m.W, m.H, o.seconds, (r.blob.size / 1048576).toFixed(1)) + (r.ext === 'webm' ? t('webm') : '');
      const file = new File([r.blob], name, { type: r.blob.type }), can = navigator.canShare && navigator.canShare({ files: [file] });
      post(file, can); $('done').hidden = false; TL.countMade(o.format, o.seconds, S.sample);
    } catch (e) { if (e.name === 'AbortError') say($('msg2'), t('stopped')); else { console.error(e); say($('msg2'), t('failv', e.message), true); } }
    finally { S.making = false; $('make').disabled = S.bad; $('prog').hidden = true; $('bar').value = 0; $('pct').textContent = ''; if (lock) lock.release().catch(() => { }); }
  };
  TL.applyLang(); if (/^en-(US|GB)$/i.test(navigator.language || '')) document.querySelector('input[name=unit][value=mi]').checked = true; redraw();
  TL.app = S; TL.ready = TL.loadFonts().then(() => { if (S.mv) movie(); });
})();
