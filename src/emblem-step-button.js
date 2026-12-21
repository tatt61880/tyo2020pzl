(function () {
  'use strict';

  window.initEmblemStepButton = function (button, step) {
    let timer;
    let pointerId = null;
    let key = null;

    function stop() {
      clearTimeout(timer);
      pointerId = null;
      key = null;
      button.classList.remove('is-held');
    }

    function advance(delay) {
      step();
      if (button.style.visibility === 'hidden') {
        stop();
        return;
      }
      timer = setTimeout(() => advance(140), delay);
    }

    function start() {
      button.classList.add('is-held');
      advance(400);
    }

    button.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || pointerId !== null || key !== null) return;
      pointerId = event.pointerId;
      button.setPointerCapture(pointerId);
      start();
    });

    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, (event) => {
        if (event.pointerId === pointerId) stop();
      });
    }

    button.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (event.repeat || key !== null || pointerId !== null) return;
      key = event.key;
      start();
    });
    button.addEventListener('keyup', (event) => {
      if (event.key === key) {
        event.preventDefault();
        stop();
      }
    });
    // ポインターとキーは押した時点で処理済み。支援技術などからのクリックはここで受け付ける。
    button.addEventListener('click', (event) => {
      if (event.detail === 0 && !event.pointerType) step();
    });
    button.addEventListener('blur', stop);
    window.addEventListener('blur', stop);
    window.matchMedia('(orientation: portrait)').addEventListener('change', stop);
    window.screen.orientation?.addEventListener('change', stop);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
    });
  };
})();
