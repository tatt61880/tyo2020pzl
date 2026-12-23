(function () {
  'use strict';

  // 記録集の83手解（ChatGPT 6 Pro）。レベル12の盤面と同じ600×600の座標で、
  // 完成形の15枚を120度ずつ回して全45枚を描く。先頭3枚だけが最後の一手で動く。
  const pieces = [
    [435.183, 65.856, 30, 0],
    [362.739, 65.856, 15, 1],
    [425.477, 102.078, 0, 0],
    [300, 29.634, 0, 0],
    [191.333, 507.628, 60, 0],
    [372.444, 497.922, 90, 0],
    [164.817, 65.856, 150, 0],
    [435.183, 191.333, 15, 1],
    [254.072, 543.85, 45, 1],
    [191.333, 435.183, 75, 1],
    [408.667, 435.183, 105, 1],
    [237.261, 65.856, 165, 1],
    [497.922, 155.111, 0, 2],
    [471.405, 398.961, 30, 2],
    [254.072, 471.405, 60, 2],
  ];
  const sizes = [
    [72.444, 19.411],
    [64.952, 37.5],
    [53.033, 53.033],
  ];
  const [pivotX, pivotY] = [398.961, 75.562]; // 赤点の中心
  const [iconX, iconY] = [204, 174];
  const turnStart = 1.18;
  const turnEnd = 1.74;
  const turn120 = (2 * Math.PI) / 3;
  const navy = '#004080';

  // [ピース番号, 上側の扇形に移す120度回転の回数]。奥から順に置き、着地済みのピースを隠さない。
  const beats = [
    [7, 0],
    [14, 1],
    [12, 0],
    [5, -1],
    [8, 1],
    [10, -1],
    [9, 1],
    [2, 0],
    [4, 1],
    [13, -1],
    [0, 0],
    [6, 0],
    [1, 0],
    [11, 0],
    [3, 0],
  ];

  bind('.profile-icon', 96, { x: iconX, y: iconY, size: 192, paint: draw, still: 2.57 });
  bind('#emblem-icon', 100, { x: 0, y: 0, size: 600, paint: assemble, still: 3.5 });

  function bind(selector, pixels, animation) {
    const button = document.querySelector(selector);
    if (!button) return; // 拡張ページでアニメーションするのは作者アイコンのみ。
    const icon = button.querySelector('img');
    function enable() {
      if (icon.naturalWidth === pixels && icon.naturalHeight === pixels) button.disabled = false;
    }
    if (icon.complete) enable();
    else icon.addEventListener('load', enable, { once: true });
    button.addEventListener('click', () => play(icon, animation));
  }

  function ease(t) {
    const u = Math.min(1, Math.max(0, t));
    return u * u * (3 - 2 * u);
  }

  function arc(t) {
    return Math.max(0, 4 * t * (1 - t));
  }

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function tile(ctx, i, tilt = 0) {
    const [x, y, angle, type] = pieces[i];
    const [w, h] = sizes[type];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180 + tilt);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function assemble(ctx, t) {
    const spread = ease((t + 0.2) / 0.39);
    const scale = 1 - 0.34 * spread * (1 - ease((t - 2.91) / 0.45));
    ctx.clearRect(-20, -20, 640, 640);
    ctx.save();
    ctx.translate(300, 300);
    ctx.scale(scale, scale);
    for (let k = 0; k < 3; k++) {
      for (const [beat, [i, turn]] of beats.entries()) {
        const movement = (t - 0.24 - beat * 0.16) / 0.4;
        const distance = spread * (1 - ease(movement));
        const light = arc(movement);
        const red = Math.round(121 * distance * (1 - light));
        const green = Math.round(64 + 110 * distance + 39 * light);
        const blue = Math.round(128 + 91 * distance + 62 * light);
        ctx.fillStyle = `rgb(${red} ${green} ${blue})`;
        ctx.save();
        ctx.translate(0, -160 * distance);
        ctx.rotate(turn * turn120);
        ctx.translate(-300, -300);
        tile(ctx, i, 0.45 * light ** 2);
        ctx.restore();
      }
      ctx.rotate(turn120);
    }
    ctx.restore();
  }

  function emblem(ctx, t) {
    const turn = ease((t - turnStart) / (turnEnd - turnStart));
    const glow = ease((t - turnEnd) / 0.34);
    ctx.save();
    ctx.fillStyle = `rgb(0 ${Math.round(mix(126, 64, glow))} ${Math.round(mix(202, 128, glow))})`;
    for (let k = 0; k < 3; k++) {
      for (let i = k === 0 ? 3 : 0; i < pieces.length; i++) tile(ctx, i);
      ctx.translate(300, 300);
      ctx.rotate(turn120);
      ctx.translate(-300, -300);
    }
    ctx.translate(pivotX, pivotY);
    ctx.rotate((turn - 1) * Math.PI);
    ctx.translate(-pivotX, -pivotY);
    ctx.fillStyle = navy;
    for (let i = 0; i < 3; i++) tile(ctx, i);
    ctx.restore();
    if (t < 1.22) {
      ctx.save();
      ctx.translate(pivotX, pivotY);
      const side = 18 + 3 * Math.sin(9 * t);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#ed1c24';
      ctx.lineWidth = 3;
      ctx.fillRect(-side / 2, -side / 2, side, side);
      ctx.strokeRect(-side / 2, -side / 2, side, side);
      ctx.restore();
    }
  }

  function sparkle(ctx, x, y, r, color) {
    if (r <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(0.14 * r, -0.14 * r, r, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
    ctx.restore();
  }

  function draw(ctx, t, icon) {
    const launch = (t - 0.52) / 0.61;
    const back = (t - 1.69) / 0.55;
    const hop = arc((t - 2.32) / 0.52);
    const dip = 7 * arc((t - 0.25) / 0.27) + 6 * arc((t - 2.24) / 0.09) + 3 * arc((t - 2.84) / 0.14);
    const top = iconY + dip - hop * 27;
    const joy = t > 2.24 && t < 3.12;
    const reveal = ease(t / 0.42) * (1 - ease((t - 3.35) / 0.38));
    ctx.clearRect(-20, -20, 640, 640);

    // 赤いボールを取り出した跡に頭の上面を描き足す。
    ctx.save();
    ctx.translate(iconX, top);
    ctx.scale(2, 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(icon, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(68, 8, 14, 14);
    for (const [x, y, w] of [
      [68, 14, 8],
      [76, 16, 6],
    ]) {
      ctx.fillStyle = '#3587ff';
      ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = '#abfffd';
      ctx.fillRect(x, y + 2, w, 20 - y);
    }
    if (t > 0.28 && t < 3.12) {
      ctx.fillStyle = '#00ffff';
      ctx.fillRect(34, 36, 6, 12);
      ctx.fillRect(74, 32, 6, 12);
      for (const [x, y] of [
        [34, 36],
        [74, 32],
      ]) {
        if (joy) {
          ctx.fillStyle = '#4d00b1';
          ctx.fillRect(x - 2, y + 4, 2, 4);
          ctx.fillRect(x, y + 2, 6, 2);
          ctx.fillRect(x + 6, y + 4, 2, 4);
        } else if (t < 0.49) {
          ctx.fillStyle = '#4d00b1';
          ctx.fillRect(x, y + 6, 6, 2);
        } else ctx.drawImage(icon, x, y, 6, 12, x + 2, y - 2, 6, 12);
      }
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = reveal;
    emblem(ctx, t);
    const done = t >= turnEnd;
    const pop = arc((t - turnEnd) / 0.35);
    ctx.translate(300, 414);
    ctx.scale(1 + 0.16 * pop, 1 + 0.16 * pop);
    ctx.fillStyle = navy;
    ctx.textAlign = 'right';
    ctx.font = 'bold 55px system-ui, sans-serif';
    ctx.fillText(done ? '83' : '82', 14, 0);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('手', 50, -2);
    ctx.restore();

    // 元画像の (75, 15) にある赤いボールが赤点を押し、頭へ戻る。
    const amount = Math.max(0, Math.min(1, launch, 1 - back));
    const bx = mix(iconX + 75 * 2, pivotX, amount);
    const by = mix(top + 15 * 2, pivotY, amount) - 83 * arc(launch) - 60 * arc(back);
    ctx.save();
    ctx.translate(bx, by);
    const size = 2 - 0.6 * amount;
    ctx.scale(size, size);
    ctx.imageSmoothingEnabled = false;
    // ドット絵の輪郭に沿って、ボールだけを2行ずつ切り出す。
    [4, 2, 0, 0, 0, 2, 4].forEach((edge, i) => {
      ctx.drawImage(icon, 68 + edge, 8 + i * 2, 14 - 2 * edge, 2, edge - 7, i * 2 - 7, 14 - 2 * edge, 2);
    });
    ctx.restore();

    const impact = (t - 1.13) / 0.36;
    if (impact > 0 && impact < 1) {
      ctx.save();
      ctx.strokeStyle = '#fa6d50';
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 1 - impact;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 14 + 40 * impact, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }
    for (const [x, y, delay] of [
      [174, 208, 0],
      [412, 167, 0.12],
      [439, 285, 0.04],
      [178, 334, 0.18],
    ]) {
      const p = (t - 2.22 - delay) / 0.69;
      sparkle(ctx, x, y - 25 * p, 18 * arc(p), '#ffb11b');
    }
  }

  function play(icon, animation) {
    if (document.querySelector('.author-move')) return;
    const rect = icon.getBoundingClientRect();
    const initial = rect.width / animation.size;
    const zoom = Math.min(1, (window.innerWidth - 12) / 640, (window.innerHeight - 12) / 640);
    if (zoom <= 0) return;

    const stage = document.createElement('div');
    stage.className = 'author-move';
    stage.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // 盤面の周囲に20ずつ余白を取り、回転中のピースも収める。
    ctx.setTransform(1.5, 0, 0, 1.5, 30, 30);
    stage.append(canvas);
    document.body.append(stage);
    icon.style.visibility = 'hidden';

    const controller = new AbortController();
    const { signal } = controller;
    stage.addEventListener('click', stop, { signal });
    for (const type of ['scroll', 'resize', 'pagehide']) window.addEventListener(type, stop, { signal });
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Tab' || event.key === 'Escape') stop();
        else if (
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          ['z', 'y', 'arrowleft', 'arrowright'].includes(event.key.toLowerCase())
        ) {
          // 演出の裏で本編の手順を進めたり戻したりしない。
          event.preventDefault();
        }
      },
      { signal, capture: true },
    );

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', stop, { signal });
    document.addEventListener('visibilitychange', stop, { signal });
    const reduced = motion.matches;
    const transition = 0.32;
    const duration = 2 * transition + 3.73;
    const start = performance.now();
    let frame;
    tick(start);

    function tick(now) {
      const elapsed = Math.max(0, (now - start) / 1000);
      if (elapsed >= duration) {
        stop();
        return;
      }
      const amount = reduced ? 1 : ease(Math.min(elapsed, duration - elapsed) / transition);
      // 盤面内のアイコンの左上と元の画像を合わせてから中央へ。
      const x = mix(rect.left - (animation.x + 20) * initial, (window.innerWidth - 640 * zoom) / 2, amount);
      const y = mix(rect.top - (animation.y + 20) * initial, (window.innerHeight - 640 * zoom) / 2, amount);
      stage.style.backgroundColor = `rgb(255 255 255 / ${amount})`;
      canvas.style.transform = `translate(${x}px, ${y}px) scale(${mix(initial, zoom, amount)})`;
      animation.paint(ctx, reduced ? animation.still : elapsed - transition, icon);
      if (reduced) frame = window.setTimeout(stop, 1200);
      else frame = requestAnimationFrame(tick);
    }

    function stop() {
      if (reduced) clearTimeout(frame);
      else cancelAnimationFrame(frame);
      controller.abort();
      stage.remove();
      icon.style.removeProperty('visibility');
    }
  }
})();
