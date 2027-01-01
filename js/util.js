// どのファイルからも使う定数と小さな関数
self.TL = self.TL || {};
(function (TL) {
  const R = Math.PI / 180;
  Object.assign(TL, { MIN: 60e3, HOUR: 3600e3, DAY: 864e5, MILE: .621371 });
  // 移動の種類の色。画面の集計と動画で同じものを使う
  TL.COLORS = { air: '#59B7E8', rail: '#0E2233', local: '#F2A93B' };
  // 2点間の距離(km)。p=[緯度,経度]
  TL.km = (p, q) => {
    const a = Math.sin((q[0] - p[0]) * R / 2) ** 2 + Math.cos(p[0] * R) * Math.cos(q[0] * R) * Math.sin((q[1] - p[1]) * R / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
  };
  // 点の列をたどった長さ(km)
  TL.pathKm = line => { let d = 0; for (let i = 1; i < line.length; i++) d += TL.km(line[i - 1], line[i]); return d; };
  // 英数字と半角記号だけか
  TL.isLatin = s => /^[\x20-\x7e]+$/.test(s);
})(self.TL);
