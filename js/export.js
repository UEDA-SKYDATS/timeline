// 動画ファイルの書き出し。すべてブラウザの中で行う
self.TL = self.TL || {};
(function (TL) {
  const aborted = () => new DOMException('aborted', 'AbortError'), wait = ms => new Promise(r => setTimeout(r, ms));
  async function pick(W, H, fps) {
    if (!self.VideoEncoder) return null;
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.420028', 'avc1.42e028']) {
      const cfg = { codec, width: W, height: H, bitrate: W * H > 1.5e6 ? 14e6 : 9e6, framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) { /* 次の候補へ */ }
    }
    return null;
  }
  async function encode(mv, cfg, tick, signal) {
    const { Muxer, ArrayBufferTarget } = Mp4Muxer, target = new ArrayBufferTarget();
    const mux = new Muxer({ target, video: { codec: 'avc', width: mv.W, height: mv.H, frameRate: mv.FPS }, fastStart: 'in-memory' });
    let err = null; const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => { err = e; } });
    enc.configure(cfg);
    try {
      for (let f = 0; f < mv.N; f++) {
        if (signal.aborted) throw aborted(); if (err) throw err;
        const v = new VideoFrame(mv.draw(f), { timestamp: Math.round(f * 1e6 / mv.FPS), duration: Math.round(1e6 / mv.FPS) });
        enc.encode(v, { keyFrame: f % (mv.FPS * 2) === 0 }); v.close();
        while (enc.encodeQueueSize > 4 && !err) await wait(4);
        if (f % 5 === 0) { tick((f + 1) / mv.N); await wait(0); }
      }
      await enc.flush(); if (err) throw err;
    } finally { if (enc.state !== 'closed') enc.close(); }
    mux.finalize(); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  }
  // WebCodecs が使えないブラウザ向け。実時間で録画する
  async function record(mv, tick, signal) {
    const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => self.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!type) throw new Error(TL.t('e_enc'));
    mv.draw(0); const st = mv.canvas.captureStream(mv.FPS), rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 14e6 }), parts = [];
    rec.ondataavailable = e => e.data.size && parts.push(e.data); const end = new Promise(r => { rec.onstop = r; }); rec.start(500);
    const t0 = performance.now();
    try {
      await new Promise((ok, ng) => {
        const step = () => {
          if (signal.aborted) return ng(aborted());
          const f = (performance.now() - t0) / 1000 * mv.FPS; mv.draw(f); tick(Math.min(1, f / mv.N));
          if (f >= mv.N) ok(); else requestAnimationFrame(step);
        };
        step();
      });
    } finally { if (rec.state !== 'inactive') rec.stop(); }
    await end; return { blob: new Blob(parts, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
  }
  TL.exportVideo = async (mv, tick, signal) => {
    const cfg = await pick(mv.W, mv.H, mv.FPS);
    return cfg ? encode(mv, cfg, tick, signal) : record(mv, tick, signal);
  };
})(self.TL);
