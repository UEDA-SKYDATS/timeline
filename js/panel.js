// 動画のガラスのパネル：種類ごとの距離・回数と、棒グラフ
self.TL = self.TL || {};
(function (TL) {
  const { C, NUM, JP, rgba, mix, ease, canvas, dot, roundRect } = TL.paint;
  const PAD = 80, EDGE = 40;                                  // PAD=影のための余白、EDGE=ぼかしのために広く写す幅

  // 大きさの違い。two は行が2つのとき（新幹線に乗っていない）の配置
  const STYLE = {
    reel: { left: 30, rowsRight: w => w - 30, rows: [62, 68], two: [86, 88], label: 28, latin: 27, bottom: 70, axis: 19, bar: 13, tall: 168 },
    square: { left: 32, rowsRight: () => 258, rows: [63, 54], two: [86, 62], label: 29, latin: 28, bottom: 62, axis: 20, bar: 12, tall: 116 },
  };

  // plan は movie.js の時間割、ts は文字を描く道具
  TL.createPanel = function (B, { format, labels }, [GX, GY, GW, GH], plan, ts) {
    const reel = format === 'reel', st = STYLE[format], max = Math.max(1, ...B.bins);
    const kinds = ['air', 'rail', 'local'].filter(k => k !== 'rail' || B.n.rail);   // 新幹線に乗っていなければ行を出さない
    const [rowTop, rowStep] = kinds.length < 3 ? st.two : st.rows;
    const small = canvas(Math.ceil((GW + EDGE * 2) / 14), Math.ceil((GH + EDGE * 2) / 14));
    const pan = canvas(GW + PAD * 2, GH + PAD * 2), g = pan.getContext('2d'), shade = drawShade();
    const latin = latinSize(), bars = barLayout();

    function drawShade() {
      const c = canvas(pan.width, pan.height), g = c.getContext('2d');
      g.shadowColor = rgba(C.navy, .16); g.shadowBlur = 56; g.shadowOffsetY = 20; g.fillStyle = '#fff';
      roundRect(g, PAD + 6, PAD + 6, GW - 12, GH - 12, 26); g.fill();
      g.shadowColor = 'transparent'; g.globalCompositeOperation = 'destination-out'; roundRect(g, PAD, PAD, GW, GH, 28); g.fill();
      return c;
    }
    // 正方形は欄が狭いので、長い英語の名前（Shinkansen）は回数と重ならない大きさにする
    function latinSize() {
      if (reel) return st.latin;
      g.font = `800 42px ${NUM}`;
      const room = 226 - 30 - 12 - Math.max(...['air', 'rail'].map(k => String(B.n[k] || 0).length)) * ts.width(g, '0');
      g.font = `600 ${st.latin}px ${NUM}`;
      return Math.min(st.latin, ...kinds.map(k => labels[k]).filter(TL.isLatin).map(s => Math.floor(st.latin * room / ts.width(g, s))));
    }
    // 棒の太さと間隔。12本のときを基準に、少なければ太く、多ければ細くする
    function barLayout() {
      const [L, R] = reel ? [GX + 30, GX + GW - 30] : [GX + 316, GX + GW - 32], n = B.bins.length, slot = (R - L) / n;
      g.font = `700 ${st.axis}px ${NUM}`; const label = Math.max(...B.labels.map(s => ts.width(g, s)));
      const year = n === 12, w = year ? st.bar : n < 12 ? Math.min(28, Math.max(st.bar, slot * .5)) : Math.min(st.bar, slot * .6);
      const step = year ? (R - L - w) / 11 : slot;
      return { w, step, x0: year ? L : L + (slot - w) / 2, every: year ? 3 : Math.ceil((label + 6) / step), gap: Math.ceil((label + 2) / step) };
    }

    // 後ろの絵をぼかして敷き、白を重ねる
    function drawGlass(back, y0) {
      const s = small.getContext('2d'), area = [GX - EDGE, y0 - EDGE, GW + EDGE * 2, GH + EDGE * 2];
      s.imageSmoothingQuality = 'high'; s.drawImage(back, ...area, 0, 0, small.width, small.height);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pan.width, pan.height); g.drawImage(shade, 0, 0); g.translate(PAD - GX, PAD - y0);
      g.save(); roundRect(g, GX, y0, GW, GH, 28); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(small, ...area);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(GX, y0, GW, GH); g.restore();
      const edge = g.createLinearGradient(GX, y0, GX + GW, y0 + GH); edge.addColorStop(0, '#fff'); edge.addColorStop(1, C.line);
      roundRect(g, GX + .75, y0 + .75, GW - 1.5, GH - 1.5, 27); g.strokeStyle = edge; g.lineWidth = 1.5; g.stroke();
    }
    function drawRows(fr, y0) {
      const L = GX + st.left, R = GX + st.rowsRight(GW);
      kinds.forEach((k, i) => {
        const a = ease(fr, 22 + i * 4, 22), y = y0 + rowTop + i * rowStep, label = labels[k]; if (a <= 0) return;
        g.globalAlpha = a; g.fillStyle = TL.COLORS[k]; dot(g, L + 7, y - 10, 7.2); g.fill();
        ts.text(g, label, L + 30, y, TL.isLatin(label) ? { size: latin, col: C.navy, font: NUM, weight: 600 } : { size: st.label, col: C.navy, font: JP, weight: 500, ls: .04 });
        if (plan.count[k]) ts.number(g, plan.count[k], fr, R, y + 3, { size: 42, ls: -.03, right: true });
        g.globalAlpha = 1;
      });
      g.fillStyle = C.line; if (reel) g.fillRect(L, y0 + 236, R - L, 1.5); else g.fillRect(GX + 286, y0 + 32, 1.5, GH - 64);
    }
    function drawBars(fr, y0) {
      const { w, step, x0, every, gap } = bars, n = B.bins.length, bottom = y0 + GH - st.bottom, now = plan.bin(fr), km = plan.bins(fr);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step, mid = x + w / 2, cur = i === now;
        g.fillStyle = rgba(C.mist, .28); dot(g, mid, bottom - 6.5, Math.min(3, w / 2)); g.fill();
        if (km[i] > 0) {
          const h = Math.max(13, st.tall * km[i] / max);
          roundRect(g, x, bottom - h, w, h, w / 2 - .01); g.fillStyle = mix(C.navy, C.mist, ease(fr, plan.passed[i], 12)); g.fill();
        }
        // 目盛りの文字は、いまの棒と最後の棒を優先し、重なるものを省く
        const wanted = cur || i === n - 1 || (i % every === 0 && n - 1 - i >= gap), clear = cur || now < 0 || Math.abs(i - now) >= gap;
        if (wanted && clear) ts.text(g, B.labels[i], mid, bottom + 34, { size: st.axis, col: cur ? C.navy : C.sub, font: NUM, weight: 700, center: true });
      }
    }

    // 別のキャンバスに描いてから、まとめて重ねる
    return function (o, fr) {
      const a = ease(fr, 18, 26); if (a <= 0) return;
      const y0 = Math.round(GY + 30 * (1 - a));
      drawGlass(o.canvas, y0); drawRows(fr, y0); drawBars(fr, y0);
      o.globalAlpha = a; o.drawImage(pan, GX - PAD, y0 - PAD); o.globalAlpha = 1;
    };
  };
})(self.TL);
