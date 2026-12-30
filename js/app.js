// 画面の動き
(function () {
  const $ = id => document.getElementById(id), S = { tl: [], fl: [], rides: [], bases: [], off: new Set(), year: null, mv: null, titleTouched: false };
  const say = (el, t, ng) => { el.textContent = t; el.classList.toggle('ng', !!ng); };
  const num = n => Math.round(n).toLocaleString('ja-JP'), rest = () => new Promise(r => setTimeout(r, 30));
  const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };

  // ---- 読み込み ----
  function addText(name, text) {
    const t = text.replace(/^\uFEFF/, '').trimStart();
    if (t[0] === '{' || t[0] === '[') { let j; try { j = JSON.parse(t); } catch (e) { throw new Error('JSONが途中で切れているか、壊れています'); } const d = TL.parseTimeline(j); S.tl.push(d); return `タイムライン ${num(d.pts.length + d.visits.length)}件`; }
    if (t.startsWith('PK')) throw new Error('圧縮ファイルです。展開してから選んでください');
    const f = TL.parseFlights(t, name.replace(/\.\w+$/, '')).filter(x => !S.fl.some(y => Math.abs(y.t0 - x.t0) < 6e5)); S.fl.push(...f);
    return f.length ? `フライト ${f.length}便` : '読み込み済みの便です';
  }
  async function take(files) {
    say($('msg'), '読み込んでいます…'); await rest();
    for (const f of files) {
      let note, ng = false; try { note = addText(f.name, typeof f.text === 'string' ? f.text : await f.text()); } catch (e) { note = e.message; ng = true; }
      $('files').append(el('li', { className: ng ? 'ng' : '' }, el('span', { textContent: f.name }), el('span', { textContent: note })));
    }
    if (!S.tl.length) return say($('msg'), S.fl.length ? '続けて、タイムラインのJSONを選んでください。' : 'タイムラインのJSONを選んでください。', !S.fl.length);
    say($('msg'), '移動を調べています…'); await rest();
    try { analyze(); say($('msg'), ''); } catch (e) { console.error(e); say($('msg'), '移動を調べられませんでした。' + e.message, true); }
  }
  function merged() { const cat = k => S.tl.length === 1 ? S.tl[0][k] : S.tl.flatMap(d => d[k]); return { pts: cat('pts'), acts: cat('acts'), visits: cat('visits') }; }
  function analyze() {
    S.data = merged(); const ys = TL.years(S.data); if (!ys.length) throw new Error('日付のある記録が見つかりません');
    if (!ys.includes(S.year)) S.year = ys[0];
    $('year').replaceChildren(...ys.map(y => el('option', { value: y, textContent: y + '年', selected: y === S.year })));
    S.det = TL.detect(S.data, S.fl); S.rides = S.det.rides.map(r => ({ ...r })); setYear();
    for (const i of ['s-check', 's-make', 'view']) $(i).hidden = false;
  }
  const span = () => [+new Date(S.year, 0, 1), +new Date(S.year + 1, 0, 1)];
  function setYear() { S.bases = TL.findBases(S.data, S.det.track, ...span()); S.off.clear(); if (!S.titleTouched) $('title').value = S.year + '年の旅路'; drawBases(); drawRides(); rebuild(); }

  // ---- 組み立てと表示 ----
  function rebuild() {
    const bases = S.bases.filter(b => !S.off.has(b)); S.B = TL.build(S.data, S.det, S.rides, ...span(), bases);
    const B = S.B, cell = (c, n, k, x) => el('div', {}, el('i', { style: 'background:' + c }), n, el('b', { textContent: num(k) + ' km' }), x);
    $('sum').replaceChildren(el('div', { className: 'all' }, num(B.total), el('small', { textContent: 'km' })), cell('#59B7E8', '空路', B.km.air, B.n.air + '回'), cell('#0E2233', '新幹線', B.km.rail, B.n.rail + '回'), cell('#F2A93B', 'その他', B.km.local, ''));
    movie();
  }
  const pickv = n => document.querySelector(`input[name=${n}]:checked`).value;
  const options = () => ({ format: pickv('format'), seconds: +pickv('sec'), title: $('title').value.trim(), hide: S.off.size < S.bases.length || !S.bases.length });
  function movie() {
    const keep = S.mv ? S.mv.f / S.mv.m.N : 1, m = new TL.Movie(S.B, options()); m.canvas.id = 'cv'; $('stage').replaceChildren(m.canvas);
    S.mv = { m, f: Math.round(keep * (m.N - 1)) }; $('seek').max = m.N - 1; show(S.mv.f); clearDone();
  }
  const show = f => { S.mv.f = Math.max(0, Math.min(S.mv.m.N - 1, f)); S.mv.m.draw(S.mv.f); $('seek').value = S.mv.f; };
  let playing = 0;
  function stop() { cancelAnimationFrame(playing); playing = 0; $('play').textContent = '再生'; $('play').setAttribute('aria-label', '再生'); }
  $('play').onclick = () => {
    if (playing) return stop(); const s = S.mv, from = s.f >= s.m.N - 1 ? 0 : s.f, t0 = performance.now(); $('play').textContent = '停止'; $('play').setAttribute('aria-label', '停止');
    const step = t => { if (s !== S.mv) return stop(); const f = from + Math.floor(Math.max(0, t - t0) / 1000 * s.m.FPS); show(f); if (f >= s.m.N - 1) return stop(); playing = requestAnimationFrame(step); }; playing = requestAnimationFrame(step);
  };
  $('seek').oninput = e => { stop(); show(+e.target.value); };

  // ---- 拠点 ----
  function drawBases() {
    $('bases').replaceChildren(...S.bases.map((b, i) => { const c = el('input', { type: 'checkbox', checked: !S.off.has(b), id: 'b' + i }); c.onchange = () => { c.checked ? S.off.delete(b) : S.off.add(b); stop(); rebuild(); }; return el('label', { className: 'base' }, c, el('span', { textContent: b.name ? b.name + '周辺' : `北緯${b.p[0]}度 東経${b.p[1]}度付近` }), el('small', { textContent: b.hours >= 48 ? `のべ${Math.round(b.hours / 24)}日` : `${b.hours}時間` })); }));
    if (!S.bases.length) $('bases').append(el('p', { className: 'note', textContent: '長くいた場所は見つかりませんでした。' }));
  }

  // ---- 乗り物の修正 ----
  function stations(sel) { const s = el('select'); for (const l of TL.LINES) { const g = el('optgroup', { label: l.name }); for (const [n] of l.st) g.append(el('option', { value: n, textContent: n })); s.append(g); } if (sel) s.value = sel; return s; }
  const when = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, 0)}`; };
  function changed() { stop(); drawRides(); rebuild(); }
  function drawRides() {
    const [y0, y1] = span(), L = S.rides.filter(r => r.t0 >= y0 && r.t0 < y1).sort((a, b) => a.t0 - b.t0); $('ridecount').textContent = `（${L.length}件）`;
    $('rides').replaceChildren(...L.map(r => {
      const del = el('button', { type: 'button', textContent: '消す' }); del.onclick = () => { S.rides.splice(S.rides.indexOf(r), 1); changed(); };
      const btns = el('div', { className: 'btns' }); let mid;
      if (r.kind === 'rail') {
        const a = stations(r.from), b = stations(r.to); a.setAttribute('aria-label', '乗った駅'); b.setAttribute('aria-label', '降りた駅'); mid = el('div', { className: 'pair' }, a, b);
        const upd = () => { const w = TL.route(a.value, b.value); if (!w) { a.value = r.from; b.value = r.to; return say($('msg2'), 'その2駅は新幹線の線路でつながっていません。', true); } say($('msg2'), ''); r.from = a.value; r.to = b.value; r.km = w.km; changed(); }; a.onchange = b.onchange = upd;
        const names = TL.route(r.from, r.to).parts.flatMap(([l, i, j]) => { const o = []; for (let k = i; k !== j; k += Math.sign(j - i)) o.push(TL.LINES[l].st[k][0]); return o; }).slice(1);
        if (names.length) { const sp = el('button', { type: 'button', textContent: '分ける' }); sp.onclick = () => { const s = el('select', { ariaLabel: '乗り継いだ駅' }, el('option', { value: '', textContent: '乗り継いだ駅' }), ...names.map(n => el('option', { value: n, textContent: n }))); s.onchange = () => { if (!s.value) return; const f = TL.route(r.from, s.value).km / r.km, t = r.t0 + (r.t1 - r.t0) * f; S.rides.splice(S.rides.indexOf(r), 1, { ...r, to: s.value, t1: t, km: TL.route(r.from, s.value).km }, { ...r, from: s.value, t0: t + 1, km: TL.route(s.value, r.to).km }); changed(); }; sp.replaceWith(s); s.focus(); }; btns.append(sp); }
      } else mid = el('div', { textContent: '✈ ' + (r.name || '飛行機') + (r.log ? '' : '（推定）') + ` ${num(r.km)} km` });
      btns.append(del); return el('div', { className: 'ride' }, el('time', { textContent: when(r.t0) }), mid, btns);
    }));
  }
  { const a = stations('東京'), b = stations('新大阪'); a.id = 'a-from'; b.id = 'a-to'; a.setAttribute('aria-label', '乗った駅'); b.setAttribute('aria-label', '降りた駅'); $('a-from').replaceWith(a); $('a-to').replaceWith(b); }
  $('a-k').onchange = e => { $('a-rail').hidden = e.target.value !== 'rail'; $('a-air').hidden = e.target.value !== 'air'; };
  $('add').onsubmit = e => {
    e.preventDefault(); const t = +new Date($('a-t').value), [y0, y1] = span(); if (!(t >= y0 && t < y1)) return say($('msg2'), S.year + '年の日時を入れてください。', true); let r;
    if ($('a-k').value === 'rail') { const w = TL.route($('a-from').value, $('a-to').value); if (!w) return say($('msg2'), 'その2駅は新幹線の線路でつながっていません。', true); r = { kind: 'rail', t0: t, t1: t + w.km / 200 * 3600e3, from: $('a-from').value, to: $('a-to').value, km: w.km }; }
    else { const f = id => TL.AIRPORTS.find(a => a[0] === $(id).value.trim().toUpperCase()), a = f('a-af'), b = f('a-at'); if (!a || !b || a === b) return say($('msg2'), '空港の3文字コードを確かめてください（例 HND、CTS）。', true); const p = a.slice(1), q = b.slice(1), k = TL.km(p, q) * 1.04; r = { kind: 'air', t0: t, t1: t + (k / 750 + .4) * 3600e3, km: k, name: a[0] + ' → ' + b[0], pts: TL.arc(p, q) }; }
    say($('msg2'), ''); S.rides.push(r); changed();
  };

  // ---- 操作 ----
  $('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) take(f); };
  const dz = $('drop'); for (const n of ['dragover', 'dragenter']) dz.addEventListener(n, e => { e.preventDefault(); dz.classList.add('over'); }); dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files.length) take([...e.dataTransfer.files]); });
  $('sample').onclick = () => { S.tl = []; S.fl = []; $('files').replaceChildren(); const s = TL.sample(); take([{ name: '架空のタイムライン.json', text: JSON.stringify(s.timeline) }, { name: '架空のフライト.csv', text: s.csv }]); };
  $('year').onchange = e => { S.year = +e.target.value; stop(); setYear(); };
  document.querySelectorAll('input[name=format],input[name=sec]').forEach(x => { x.onchange = () => { stop(); movie(); }; });
  let tt; $('title').oninput = () => { S.titleTouched = true; clearTimeout(tt); tt = setTimeout(() => { stop(); movie(); }, 350); };

  // ---- 書き出し ----
  let url = null, ac = null; const clearDone = () => { $('done').hidden = true; if (url) { URL.revokeObjectURL(url); url = null; } };
  $('stop').onclick = () => ac && ac.abort();
  $('make').onclick = async () => {
    stop(); clearDone(); say($('msg2'), ''); $('make').disabled = true; $('prog').hidden = false; ac = new AbortController(); const o = options();
    let lock = null; try { lock = await navigator.wakeLock.request('screen'); } catch (e) { /* なくても作れる */ }
    try {
      const m = new TL.Movie(S.B, o), r = await TL.exportVideo(m, p => { $('bar').value = p; $('pct').textContent = Math.round(p * 100) + '%'; }, ac.signal), name = `tabiji-${S.year}-${o.format}-${o.seconds}s.${r.ext}`;
      url = URL.createObjectURL(r.blob); $('save').href = url; $('save').download = name; $('doneinfo').textContent = `できました（${m.W}×${m.H}、${o.seconds}秒、${(r.blob.size / 1048576).toFixed(1)} MB）。` + (r.ext === 'webm' ? 'このブラウザではWebM形式になりました。Instagramに載せるなら、ChromeかSafariで作り直してください。' : '');
      const file = new File([r.blob], name, { type: r.blob.type }), can = navigator.canShare && navigator.canShare({ files: [file] }); $('share').hidden = !can; $('share').onclick = () => navigator.share({ files: [file] }).catch(() => { }); $('done').hidden = false;
    } catch (e) { if (e.name === 'AbortError') say($('msg2'), '動画づくりをやめました。'); else { console.error(e); say($('msg2'), '動画を作れませんでした。' + e.message, true); } }
    finally { $('make').disabled = false; $('prog').hidden = true; $('bar').value = 0; $('pct').textContent = ''; if (lock) lock.release().catch(() => { }); }
  };
  TL.app = S; TL.ready = TL.loadFonts().then(() => { if (S.mv) movie(); });
})();
