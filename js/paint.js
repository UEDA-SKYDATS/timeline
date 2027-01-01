// 動画の色・書体と、キャンバスに描くための小さな関数（響 HIBIKI ライト）
self.TL = self.TL || {};
(function (TL) {
  const { air: sky, rail: navy, local: amber } = TL.COLORS;
  const C = { navy, sky, amber, dull: '#4A6478', sub: '#6E8CA0', mist: '#A8BFCF', line: '#DCE7EE', land: '#E2EDF5' };
  const NUM = 'Manrope', JP = '"Noto JP Sub","Noto Sans JP","Hiragino Sans","Yu Gothic",sans-serif';

  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const rgba = (hex, a) => `rgba(${rgb(hex)},${a})`;
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v * (1 - t) + q[i] * t))})`; };
  // d コマ目から n コマかけて 0→1。最後はゆっくり
  const ease = (f, d, n = 20) => { const x = (f - d) / n; return x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4); };

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const pen = (g, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; };
  const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); };
  // 点の列 q の i 番目から j 番目の手前までを線にする。点が足りなければ false
  function poly(g, q, i = 0, j = q.length) {
    if (j - i < 2) return false;
    g.beginPath(); g.moveTo(q[i][0], q[i][1]);
    for (let k = i + 1; k < j; k++) g.lineTo(q[k][0], q[k][1]);
    return true;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // ---- 文字。幅を測った結果を動画ごとに覚えておく ----
  function typesetter() {
    const cache = new Map();
    const width = (g, s) => { const k = g.font + s; if (!cache.has(k)) cache.set(k, g.measureText(s).width); return cache.get(k); };
    // 1行の文字。ls は字間（文字の大きさに対する比）
    function text(g, s, x, y, { size, col, font, weight, center = false, ls = 0 }) {
      g.font = `${weight} ${size}px ${font}`; g.fillStyle = col;
      const chars = [...s];
      if (center) x -= chars.reduce((t, c) => t + width(g, c) + ls * size, -ls * size) / 2;
      for (const c of chars) { g.fillText(c, x, y); x += width(g, c) + ls * size; }
    }
    // 増えていく数字。桁の幅をそろえ、桁が増えるときはなめらかに出す。返り値は全体の幅
    function number(g, counter, fr, x, y, { size, ls, right = false, comma = false }) {
      const n = counter.at(fr), gap = ls * size, alpha = g.globalAlpha, cols = [];
      g.font = `800 ${size}px ${NUM}`; g.fillStyle = C.navy;
      const digit = Math.max(...[...'0123456789'].map(d => width(g, d))) + gap, sep = width(g, ',') + gap;
      for (let k = 7; k >= 0; k--) {
        if (k && n < 10 ** k) continue;
        const a = k ? Math.min(1, (fr - counter.first[k] + 1) / 4) : 1;
        cols.push([digit, a, String(Math.floor(n / 10 ** k) % 10)]);
        if (comma && k && k % 3 === 0) cols.push([sep, a, ',']);
      }
      const total = cols.reduce((s, c) => s + c[0], 0);
      if (right) x -= total - gap;
      for (const [w, a, s] of cols) {
        g.globalAlpha = alpha * a;
        g.fillText(s, x + (s === ',' ? 0 : (w - gap - width(g, s)) / 2), y); x += w;
      }
      g.globalAlpha = alpha; return total;
    }
    return { width, text, number };
  }

  TL.paint = { C, NUM, JP, rgba, mix, ease, canvas, pen, dot, poly, roundRect, typesetter };
  TL.loadFonts = () => Promise.all([
    ...[600, 700, 800].map(w => document.fonts.load(`${w} 40px ${NUM}`, '0123')),
    document.fonts.load('500 32px "Noto JP Sub"', '年の旅路空路新幹線'),
  ]).catch(() => { });
})(self.TL);
