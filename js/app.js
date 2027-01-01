// 画面の動き
(function () {
  const $ = id => document.getElementById(id), all = q => document.querySelectorAll(q), { t, num, HOUR } = TL;
  // tl・fl=読み込んだ記録、rides=直せる乗り物の一覧、bases=長くいた場所、off=ぼかさない場所、mv=表示中の動画 {m, f}
  const S = { files: [], tl: [], fl: [], rides: [], bases: [], off: new Set(), year: null, range: null, bad: false, mv: null, titleTouched: false };
  const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  const option = (value, textContent, selected = false) => el('option', { value, textContent, selected });
  const say = (id, text, ng) => { $(id).textContent = text; $(id).classList.toggle('ng', !!ng); };
  const note = (text, ng) => say('msg2', text, ng);
  const picked = name => document.querySelector(`input[name=${name}]:checked`).value;
  const dist = km => num(km * (picked('unit') === 'mi' ? TL.MILE : 1));
  const rest = () => new Promise(r => setTimeout(r, 30));

  // ---- 読み込み ----
  // 中身から形式を見分けて S に足す。返り値は一覧に出す説明（言語を切り替えたら作り直す）
  function addText(name, text) {
    const x = text.replace(/^\uFEFF/, '').trimStart();
    if (x[0] === '{' || x[0] === '[') {
      let json; try { json = JSON.parse(x); } catch (e) { throw new Error(t('e_json')); }
      const d = TL.parseTimeline(json), n = num(d.pts.length + d.visits.length); S.tl.push(d);
      return () => t('tlok', n);
    }
    if (x.startsWith('PK')) throw new Error(t('e_zip'));
    const f = TL.parseFlights(x, name.replace(/\.\w+$/, '')).filter(z => !S.fl.some(y => Math.abs(y.t0 - z.t0) < 6e5)); S.fl.push(...f);
    return () => f.length ? t('flok', f.length) : t('dup');
  }
  function drawFiles() {
    $('files').replaceChildren(...S.files.map(({ name, info, ng }) => el('li', { className: ng ? 'ng' : '' }, el('span', { textContent: name }), el('span', { textContent: info() }))));
  }
  // files は {name, text}。text は文字列か、ファイルの text()
  async function take(files) {
    say('msg', t('reading')); await rest();
    for (const f of files) {
      let info, ng = false;
      try { info = addText(f.name, typeof f.text === 'string' ? f.text : await f.text()); } catch (e) { info = () => e.message; ng = true; }
      S.files.push({ name: f.name, info, ng }); drawFiles();
    }
    if (!S.tl.length) return say('msg', S.fl.length ? t('next') : t('need'), !S.fl.length);
    say('msg', t('working')); await rest();
    try { analyze(); say('msg', ''); } catch (e) { console.error(e); say('msg', t('fail', e.message), true); }
  }
  function merged() {
    if (S.tl.length === 1) return S.tl[0];
    const cat = k => S.tl.flatMap(d => d[k]); return { pts: cat('pts'), acts: cat('acts'), visits: cat('visits') };
  }
  function analyze() {
    S.data = merged(); const { list, main } = TL.years(S.data); if (!list.length) throw new Error(t('e_date'));
    S.years = list; if (!list.includes(S.year)) S.year = main;
    S.det = TL.detect(S.data, S.fl); S.rides = S.det.rides.map(r => ({ ...r }));
    if (S.range && !hasData(...S.range)) S.range = null;
    drawPeriod(); setPeriod();
    for (const id of ['s-check', 's-make', 'view']) $(id).hidden = false;
    TL.demo.end();
  }

  // ---- 期間。年を選ぶか、開始日と終了日で指定する（S.range は [開始日の0時, 終了日の翌日の0時]） ----
  const span = () => S.range || [+new Date(S.year, 0, 1), +new Date(S.year + 1, 0, 1)];
  const iso = x => { const d = new Date(x); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v, i) => String(v).padStart(i ? 2 : 4, 0)).join('-'); };
  const ridesIn = (a, b) => S.rides.filter(r => r.t0 >= a && r.t0 < b);
  const hasData = (a, b) => S.det.track.some(x => x.t >= a && x.t < b) || S.data.acts.some(x => x.t0 >= a && x.t0 < b)
    || S.data.visits.some(x => x.t1 > a && x.t0 < b) || ridesIn(a, b).length > 0;
  function drawPeriod() {
    $('year').replaceChildren(...S.years.map(y => option(y, t('yearv', y), !S.range && y === S.year)), option('custom', t('custom'), !!S.range));
    const [a, b] = span(); $('span').hidden = !S.range; $('d0').value = iso(a); $('d1').value = iso(b - 1); badPeriod('');
    for (const id of ['d0', 'd1']) { $(id).min = S.years[S.years.length - 1] + '-01-01'; $(id).max = S.years[0] + '-12-31'; }
  }
  // 期間が正しくない間は、前の期間のまま動画を作ってしまわないようにボタンを止める
  function badPeriod(text) { S.bad = !!text; say('msgd', text, true); $('make').disabled = S.bad || !!S.making; }
  function pickDates() {
    const a = $('d0'), b = $('d1'); stop(); clearDone();
    if (!a.validity.valid || !b.validity.valid) return badPeriod(t('e_range', S.years[S.years.length - 1], S.years[0]));
    const day = (v, n) => { const [y, m, d] = v.split('-').map(Number); return +new Date(y, m - 1, d + n); }, range = [day(a.value, 0), day(b.value, 1)];
    if (range[0] >= range[1]) return badPeriod(t('e_order'));
    if (!hasData(...range)) return badPeriod(t('e_none'));
    badPeriod(''); S.range = range; setPeriod();
  }
  // 見出しなどに出す期間の名前。1年なら年だけ、月の初めから終わりまでなら日を省く
  function periodName() {
    const [x, y] = span(), a = new Date(x), b = new Date(y - 1), next = new Date(y), ja = TL.lang === 'ja';
    const sameYear = a.getFullYear() === b.getFullYear(), sameMonth = sameYear && a.getMonth() === b.getMonth(), whole = a.getDate() === 1 && next.getDate() === 1;
    if (whole && a.getMonth() === 0 && next.getMonth() === 0) {
      const [from, to] = [a, b].map(d => t('yearv', d.getFullYear())); return sameYear ? from : t('tospan', from, to);
    }
    const name = (d, year) => t('datev', year ? d.getFullYear() : 0, d.getMonth(), whole ? 0 : d.getDate());
    if (sameMonth && (whole || a.getDate() === b.getDate())) return name(a, true);
    return t('tospan', name(a, ja || !sameYear), name(b, !ja || !sameYear));
  }
  function drawTitle() { if (!S.titleTouched) $('title').value = S.range ? t('titlep', periodName()) : t('titlev', S.year); }
  function setPeriod() {
    S.bases = TL.findBases(S.data, S.det.track, ...span()); S.off.clear();
    drawTitle(); drawBases(); drawRides(); rebuild();
  }

  // ---- 組み立てと表示 ----
  function rebuild() {
    const B = S.B = TL.build(S.data, S.det, S.rides, ...span(), S.bases.filter(b => !S.off.has(b))), unit = picked('unit');
    const cell = (k, times) => el('div', {}, el('i', { style: 'background:' + TL.COLORS[k] }), t(k), el('b', { textContent: dist(B.km[k]) + ' ' + unit }), times);
    $('sum').replaceChildren(
      el('div', { className: 'all' }, dist(B.total), el('small', { textContent: unit })),
      cell('air', t('times', B.n.air, 'air')), ...(B.n.rail ? [cell('rail', t('times', B.n.rail, 'rail'))] : []), cell('local', ''));
    movie();
  }
  const options = () => ({
    format: picked('format'), seconds: +picked('sec'), title: $('title').value.trim(), unit: picked('unit'),
    labels: { air: t('air'), rail: t('rail'), local: t('local') }, hide: S.off.size < S.bases.length || !S.bases.length,
  });
  // 動画を作り直して表示する。再生位置は割合で引き継ぐ
  function movie() {
    const keep = S.mv ? S.mv.f / S.mv.m.N : 1, m = new TL.Movie(S.B, options()); m.canvas.id = 'cv'; $('stage').replaceChildren(m.canvas);
    S.mv = { m, f: Math.round(keep * (m.N - 1)) }; $('seek').max = m.N - 1; show(S.mv.f); clearDone();
    if (TL.needsDetail(m.view) && !TL.GEO.detail) S.detail = TL.loadDetail().then(() => { if (S.mv.m === m) { stop(); movie(); } }, () => note(t('e_map')));
  }
  function show(f) { S.mv.f = Math.max(0, Math.min(S.mv.m.N - 1, f)); S.mv.m.draw(S.mv.f); $('seek').value = S.mv.f; }
  let playing = 0;
  function stop() { cancelAnimationFrame(playing); playing = 0; $('play').textContent = t('play'); }
  function play() {
    const s = S.mv, end = s.m.N - 1, from = s.f >= end ? 0 : s.f, t0 = performance.now(); $('play').textContent = t('pause');
    const step = now => {
      if (s !== S.mv) return stop();
      const f = from + Math.floor(Math.max(0, now - t0) / 1000 * s.m.FPS); show(f);
      if (f >= end) return stop();
      playing = requestAnimationFrame(step);
    };
    playing = requestAnimationFrame(step);
  }
  $('play').onclick = () => playing ? stop() : play();
  $('seek').oninput = e => { stop(); show(+e.target.value); };

  // ---- 拠点 ----
  function drawBases() {
    const row = (b, i) => {
      const box = el('input', { type: 'checkbox', checked: !S.off.has(b), id: 'b' + i });
      box.onchange = () => { if (box.checked) S.off.delete(b); else S.off.add(b); stop(); rebuild(); };
      return el('label', { className: 'base' }, box,
        el('span', { textContent: b.name ? t('around', TL.nm(b.name)) : t('near', ...b.p) }),
        el('small', { textContent: b.hours >= 48 ? t('days', Math.round(b.hours / 24)) : t('hours', b.hours) }));
    };
    $('bases').replaceChildren(...(S.bases.length ? S.bases.map(row) : [el('p', { className: 'note', textContent: t('nobase') })]));
  }

  // ---- 乗り物の修正 ----
  const button = (key, onclick) => el('button', { type: 'button', textContent: t(key), onclick });
  const stationOption = n => option(n, TL.nm(n));
  function stationSelect(value, key) {
    const s = el('select', {}, ...TL.LINES.map(l => el('optgroup', { label: TL.nm(l.name) }, ...l.st.map(([n]) => stationOption(n)))));
    s.value = value; s.setAttribute('aria-label', t(key)); return s;
  }
  // 一覧に出す日時。期間が年をまたぐときだけ年も出す
  function when(x) {
    const d = new Date(x), [a, b] = span(), year = new Date(a).getFullYear() !== new Date(b - 1).getFullYear();
    if (TL.lang !== 'ja') return d.toLocaleString('en-GB', { year: year ? 'numeric' : undefined, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `${year ? d.getFullYear() + '/' : ''}${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, 0)}`;
  }
  function changed() { stop(); drawRides(); rebuild(); }
  const replaceRide = (r, ...next) => { S.rides.splice(S.rides.indexOf(r), 1, ...next); changed(); };
  function drawRides() {
    const list = ridesIn(...span()).sort((a, b) => a.t0 - b.t0); $('ridecount').textContent = t('count', list.length);
    $('rides').replaceChildren(...list.map(r => {
      const rail = r.kind === 'rail', btns = el('div', { className: 'btns' }, ...(rail ? splitButton(r) : []), button('del', () => replaceRide(r)));
      return el('div', { className: 'ride' }, el('time', { textContent: when(r.t0) }), rail ? stationPair(r) : flightName(r), btns);
    }));
  }
  const flightName = r => el('div', { textContent: `✈ ${r.name || t('plane')}${r.log ? '' : t('guess')} ${dist(r.km)} ${picked('unit')}` });
  function stationPair(r) {
    const a = stationSelect(r.from, 'from'), b = stationSelect(r.to, 'to');
    a.onchange = b.onchange = () => {
      const w = TL.route(a.value, b.value);
      if (!w) { a.value = r.from; b.value = r.to; return note(t('noline'), true); }
      note(''); Object.assign(r, { from: a.value, to: b.value, km: w.km }); changed();
    };
    return el('div', { className: 'pair' }, a, b);
  }
  // 「分ける」。押すと途中の駅の一覧に変わり、選んだ駅で2本に分ける。途中の駅がなければ出さない
  function splitButton(r) {
    const names = TL.stops(TL.route(r.from, r.to).parts).slice(1, -1).map(s => s[0]); if (!names.length) return [];
    const split = at => {
      const km = TL.route(r.from, at).km, mid = r.t0 + (r.t1 - r.t0) * (km / r.km);
      replaceRide(r, { ...r, to: at, t1: mid, km }, { ...r, from: at, t0: mid + 1, km: TL.route(at, r.to).km });
    };
    const b = button('split', () => {
      const s = el('select', { ariaLabel: t('change') }, option('', t('change')), ...names.map(stationOption));
      s.onchange = () => { if (s.value) split(s.value); }; b.replaceWith(s); s.focus();
    });
    return [b];
  }

  // ---- 抜けている便を足す ----
  function drawAdd() {
    for (const [id, first, key] of [['a-from', '東京', 'from'], ['a-to', '新大阪', 'to']]) { const s = stationSelect($(id).value || first, key); s.id = id; $(id).replaceWith(s); }
  }
  // 入力から便を作る。所要時間は平均の速さからの見積もり
  function newRail(t0) {
    const from = $('a-from').value, to = $('a-to').value, w = TL.route(from, to); if (!w) throw new Error(t('noline'));
    return { kind: 'rail', t0, t1: t0 + w.km / 200 * HOUR, from, to, km: w.km };
  }
  function newFlight(t0) {
    const [a, b] = ['a-af', 'a-at'].map(id => TL.AIRPORTS.find(a => a[0] === $(id).value.trim().toUpperCase())); if (!a || !b || a === b) throw new Error(t('badap'));
    const p = a.slice(1), q = b.slice(1), km = TL.km(p, q) * 1.04;
    return { kind: 'air', t0, t1: t0 + (km / 750 + .4) * HOUR, km, name: a[0] + ' → ' + b[0], pts: TL.arc(p, q) };
  }
  $('a-k').onchange = e => { $('a-rail').hidden = e.target.value !== 'rail'; $('a-air').hidden = e.target.value !== 'air'; };
  $('add').onsubmit = e => {
    e.preventDefault(); const at = +new Date($('a-t').value), [y0, y1] = span(); let ride;
    if (!(at >= y0 && at < y1)) return note(t('badyear', periodName()), true);
    try { ride = $('a-k').value === 'rail' ? newRail(at) : newFlight(at); } catch (err) { return note(err.message, true); }
    note(''); S.rides.push(ride); changed();
  };

  // ---- 操作 ----
  // 架空のデータと自分のデータを混ぜない
  function clearFiles(sample) { S.tl = []; S.fl = []; S.files = []; S.sample = sample; }
  function takeOwn(list) { const files = [...list]; if (!files.length) return; if (S.sample) clearFiles(false); take(files); }
  $('file').onchange = e => { const files = [...e.target.files]; e.target.value = ''; takeOwn(files); };
  const drop = $('drop'), over = on => e => { e.preventDefault(); drop.classList.toggle('over', on); };
  drop.addEventListener('dragenter', over(true)); drop.addEventListener('dragover', over(true)); drop.addEventListener('dragleave', over(false));
  drop.addEventListener('drop', e => { over(false)(e); takeOwn(e.dataTransfer.files); });
  $('sample').onclick = () => {
    clearFiles(true); const s = TL.sample();
    take([{ name: 'sample-timeline.json', text: JSON.stringify(s.timeline) }, { name: 'sample-flights.csv', text: s.csv }]);
  };
  $('year').onchange = e => {
    stop(); const { value } = e.target;
    if (value === 'custom') S.range = span(); else { S.range = null; S.year = +value; }
    drawPeriod(); setPeriod();
  };
  $('d0').onchange = $('d1').onchange = pickDates;
  all('input[name=format],input[name=sec]').forEach(x => { x.onchange = () => { stop(); movie(); }; });
  all('input[name=unit]').forEach(x => { x.onchange = changed; });
  all('[data-lang]').forEach(b => { b.onclick = () => { TL.setLang(b.dataset.lang); redraw(); }; });
  let typing; $('title').oninput = () => { S.titleTouched = true; clearTimeout(typing); typing = setTimeout(() => { stop(); movie(); }, 350); };
  // 言語を変えたとき、JSで作った部分を描き直す
  function redraw() {
    TL.demo.lang(); say('msg', ''); note(''); drawFiles(); drawAdd(); stop();
    if (S.B) { drawTitle(); drawPeriod(); drawBases(); drawRides(); rebuild(); }
  }

  // ---- 書き出し ----
  let url = null, job = null;
  function clearDone() { $('done').hidden = true; if (url) { URL.revokeObjectURL(url); url = null; } }
  function progress(p) { $('bar').value = p; $('pct').textContent = p ? Math.round(p * 100) + '%' : ''; }
  function busy(on) { S.making = on; $('make').disabled = on || S.bad; $('prog').hidden = !on; progress(0); }
  const fileName = (o, ext) => `tabiji-${S.range ? span().map((x, i) => iso(x - i).replace(/-/g, '')).join('-') : S.year}-${o.format}-${o.seconds}s.${ext}`;
  async function make() {
    stop(); clearDone(); note(''); busy(true); job = new AbortController(); const o = options();
    if (S.detail) await S.detail;
    let lock = null; try { lock = await navigator.wakeLock.request('screen'); } catch (e) { /* なくても作れる */ }
    try {
      const m = new TL.Movie(S.B, o), { blob, ext } = await TL.exportVideo(m, progress, job.signal);
      finish(m, o, new File([blob], fileName(o, ext), { type: blob.type }), ext); TL.countMade(o.format, o.seconds, S.sample);
    } catch (e) {
      if (e.name === 'AbortError') note(t('stopped')); else { console.error(e); note(t('failv', e.message), true); }
    } finally { busy(false); if (lock) lock.release().catch(() => { }); }
  }
  // できた動画の保存と投稿の欄を出す
  function finish(m, o, file, ext) {
    url = URL.createObjectURL(file); $('save').href = url; $('save').download = file.name;
    $('doneinfo').textContent = t('done', m.W, m.H, o.seconds, (file.size / 1048576).toFixed(1)) + (ext === 'webm' ? t('webm') : '');
    drawPost(file); $('done').hidden = false;
  }
  $('make').onclick = make; $('stop').onclick = () => job && job.abort();

  // ---- 投稿。スマホは共有画面に動画を渡す。PCのSNSは外から動画を渡せないので、保存してから投稿先を開く ----
  const SITE = 'https://ueda-skydats.github.io/timeline/';
  const phone = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
  function drawPost(file) {
    const sheet = phone && navigator.canShare && navigator.canShare({ files: [file] });
    $('share').hidden = !sheet; $('sns').hidden = sheet; $('postnote').textContent = t(sheet ? 'notesheet' : 'notepc');
    $('ptext').value = t('tag') + '\n' + SITE; $('copy').textContent = t('copy');
    // 文章を一緒に渡すと動画を受け取らないアプリがあるため、動画だけを渡す
    $('share').onclick = () => navigator.share({ files: [file] }).then(() => note(''), e => { if (e.name !== 'AbortError') note(t('noshare'), true); });
  }
  all('[data-sns]').forEach(a => {
    a.onclick = () => { if (a.dataset.sns === 'x') a.href = 'https://x.com/intent/post?text=' + encodeURIComponent($('ptext').value); $('save').click(); };
  });
  $('copy').onclick = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText($('ptext').value); } catch (e) { $('ptext').select(); ok = document.execCommand('copy'); }
    $('copy').textContent = t(ok ? 'copied' : 'nocopy');
  };

  // ---- はじめの表示 ----
  TL.applyLang(); if (/^en-(US|GB)$/i.test(navigator.language || '')) document.querySelector('input[name=unit][value=mi]').checked = true;
  redraw(); TL.app = S; TL.ready = TL.loadFonts().then(() => { if (S.mv) movie(); });
})();
