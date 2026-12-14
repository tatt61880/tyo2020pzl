(function () {
  'use strict';

  // レベル12専用。証明ページの第2〜6節を、現在の盤面から数え直す。
  // 完成時、中央の白い領域を通る A〜F の帯番号。
  const goalWhite = [1, 1, 0, 0, 1, 1];
  // XYZ の表を左上・右上・左下・右下の順に読む。＊は白い領域内の自由な交点。
  const goals = {
    ABC: '11*2',
    ABD: '11*2',
    ABE: '011*',
    ABF: '001*',
    ACD: '01*2',
    ACE: '000*',
    ACF: '000*',
    ADE: '000*',
    ADF: '000*',
    AEF: '010*',
    BCD: '01*1',
    BCE: '000*',
    BCF: '000*',
    BDE: '000*',
    BDF: '000*',
    BEF: '010*',
    CDE: '0*11',
    CDF: '0*11',
    CEF: '0*12',
    DEF: '1*12',
  };

  // 同じ真ん中の方向 Y を持つ表では、XY の行と YZ の列をそれぞれ共有する。
  const byMiddle = Array.from({ length: 6 }, () => []);
  for (const [name, cells] of Object.entries(goals)) {
    const [x, y, z] = Array.from(name, (c) => 'ABCDEF'.indexOf(c));
    byMiddle[y].push({ x, z, goal: Array.from(cells, (c) => (c === '*' ? 1 : Number(c))) });
  }

  function readBands(starts, pairVertex, unusedFlags) {
    // position[a][b] は、帯 a が左端から何番目に帯 b と交わるか。
    const position = starts.map(() => []);
    const white = byMiddle.map(() => []);
    const seen = [];
    for (const [band, start] of starts.entries()) {
      let order = 0;
      for (let id = start; id !== -1; id = pairVertex[id ^ 2]) {
        const piece = Math.floor(id / 4);
        const other = seen[piece];
        if (!other) {
          seen[piece] = { band, order };
        } else {
          position[band][other.band] = order;
          position[other.band][band] = other.order;
          if (unusedFlags[piece]) {
            const a = Math.floor(other.band / 2);
            const b = Math.floor(band / 2);
            white[a][b] = other.band % 2;
            white[b][a] = band % 2;
          }
        }
        order++;
      }
    }
    return { position, white };
  }

  // X の帯上で Z と交わるまでに通った Y の本数。赤1手は表1枚の1マスを±1する。
  function readTable(position, x, y, z) {
    const cells = [];
    for (const i of [0, 1]) {
      const line = position[2 * x + i];
      for (const j of [0, 1]) {
        const end = line[2 * z + j];
        cells.push(Number(line[2 * y] < end) + Number(line[2 * y + 1] < end));
      }
    }
    return cells;
  }

  // 1列にあるXY交点4個のうち、Zより先に通る青い交点の個数を数える。
  // 白が緑の操作で隣の交点に移るとき、両者の間にZはない。よってこの個数は
  // 緑では不変で、赤1手で変わっても1。同じ考え方を行にも使う。
  function blue(a, b, side, middle) {
    return a + b - Number((side === 0 ? a : b) > middle);
  }

  function tableCost(cells, goal, white, x, y, z, row, col) {
    const costs = [];
    for (let k = 0; k < 4; k++) {
      const i = Math.floor(k / 2);
      const j = k % 2;
      const free = i === goalWhite[x] && j === goalWhite[z];
      // 白い交点では Y の白い帯が前後どちらに来てもよい。
      const target = free ? goalWhite[y] + Number(cells[k] > goalWhite[y]) : goal[k];
      let cost = Math.abs(cells[k] - target);
      // 指定された行・列から一度は1が消える。完成時にも1なら、離れて戻る必要がある。
      if ((i === row || j === col) && cells[k] === 1 && target === 1) cost = free ? 1 : 2;
      costs.push(cost);
    }

    function pairCost(a, b, side) {
      const now = blue(cells[a], cells[b], white[side][y], white[y][side]);
      const end = blue(goal[a], goal[b], goalWhite[side], goalWhite[y]);
      return Math.max(costs[a] + costs[b], Math.abs(now - end));
    }
    // 同じ赤を二重に数えないよう、行別と列別の大きい方だけを採る。
    return Math.max(pairCost(0, 2, x) + pairCost(1, 3, x), pairCost(0, 1, z) + pairCost(2, 3, z));
  }

  window.tyo2020pzl.getMoveLowerBound = (starts, pairVertex, unusedFlags) => {
    const { position, white } = readBands(starts, pairVertex, unusedFlags);
    let green = 0;
    let red = 0;
    for (const [y, tables] of byMiddle.entries()) {
      const changes = [];
      for (let other = 0; other < 6; other++) {
        if (other !== y && white[y][other] !== goalWhite[y]) changes.push(other);
      }
      green += changes.length;
      if (!tables.length) continue;
      const current = tables.map(({ x, z }) => readTable(position, x, y, z));

      // Y の白の番号を最後に変更するときの相手の帯番号を、最大2^5通り試す。
      const choice = [];
      let best = Infinity;
      for (let mask = 0; mask < 2 ** changes.length; mask++) {
        for (const [bit, other] of changes.entries()) choice[other] = (mask >> bit) & 1;
        let sum = 0;
        for (const [index, { x, z, goal }] of tables.entries()) {
          sum += tableCost(current[index], goal, white, x, y, z, choice[x], choice[z]);
        }
        best = Math.min(best, sum);
      }
      red += best;
    }
    return { red, green };
  };
})();
