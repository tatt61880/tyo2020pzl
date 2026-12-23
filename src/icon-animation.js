(function () {
  'use strict';

  // すべてのアイコンで、拡大・縮小と中断時の後始末を共通にする。
  window.initIconAnimation = function (selector, animation) {
    const button = document.querySelector(selector);
    if (!button) return;
    const icon = button.querySelector('img');
    const { pixels = 100 } = animation;
    function enable() {
      if (icon.naturalWidth === pixels && icon.naturalHeight === pixels) button.disabled = false;
    }
    if (icon.complete) enable();
    else icon.addEventListener('load', enable, { once: true });
    button.addEventListener('click', () => play(button, icon, animation));
  };

  function ease(t) {
    const u = Math.min(1, Math.max(0, t));
    return u * u * (3 - 2 * u);
  }

  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  function play(button, icon, animation) {
    if (document.querySelector('.author-move')) return;
    const { x: originX = 0, y: originY = 0, size = 600, duration = 3.73 } = animation;
    const rect = icon.getBoundingClientRect();
    const initial = rect.width / size;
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
    const source = button.firstElementChild;
    source.style.visibility = 'hidden';

    const controller = new AbortController();
    const { signal } = controller;
    stage.addEventListener('click', stop, { signal });
    for (const type of ['scroll', 'resize', 'pagehide', 'beforeprint']) window.addEventListener(type, stop, { signal });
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
    const total = 2 * transition + duration;
    const start = performance.now();
    let frame;
    tick(start);

    function tick(now) {
      const elapsed = Math.max(0, (now - start) / 1000);
      if (elapsed >= total) {
        stop();
        return;
      }
      const amount = reduced ? 1 : ease(Math.min(elapsed, total - elapsed) / transition);
      // 盤面内のアイコンの左上と元の画像を合わせてから中央へ。
      const x = mix(rect.left - (originX + 20) * initial, (window.innerWidth - 640 * zoom) / 2, amount);
      const y = mix(rect.top - (originY + 20) * initial, (window.innerHeight - 640 * zoom) / 2, amount);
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
      source.style.removeProperty('visibility');
    }
  }
})();
