(function () {
  'use strict';

  const title = document.getElementById('page-title');
  const header = title.closest('.page-header');
  // 文字の拡大でヘッダーが折り返しても、フォーカス先を隠さない。
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
  }).observe(header);

  // 証明ページから本編へ移動するリンクは、スクロール後もそのまま使う。
  const linksToGame = title.hasAttribute('href');

  function updateHeader() {
    const scrolled = window.scrollY > 0;
    header.classList.toggle('is-scrolled', scrolled);
    if (!linksToGame) title.toggleAttribute('href', scrolled);
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader);
  window.addEventListener('pageshow', updateHeader);

  if (linksToGame) return;
  title.addEventListener('click', (event) => {
    if (!title.hasAttribute('href') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.scrollTo({ top: 0 });
  });
})();
