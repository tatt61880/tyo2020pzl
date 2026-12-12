(function () {
  'use strict';

  const bands = document.getElementById('bands');
  const buttons = bands.querySelectorAll('button');
  const counter = document.getElementById('counter');
  const picker = document.getElementById('triple');
  const whiteBands = new Set(['A1', 'B1', 'C0', 'D0', 'E1', 'F1']);

  // 図1と図3は同じ帯を参照する。各方向の0番、1番の順に表示する。
  function showBands(board, directions) {
    const wires = board.querySelectorAll('.wires use');
    const labels = board.querySelectorAll('.active-labels use');
    wires.forEach((wire, i) => {
      const name = directions[Math.floor(i / 2)].toLowerCase() + (i % 2);
      wire.setAttribute('href', `#${board.dataset.board}-${name}`);
      labels[i].setAttribute('href', `#label-${name}`);
    });
  }

  function showDirection(direction) {
    for (const button of buttons) {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.dir === direction)
      );
    }
    for (const board of bands.querySelectorAll('.board')) {
      showBands(board, direction);
      const caption = board.parentElement.querySelector('[data-white]');
      const second =
        board.dataset.board === 'goal' && whiteBands.has(direction + '1');
      caption.textContent = direction + (second ? '1' : '0');
      caption.className = second ? 'y' : 'x';
    }
  }

  // 白い領域の中での順番は使わず、関係する2本をまとめて示す。
  function formatOrder(wire, order, y, z) {
    const relevant = order.filter((name) => name[0] === y || name[0] === z);
    if (!whiteBands.has(wire)) return relevant.join(' ');

    const white = relevant.filter((name) => whiteBands.has(name));
    relevant.splice(
      relevant.indexOf(white[0]),
      2,
      `◇{${white.sort().join('・')}}`
    );
    return relevant.join(' ');
  }

  function showTable(triple) {
    const [x, y, z] = triple;
    const board = counter.querySelector('.board');
    showBands(board, triple);
    counter.querySelectorAll('.key b').forEach((key, i) => {
      key.textContent = `${'XYZ'[i]} ＝ ${triple[i]}`;
    });

    const rows = counter.querySelector('.matrix').rows;
    const orders = counter.querySelectorAll('.orders div');
    const markers = board.querySelectorAll('.marker');
    rows[0].cells[1].textContent = z + '0';
    rows[0].cells[2].textContent = z + '1';
    for (let i = 0; i < 2; i++) {
      const wire = x + i;
      const path = document.getElementById(`goal-${wire.toLowerCase()}-path`);
      const order = path.dataset.order.split(' ');
      rows[i + 1].cells[0].textContent = wire;
      orders[i].querySelector('b').textContent = wire;
      orders[i].querySelector('span').textContent = formatOrder(
        wire,
        order,
        y,
        z
      );
      for (let j = 0; j < 2; j++) {
        const column = z + j;
        const index = order.indexOf(column);
        const white = whiteBands.has(wire) && whiteBands.has(column);
        const count = order
          .slice(0, index)
          .filter((name) => name[0] === y).length;
        rows[i + 1].cells[j + 1].textContent = white ? '＊' : count;

        // 折れ線の頂点は、辺の中点と菱形の中心（交点）が交互に並ぶ。
        const point = path.points.getItem(2 * index + 1);
        const marker = markers[2 * i + j];
        marker.setAttribute('transform', `translate(${point.x},${point.y})`);
        marker.querySelector('text').textContent = white ? '∗' : count;
      }
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => showDirection(button.dataset.dir));
  }
  picker.addEventListener('change', () => showTable(picker.value));
  showTable(picker.value);
  for (const controls of document.querySelectorAll('.controls')) {
    controls.hidden = false;
  }

  // 印刷時は本文の例に合わせ、印刷後に読者が選んでいた図に戻す。
  let directionBeforePrint;
  window.addEventListener('beforeprint', () => {
    const selected = bands.querySelector('[aria-pressed="true"]');
    directionBeforePrint = selected.dataset.dir;
    showDirection('A');
    showTable('ABC');
  });
  window.addEventListener('afterprint', () => {
    showDirection(directionBeforePrint);
    showTable(picker.value);
  });
})();
