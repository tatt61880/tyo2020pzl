(function () {
  'use strict';

  function ease(t) {
    const u = Math.max(0, Math.min(t, 1));
    return u * u * (3 - 2 * u);
  }

  // 近くのピース同士を対応させる。縦横を入れ替えても同じ長方形なので、
  // 回転は最大45度に抑え、新しく増えるピースは隙間から広げる。
  function pairPieces(before, after) {
    const pairs = after.map((to) => ({ to, from: null }));
    for (const piece of before) {
      let nearest;
      let distance = Infinity;
      for (const pair of pairs) {
        if (pair.from) continue;
        const d = (piece.cx - pair.to.cx) ** 2 + (piece.cy - pair.to.cy) ** 2;
        if (d < distance) {
          distance = d;
          nearest = pair;
        }
      }
      const turns = Math.round((nearest.to.rot - piece.rot) / (Math.PI / 2));
      const from = { ...piece, rot: piece.rot + turns * (Math.PI / 2) };
      if (turns % 2) [from.w, from.h] = [from.h, from.w];
      nearest.from = from;
    }
    return pairs;
  }

  window.initExpansionIcon = function (step, createLayout, position) {
    const steps = (24 - 12) / step;
    const beat = step === 6 ? 0.84 : 0.38;
    const duration = 2 * (0.35 + steps * beat + 0.26);
    let transitions;

    function tiles(n) {
      const layout = createLayout(n, 300, 300);
      return layout.pieces.filter((piece) => !piece.removeFlag).map((piece) => position(layout, piece));
    }

    function paint(ctx, time) {
      // クリックされるまで配置は作らない。復路は往路と同じ対応を逆にたどる。
      if (!transitions) {
        const frames = Array.from({ length: steps + 1 }, (_, i) => tiles(12 + i * step));
        transitions = frames.slice(1).map((frame, i) => pairPieces(frames[i], frame));
      }
      const t = Math.min(time, duration - time);
      const progress = Math.max(0, Math.min(steps, (t - 0.35) / beat));
      const i = Math.min(Math.floor(progress), steps - 1);
      const amount = ease((progress - i - 0.15) / 0.7);
      const reveal = ease(t / 0.28);
      const mix = (a, b) => a + (b - a) * amount;
      ctx.clearRect(-20, -20, 640, 640);
      ctx.save();
      ctx.translate(300, 300 - 32 * reveal);
      ctx.scale(1 - 0.1 * reveal, 1 - 0.1 * reveal);
      ctx.fillStyle = '#004080';
      for (const { from, to } of transitions[i]) {
        const start = from || to;
        const scale = from ? 1 - amount * (1 - amount) : amount;
        const w = mix(start.w, to.w) * scale;
        const h = mix(start.h, to.h) * scale;
        ctx.save();
        ctx.translate(mix(start.cx, to.cx) - 300, mix(start.cy, to.cy) - 300);
        ctx.rotate(mix(start.rot, to.rot));
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();
      }
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = reveal;
      ctx.fillStyle = '#163b60';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${12 + Math.round(progress) * step}角形ベース`, 300, 586);
      ctx.restore();
    }

    window.initIconAnimation?.('#expansion-icon', { paint, duration, still: duration / 2 });
  };
})();
