(function () {
  'use strict';

  window.tyo2020pzl = window.tyo2020pzl ? window.tyo2020pzl : {};

  let level;
  let previousLevel;
  let num; // 盤面の辺の数。奇数レベルではレベルの2倍。
  let pieceNum;
  const sin = [];
  const cos = [];
  const nextId = [];
  let pointSize;

  const colorFillUnusedPiece = '#ddd';
  const colorStrokeUnusedPiece = '#aaa';
  const colorFillProperPieceDefault = '#0080d0';
  const colorFillNormalPieceDefault = '#004080';
  const colorStrokeTargetPiece = '#bb0';
  const colorFillTargetPiece = 'rgba(255, 255, 0, 0.5)';
  const colorFillPoint3 = 'rgba(255, 255, 255, 0.7)';
  const colorStrokePoint3 = '#f00';
  const colorFillPoint2 = '#0c0';
  const colorStrokePoint2 = '#070';
  const colorStrokeLozengeDefault = '#59d';
  const colorFillUnusedPieceIndexDefault = 'black';
  const colorFillProperPieceIndexDefault = 'yellow';
  const colorFillNormalPieceIndexDefault = 'yellow';
  let colorFillProperPiece = colorFillProperPieceDefault;
  let colorFillNormalPiece = colorFillNormalPieceDefault;
  let colorStrokeLozenge = colorStrokeLozengeDefault;
  let colorFillUnusedPieceIndex = colorFillUnusedPieceIndexDefault;
  let colorFillProperPieceIndex = colorFillProperPieceIndexDefault;
  let colorFillNormalPieceIndex = colorFillNormalPieceIndexDefault;

  let dataCurrent = '';
  let history = [];
  let historyIndex = 0;
  let pendingHistory = null;
  let playbackTimer = null;
  let firstCompletion = null;

  const OptionType = {
    checkbox: 1,
    radio: 2,
  };

  // for Options
  const options = {};
  const optionSettings = {
    target: { type: OptionType.radio, onchange: onOptionTargetChanged },
    shape: { type: OptionType.radio, onchange: onOptionShapeChanged },

    coloredProperPieces: { type: OptionType.checkbox, onchange: draw },
    showPoints: { type: OptionType.checkbox, onchange: draw },
    showLozenges: { type: OptionType.checkbox, onchange: draw },
    showUnusedPieces: { type: OptionType.checkbox, onchange: draw },
    showIndex: { type: OptionType.checkbox, onchange: draw },
    showLines: { type: OptionType.checkbox, onchange: draw },
    animateTurns: { type: OptionType.checkbox, onchange: cancelTurnAnimations },
  };

  const elems = {
    currentStatus: {},
    bandDirection: { change: updateBands },
    showLowerBound: { change: updateBands },
    lowerBound: {},
    totalBound: {},
    buttonHint: { click: toggleHint },
    hintText: {},
    finish: {},
    buttonTweet: {},
    buttonTweet2: {},
    buttonLoad: { click: onButtonClickSavedataLoad },
    buttonRestoreHistory: { click: restorePendingHistory },
    buttonCopyText: {},
    buttonCopyUrl: {},
    buttonUndo: {},
    buttonRedo: {},
    buttonHistoryStart: { click: () => goToHistoryStep(0) },
    buttonHistoryPlay: { click: () => setHistoryPlaying(playbackTimer === null) },
    historySeek: {
      pointerdown: () => goToHistoryStep(historyIndex),
      input: (event) => goToHistoryStep(event.currentTarget.valueAsNumber),
    },
    buttonHistoryEnd: { click: () => goToHistoryStep(history.length) },
    historySpeed: {
      change: () => {
        if (playbackTimer !== null) startPlaybackTimer();
      },
    },
    textareaSavedata: {
      focus: stopAutoMoves,
      input: () => {
        if (pendingHistory) pendingHistory.draft = elems.textareaSavedata.value;
        updateCopyButton();
      },
    },

    buttonDefaultColor: { click: onButtonClickDefaultColor },
    buttonResetShape: { click: () => document.getElementById('options-shape-default').click() },
    buttonRandom: {},
    buttonRandomInterval: { click: toggleRandom },
    rangeRandom: { change: onRandomSpeedChanged, input: onRandomSpeedChanged },

    canvasForColor: {},
    currentColor: {},
  };

  let clickCount = { total: 0, red: 0, green: 0 };
  let completedFlag = false;

  let boardMain;
  let boardTarget;
  let centerX;
  let centerY;

  let scale;
  const r = [];
  const rr = [];
  const L = [];
  const rects = [];

  const rectTypes = [];
  const rots = [];
  // rots は接続判定にも使うため、画像の半回転は別に記録する。
  const halfTurns = [];
  const cxs = [];
  const cys = [];
  const unusedFlags = [];
  const properFlags = [];
  const properFlagsTarget = [];

  const pairVertex = [];

  // 完成状態用
  const targetRectTypes = [];
  const targetRots = [];
  const targetCxs = [];
  const targetCys = [];
  const targetUnusedFlags = [];

  let pendingImageUrl = null;
  let bShapeImage = false;
  let imageUrl = null;

  window.addEventListener('DOMContentLoaded', onLoad);

  function updateButtonPressed(event) {
    if (!event.isPrimary || event.pointerType === 'mouse') return;
    const button = event.target.closest?.('button, a.share-button, .shape-picker label, .shape-file');
    button?.classList.toggle('is-held', event.type === 'pointerdown' && event.button === 0);
  }

  function toKebabCase(name) {
    return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  }

  function initEventListener() {
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) {
      document.addEventListener(type, updateButtonPressed);
    }
    for (const elemName in elems) {
      const elem = document.getElementById(toKebabCase(elemName));
      const elemInfo = elems[elemName];
      for (const key in elemInfo) {
        elem.addEventListener(key, elemInfo[key], false);
      }

      elems[elemName] = elem;
    }
    initRepeatControls();
    initCopyButton(elems.buttonCopyText, () => elems.textareaSavedata.value);
    initCopyButton(elems.buttonCopyUrl, () => boardUrl(dataCurrent));

    // 縦横の切り替えで訂正中の欄が見えなくなったときだけ表示位置を補う。
    window.matchMedia('(orientation: portrait)').addEventListener('change', () => {
      const textarea = elems.textareaSavedata;
      if (document.activeElement === textarea && textarea.selectionStart !== textarea.selectionEnd) {
        textarea.scrollIntoView({ block: 'nearest' });
      }
    });

    const myFile = document.getElementById('my-file');
    myFile.addEventListener('change', () => loadShapeImage(myFile.files[0]));
  }

  function loadShapeImage(file, restoring = false) {
    if (!file) return;
    // 読み込みが成功するまでは今の模様とそのURLを保持する。
    cancelPendingImage();
    const myImg = new Image();
    const blobUrl = window.URL.createObjectURL(file);
    pendingImageUrl = blobUrl;
    myImg.onload = function () {
      if (pendingImageUrl !== blobUrl) return;
      pendingImageUrl = null;
      removeShapeImage();
      imageUrl = blobUrl;
      const selected = document.querySelector('input[name="options-shape"]:checked');
      if (selected) selected.checked = false;
      bShapeImage = true;
      myImg.alt = '';
      myImg.title = file.name;
      document.getElementById('current-shape').replaceChildren(myImg, '画像');
      draw();
    };
    myImg.onerror = function () {
      if (pendingImageUrl !== blobUrl) return;
      cancelPendingImage();
      document.getElementById('my-file').value = '';
      if (!restoring) window.alert('この画像を読み込めませんでした。別の画像を選択してください。');
    };
    myImg.src = blobUrl;
  }

  function readOptions() {
    let changed = false;
    for (const [name, setting] of Object.entries(optionSettings)) {
      const id = `options-${toKebabCase(name)}`;
      const value =
        setting.type === OptionType.checkbox
          ? document.getElementById(id).checked
          : (document.querySelector(`input[name="${id}"]:checked`)?.value ?? '');
      if (options[name] !== value) {
        options[name] = value;
        changed = true;
      }
    }
    return changed;
  }

  function initOptions() {
    readOptions();
    for (const [name, setting] of Object.entries(optionSettings)) {
      const id = `options-${toKebabCase(name)}`;
      const checkbox = setting.type === OptionType.checkbox;
      const controls = checkbox ? [document.getElementById(id)] : document.getElementsByName(id);
      for (const elem of controls) {
        elem.addEventListener('change', () => {
          options[name] = checkbox ? elem.checked : elem.value;
          setting.onchange();
        });
      }
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const animateTurns = document.getElementById('options-animate-turns');
    function syncTurnPreference() {
      // 手動で切り替えた後は、端末の設定よりチェック状態を優先する。
      animateTurns.defaultChecked = !reducedMotion.matches;
      options.animateTurns = animateTurns.checked;
      if (!options.animateTurns) cancelTurnAnimations();
    }
    syncTurnPreference();
    reducedMotion.addEventListener('change', syncTurnPreference);
  }

  // 「戻る」で文書が作り直されても、再生位置より先の手順と未読込の入力を区別して残す。
  function savePageState() {
    stopAutoMoves();
    // 復元前にもう一度ページを離れても、空の盤面で元の手順を上書きしない。
    const text = elems.textareaSavedata.value;
    const state = pendingHistory ?? {
      level,
      moves: history.map((entry) => entry.token).join(''),
      index: historyIndex,
      draft: text === dataCurrent ? null : text,
    };
    try {
      const entry = window.navigation?.currentEntry;
      if (entry) window.navigation.updateCurrentEntry({ state: { ...entry.getState(), puzzle: state } });
      else window.history.replaceState({ ...window.history.state, puzzle: state }, '');
    } catch (error) {
      console.warn('ページ履歴に手順を保存できませんでした。', error);
    }
  }

  function setupHeader() {
    const title = document.getElementById('page-title');
    const header = title.closest('header');
    // 文字の拡大でヘッダーが折り返しても、フォーカス先を隠さない。
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
    }).observe(header);

    function updateTitleLink() {
      title.toggleAttribute('href', window.scrollY > 0);
    }
    updateTitleLink();
    window.addEventListener('scroll', updateTitleLink);
    window.addEventListener('pageshow', updateTitleLink);
    title.addEventListener('click', (event) => {
      if (!title.hasAttribute('href') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      window.scrollTo({ top: 0 });
    });
  }

  function onLoad() {
    setupHeader();
    initOptions();
    initEventListener();

    let dataLoad;
    // analyzing url
    {
      const params = new URLSearchParams(location.search);
      level = params.has('level') ? Number(params.get('level')) : 12;
      // 31〜50はURLからのみ開ける隠しレベル。
      const MAX_SELECTABLE_LEVEL = 30;
      const MAX_LEVEL = 50;
      if (!Number.isInteger(level) || level < 4 || level > MAX_LEVEL) {
        window.alert('指定されたレベルは無効です。レベル12を読み込みます。');
        // 移動前のレベルのセーブデータを別の盤面で再生しない。
        location.search = '?level=12';
        return;
      }
      previousLevel = level;
      dataLoad = params.get('s') || '';
      if (params.has('s')) setSectionExpanded('savedata', true);

      if (level !== 12) {
        const titleLevel = document.getElementById('title-level');
        titleLevel.textContent = `Lv. ${level}`;
        titleLevel.hidden = false;
      }
      document.getElementById('current-level').value = String(level);
      const selectLevel = document.getElementById('select-level');
      for (let i = 4; i <= MAX_SELECTABLE_LEVEL; i++) {
        selectLevel.add(new Option(`レベル${i}`, String(i)));
      }
      selectLevel.value = String(Math.min(level, MAX_SELECTABLE_LEVEL));
    }

    document.getElementById('hint').hidden = level !== 6;
    document.getElementById('band-controls').hidden = level !== 12;
    boardMain = document.getElementById('board-main');
    boardTarget = document.getElementById('board-target');
    boardMain.addEventListener('click', onClick);

    updateTargetLocation();
    initShapePicker();

    init();
    const maxLength = 10000;
    const returning = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    const entry = returning ? (window.navigation?.currentEntry?.getState()?.puzzle ?? window.history.state?.puzzle) : null;
    const saved =
      entry?.level === level && typeof entry.moves === 'string' && Number.isInteger(entry.index) && entry.index >= 0 ? entry : null;
    if (saved) dataLoad = saved.moves;
    // WebKit では pagehide の時点で replaceState しても移動前の履歴に反映されない。
    window.addEventListener(window.navigation?.currentEntry ? 'pagehide' : 'beforeunload', savePageState);
    window.addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) return;
        // フォームの復元は DOMContentLoaded よりも後になることがある。
        if (readOptions()) {
          updateTargetLocation();
          draw();
        }
        if (!imageUrl && !pendingImageUrl) {
          // ブラウザーがファイルの選択を復元しなかった場合は、通常の模様に戻す。
          const file = document.getElementById('my-file').files[0];
          if (file) loadShapeImage(file, true);
          else showCurrentShape();
        }
        updateBands();
        updateRandomSpeed();
        elems.historySeek.value = historyIndex;
        if (pendingHistory) {
          elems.textareaSavedata.value = pendingHistory.draft ?? pendingHistory.moves;
        } else if (saved && saved.draft !== null) {
          elems.textareaSavedata.value = saved.draft;
        }
        updateCopyButton();
      },
      { once: true },
    );
    const length = dataLoad.length;
    if (length === 0) {
      refreshState();
    } else if (length < maxLength) {
      elems.textareaSavedata.value = dataLoad;
      loadData(dataLoad, saved?.index);
    } else if (saved) {
      pendingHistory = { ...saved };
      setSectionExpanded('savedata', true);
      elems.buttonRestoreHistory.hidden = false;
      elems.textareaSavedata.value = saved.draft ?? saved.moves;
      refreshState({ updateText: false });
    } else {
      window.alert(`読み込もうとしたデータは${length}文字のデータです。
  ${maxLength}文字以上のデータは自動では読み込みません。
  （処理に時間がかかる可能性があるためです。）
  読み込みたい場合は、セーブデータからロードしてください。`);
      elems.textareaSavedata.value = dataLoad;
      refreshState({ updateText: false });
    }
  }

  function initScale() {
    centerX = boardMain.viewBox.baseVal.width / 2;
    centerY = boardMain.viewBox.baseVal.height / 2;
    // レベル4の正方形は上下左右の頂点が切れないように縮小する。
    scale = level === 4 ? centerX / 3 : (centerX * 3) / 2 / level;
    pointSize = (10 * scale) / 25;
    if (pointSize > 15) pointSize = 15;
    if (pointSize < 4) pointSize = 4;
  }

  function updateTargetLocation() {
    document.getElementById('div-target-board').hidden = options.target !== 'other';
  }

  function initShapePicker() {
    for (const radio of document.getElementsByName('options-shape')) {
      const label = radio.labels[0];
      label.title = radio.getAttribute('aria-label');
      label.append(radio.value === 'none' ? label.title : createShapeSample(radio.value));
    }
    showCurrentShape();
  }

  function showCurrentShape() {
    const radio = document.querySelector(`input[name="options-shape"][value="${options.shape}"]`);
    radio.checked = true;
    const label = radio.labels[0];
    const icon = label.querySelector('svg');
    const current = document.getElementById('current-shape');
    current.replaceChildren(label.title);
    if (icon) current.prepend(icon.cloneNode(true));
  }

  function getPieceVertices() {
    const pieceVertexX = [];
    const pieceVertexY = [];
    for (let idx = 0; idx < pieceNum; idx++) {
      const x = rects[rectTypes[idx]].w / 2;
      const y = rects[rectTypes[idx]].h / 2;
      const cx = cxs[idx];
      const cy = cys[idx];
      const rot = rots[idx];
      const c = cos[rot];
      const s = sin[rot];
      const xc = x * c;
      const xs = x * s;
      const yc = y * c;
      const ys = y * s;
      pieceVertexX[idx] = [cx + xc - ys, cx - xc - ys, cx - xc + ys, cx + xc + ys];
      pieceVertexY[idx] = [cy + xs + yc, cy - xs + yc, cy - xs - yc, cy + xs - yc];
    }
    return { pieceVertexX, pieceVertexY };
  }

  function initializePairVertices() {
    const { pieceVertexX, pieceVertexY } = getPieceVertices();

    for (let i = 0; i < pieceNum * 4; i++) {
      pairVertex[i] = -1;
    }

    for (let piece1id = 0; piece1id < pieceNum; piece1id++) {
      for (let point1id = 0; point1id < 4; point1id++) {
        if (pairVertex[piece1id * 4 + point1id] !== -1) continue;
        const point1X = pieceVertexX[piece1id][point1id];
        const point1Y = pieceVertexY[piece1id][point1id];
        for (let piece2id = piece1id + 1; piece2id < pieceNum; piece2id++) {
          for (let point2id = 0; point2id < 4; point2id++) {
            if (nearlyEqual(point1X, pieceVertexX[piece2id][point2id]) && nearlyEqual(point1Y, pieceVertexY[piece2id][point2id])) {
              pairVertex[piece1id * 4 + point1id] = piece2id * 4 + point2id;
              pairVertex[piece2id * 4 + point2id] = piece1id * 4 + point1id;
              // goto
              piece2id = pieceNum;
              break;
            }
          }
        }
      }
    }
  }

  function initializeOddState(points) {
    // 正2N角形のN方向から2方向を選ぶごとに菱形が1枚できる。
    // 真上の頂点から扇状に並べ、完成時に内側の層を作る菱形を白くする。
    const whiteLayers = Math.max(1, Math.floor(level / 6));
    const top = centerY - scale / sin[1];
    let idx = 0;
    for (let i = 0; i < level - 1; i++) {
      let x = centerX + points[i].x;
      let y = top + points[i].y;
      for (let j = i + 1; j < level; j++) {
        const gap = j - i;
        // 第k層の2方向の差は、向きにより2kまたはN−2k。
        const layer = gap % 2 === 0 ? gap / 2 : (level - gap) / 2;
        rectTypes[idx] = Math.min(gap, level - gap) - 1;
        rots[idx] = i + j + 1 + (2 * gap > level ? level : 0);
        cxs[idx] = x + points[j].x;
        cys[idx] = y + points[j].y;
        halfTurns[idx] = false;
        unusedFlags[idx] = layer <= whiteLayers;
        idx++;
        x += 2 * points[j].x;
        y += 2 * points[j].y;
      }
    }

    // 完成見本は中心から各層にN枚ずつ。層ごとに半区画ずらして輪を作る。
    idx = 0;
    for (let layer = 1; layer <= (level - 1) / 2; layer++) {
      const gap = 2 * layer;
      const radius = (2 * scale * sin[gap] * cos[2]) / sin[2];
      for (let i = 0; i < level; i++) {
        const theta = (num + gap + 4 * i + 1) % (2 * num);
        targetRectTypes[idx] = Math.min(gap, level - gap) - 1;
        targetRots[idx] = (theta + (2 * gap > level ? level : 0)) % (2 * num);
        targetCxs[idx] = centerX + radius * cos[theta];
        targetCys[idx] = centerY + radius * sin[theta];
        targetUnusedFlags[idx] = layer <= whiteLayers;
        idx++;
      }
    }
  }

  function initializeEvenState() {
    r[0] = L[num / 2 - 2];
    for (let i = 1; i < num / 2 - 1; i++) {
      r[i] =
        Math.pow(
          Math.pow(r[i - 1] + rects[i - 1].w / 2.0, 2.0) + Math.pow(rects[i - 1].h / 2.0, 2.0) - Math.pow(rects[i].h / 2.0, 2.0),
          0.5,
        ) +
        rects[i].w / 2.0;
    }
    rr[0] = L[num / 2 - 1] / 2.0;
    for (let i = 1; i < num / 2; i++) {
      rr[i] = Math.pow(
        Math.pow(Math.pow(Math.pow(rr[i - 1], 2.0) - Math.pow(rects[i - 1].h / 2.0, 2.0), 0.5) + rects[i - 1].w, 2.0) +
          Math.pow(rects[i - 1].h / 2.0, 2.0),
        0.5,
      );
    }

    const rotX = centerX;
    const rotY = (Math.pow(Math.pow(rr[num / 2 - 1], 2.0) - Math.pow(r[0] / 2.0, 2.0), 0.5) + rects[0].h / 2.0) / 2.0;
    const rotY1 = centerY + rotY;
    const rotY2 = centerY - rotY;

    for (let j = 0; j < num / 2 - 1; j++) {
      for (let i = 0; i < num; i++) {
        const index = i * 2 + (j % 2);
        const rot = index;
        const cx = r[j] * cos[rot] + centerX;
        const cy = r[j] * sin[rot] + centerY;

        const idx = j * num + i;
        rectTypes[idx] = 4 * j < num - 2 ? j : num / 2 - 2 - j;
        cxs[idx] = cx;
        cys[idx] = cy;
        halfTurns[idx] = false;
        rots[idx] = 4 * j < num - 2 ? rot : (rot + num / 2) % (2 * num);
        unusedFlags[idx] = false;
        if (j + 1 < index && index < num - j) {
          // 下側の小円内のピース
          cxs[idx] = 2 * rotX - cxs[idx];
          cys[idx] = 2 * rotY1 - cys[idx];
        } else if (num + j < index && index < 2 * num - j) {
          // 上側の小円内のピース
          unusedFlags[idx] = true;
          cxs[idx] = 2 * rotX - cxs[idx];
          cys[idx] = 2 * rotY2 - cys[idx];
        }
      }
    }
  }

  // 方向ごとに平行な辺をつないだ帯が2本ある。片方を内側、もう片方を外側とする。
  // 内側同士の交点は白い菱形。外側の帯をたどれば、藍色の菱形をすべて配置できる。
  function setRingTargetState() {
    // 穴の中心のずれは、各方向の単位ベクトルに符号を付けた和の -1/2 倍。
    // 2のべき乗では最も中心に近い位置を採用する。4だけは初期位置の反対側にする。
    const closest = { 4: '--', 8: '-++-', 16: '-++--++-', 32: '+--+-++--++-+--+' }[num];
    const count = num / 2;
    // count = block × 奇数。block 本おきに符号を交互にすると正奇数角形の辺の和が0になる。
    const block = count & -count;
    const bands = Array.from({ length: count }, (_, i) => {
      const positive = closest ? closest[i] === '+' : Math.floor(i / block) % 2 === 0;
      return { side: positive ? 1 : -1, x: scale * cos[2 * i + 1], y: scale * sin[2 * i + 1] };
    });

    function crossings(i) {
      // 各帯を、その辺方向を法線とする直線で表す。外側は単位円、内側は小円に接する。
      // 内側同士の交点がすべて単位円の内側に入るように半径を選び、穴を正多角形に保つ。
      const radius = sin[1] / 2;
      const order = [];
      for (let j = 0; j < count; j++) {
        if (j === i) continue;
        const angle = (2 * (j - i) + 2 * num) % (2 * num);
        const offset = bands[i].side * cos[angle];
        for (const outer of [false, true]) {
          const distance = bands[j].side * (outer ? 1 : radius);
          order.push({ j, outer, position: (distance - offset) / sin[angle] });
        }
      }
      return order.sort((a, b) => a.position - b.position);
    }

    let idx = 0;
    for (const [i, band] of bands.entries()) {
      // 盤面の右半周にある帯の入口（辺の中点）から、反対側までたどる。
      let x = centerX + band.side * band.x;
      let y = centerY + band.side * band.y;
      for (const [j, other] of bands.entries()) {
        x += 2 * Math.sign(i - j) * other.x;
        y += 2 * Math.sign(i - j) * other.y;
      }
      for (const { j, outer } of crossings(i)) {
        const dx = Math.sign(j - i) * bands[j].x;
        const dy = Math.sign(j - i) * bands[j].y;
        // 外側同士の交点は2度通るため、先に通ったときだけ記録する。
        if (!outer || i < j) {
          const gap = Math.abs(i - j);
          targetRectTypes[idx] = Math.min(gap, count - gap) - 1;
          targetRots[idx] = i + j + 1 + (2 * gap > count ? count : 0);
          targetCxs[idx] = x + dx;
          targetCys[idx] = y + dy;
          targetUnusedFlags[idx] = false;
          idx++;
        }
        x += 2 * dx;
        y += 2 * dy;
      }
    }
    // 穴の内側の白い菱形は完成判定に使わない。
    targetUnusedFlags.length = pieceNum;
    targetUnusedFlags.fill(true, idx);
  }

  function setOlympicTargetState() {
    const rot1X = [];
    const rot1Y = [];
    const rot2X = [];
    const rot2Y = [];

    const rx1 = 0.0;
    const ry1 = (Math.pow(Math.pow(rr[num / 2 - 1], 2.0) - Math.pow(r[0] / 2.0, 2.0), 0.5) + rects[0].h / 2.0) / 2.0;

    let theta;
    for (let i = 0; i < 3; i++) {
      theta = (i * 2 * num) / 3.0;
      rot1X[i] = centerX + rx1 * cos[theta] - ry1 * sin[theta];
      rot1Y[i] = centerY + rx1 * sin[theta] + ry1 * cos[theta];
    }

    const rx2A = L[num / 6] / 2.0;
    const ry2A = -Math.pow(Math.pow(rr[num / 6], 2.0) - Math.pow(rx2A, 2.0), 0.5);
    const rx2BBB = -rx2A;
    const ry2BBB = ry2A;

    theta = 2;
    const rx2BB = rx2BBB * cos[theta] - ry2BBB * sin[theta];
    const ry2BB = rx2BBB * sin[theta] + ry2BBB * cos[theta];

    theta = num / 3;
    const cxB = rot1X[2] - centerX;
    const cyB = rot1Y[2] - centerY;
    const rx2B = (rx2BB - cxB) * cos[theta] - (ry2BB - cyB) * sin[theta] + cxB;
    const ry2B = (rx2BB - cxB) * sin[theta] + (ry2BB - cyB) * cos[theta] + cyB;
    const rx2 = (rx2A + rx2B) / 2;
    const ry2 = (ry2A + ry2B) / 2;
    for (let i = 0; i < 3; i++) {
      theta = (((i + 1) * 2 * num) / 3) % (2 * num);
      rot2X[i] = centerX + rx2 * cos[theta] - ry2 * sin[theta];
      rot2Y[i] = centerY + rx2 * sin[theta] + ry2 * cos[theta];
    }

    for (let j = 0; j < num / 2 - 1; j++) {
      for (let i = 0; i < num; i++) {
        const index = i * 2 + (j % 2);
        let typeNum = 0;
        let unusedFlag = false;
        if (j + 1 < index && index < j + 1 + (num / 6) * 2 && index < num - j) {
          typeNum = 1;
        } else if (j + 1 < index - (num * 2) / 3 && index - (num * 2) / 3 < j + 1 + (num / 6) * 2 && index - (num * 2) / 3 < num - j) {
          typeNum = 2;
        } else if (j + 1 < index - (num * 4) / 3 && index - (num * 4) / 3 < j + 1 + (num / 6) * 2 && index - (num * 4) / 3 < num - j) {
          typeNum = 3;
        } else if (j + 1 < index && index < num - j) {
          typeNum = 1;
          unusedFlag = true;
        } else if (j + 1 < index - (num * 2) / 3 && index - (num * 2) / 3 < num - j) {
          typeNum = 2;
          unusedFlag = true;
        } else if (j + 1 < index - (num * 4) / 3 && index - (num * 4) / 3 < num - j) {
          typeNum = 3;
          unusedFlag = true;
        } else if (j + 1 < index + (num * 2) / 3 && index + (num * 2) / 3 < num - j) {
          typeNum = 1;
          unusedFlag = true;
        }

        const idx = j * num + i;
        let rot = index;
        let cx = r[j] * cos[rot] + centerX;
        let cy = r[j] * sin[rot] + centerY;

        const posIdx = typeNum - 1;
        if (typeNum !== 0) {
          const rotAdd = num / 3;
          const cxOld = cx;
          const cyOld = cy;
          cx = (cxOld - rot1X[posIdx]) * cos[rotAdd] - (cyOld - rot1Y[posIdx]) * sin[rotAdd] + rot1X[posIdx];
          cy = (cxOld - rot1X[posIdx]) * sin[rotAdd] + (cyOld - rot1Y[posIdx]) * cos[rotAdd] + rot1Y[posIdx];
          rot += rotAdd;
        }

        for (let n = 0; n < 3; n++) {
          if (j + 1 < index - (num * 2 * n) / 3 && index - (num * 2 * n) / 3 < num / 3 + 1 - j) {
            unusedFlag = false;
            const rotAdd = num;
            const cxOld = cx;
            const cyOld = cy;
            cx = (cxOld - rot2X[posIdx]) * cos[rotAdd] - (cyOld - rot2Y[posIdx]) * sin[rotAdd] + rot2X[posIdx];
            cy = (cxOld - rot2X[posIdx]) * sin[rotAdd] + (cyOld - rot2Y[posIdx]) * cos[rotAdd] + rot2Y[posIdx];
            rot += rotAdd;
          }
        }
        rot %= 2 * num;

        targetRectTypes[idx] = 4 * j < num - 2 ? j : num / 2 - 2 - j;
        targetRots[idx] = 4 * j < num - 2 ? rot : (rot + num / 2) % (2 * num);
        targetCxs[idx] = cx;
        targetCys[idx] = cy;
        targetUnusedFlags[idx] = unusedFlag;
      }
    }
  }

  function initRepeatControls() {
    const firstRepeatDelayMs = 400;
    const repeatIntervalMs = 140;
    const { buttonUndo, buttonRedo, buttonRandom } = elems;
    const repeatButtons = [buttonUndo, buttonRedo, buttonRandom];
    let held = null;

    function stepButton(button) {
      if (button === buttonRandom) moveRandom();
      else stepHistory(button);
    }

    function stopRepeat() {
      if (!held) return;
      clearTimeout(held.timer);
      held.button.classList.remove('is-held');
      held = null;
    }

    function startRepeat(button, { code, key, pointerId }) {
      if (button.disabled) return;
      button.classList.add('is-held');
      held = {
        button,
        key: code || key?.toLowerCase(),
        pointerId,
        timer: null,
      };
      step(firstRepeatDelayMs);

      function step(delay) {
        held.timer = setTimeout(() => step(repeatIntervalMs), delay);
        stepButton(button);
        if (button.disabled) stopRepeat();
      }
    }

    document.addEventListener(
      'pointerdown',
      (event) => {
        if (event.isPrimary && event.button === 0) stopRepeat();
      },
      true,
    );
    for (const button of repeatButtons) {
      button.addEventListener('blur', stopRepeat);
      button.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        button.focus({ preventScroll: true });
        // ボタンの外でも、押し始めた指を離すまで長押しを続ける。
        button.setPointerCapture(event.pointerId);
        startRepeat(button, event);
      });
      // 初回のタップでも detail が 0 になることがある。ポインターは押した時点で処理済み。
      button.addEventListener('click', (event) => {
        if (event.detail === 0 && !event.pointerType) stepButton(button);
      });
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      document.addEventListener(
        type,
        (event) => {
          if (event.pointerId === held?.pointerId) stopRepeat();
        },
        true,
      );
    }

    document.addEventListener('keydown', (event) => {
      if (!event.repeat) stopRepeat();
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        event.target.closest?.('textarea, [contenteditable]')
      )
        return;
      const key = event.key.toLowerCase();
      // スライダーや選択欄では左右キーをブラウザの操作に残す。
      const isArrow = key === 'arrowleft' || key === 'arrowright';
      if (isArrow && event.target.closest?.('select, input[type="range"], input[type="radio"]')) return;
      let button;
      if (key === 'z' || key === 'arrowleft') {
        button = buttonUndo;
      } else if (key === 'y' || key === 'arrowright') {
        button = buttonRedo;
      } else if ((key === ' ' || key === 'enter') && repeatButtons.includes(event.target)) {
        button = event.target;
      } else {
        return;
      }
      if (button.disabled) return;
      event.preventDefault();
      if (!event.repeat) startRepeat(button, event);
    });
    document.addEventListener('keyup', (event) => {
      const key = event.code || event.key.toLowerCase();
      if (key === held?.key) stopRepeat();
    });
    document.addEventListener('focusin', stopRepeat);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopRepeat();
        setHistoryPlaying(false);
      }
    });
    window.addEventListener('blur', stopRepeat);
    window.matchMedia('(orientation: portrait)').addEventListener('change', stopRepeat);
    window.screen.orientation?.addEventListener('change', stopRepeat);
  }

  function init() {
    // コンソールからレベルを変更して初期化した場合もURLを合わせる。
    if (level !== previousLevel) {
      location.search = `?level=${level}`;
      return;
    }
    num = level % 2 === 0 ? level : 2 * level;
    initScale();

    {
      clickCount = { total: 0, red: 0, green: 0 };
      completedFlag = false;
      firstCompletion = null;
      history = [];
      historyIndex = 0;
    }

    pieceNum = level % 2 === 0 ? (num * num) / 2 - num : (level * (level - 1)) / 2;
    for (let i = 0; i < pieceNum * 4; i++) {
      nextId[i] = (i & 3) === 3 ? i - 3 : i + 1;
    }
    for (let i = 0; i < 2 * num; i++) {
      sin[i] = Math.sin((i * Math.PI) / num);
      cos[i] = Math.cos((i * Math.PI) / num);
    }

    dataCurrent = '';

    const points = [];
    for (let i = 0; i < num; i++) {
      // 奇数レベルでは初期配置と完成見本をともに時計回りに90°/N回し、左右対称にする。
      const angle = 2 * i + (level % 2);
      points[i] = { x: scale * cos[angle], y: scale * sin[angle] };
    }
    for (let i = 0; i < num / 2; i++) {
      const dx = points[0].x - points[i + 1].x;
      const dy = points[0].y - points[i + 1].y;
      L[i] = Math.sqrt(dx * dx + dy * dy);
    }
    for (let i = 0; i < num / 2 - 1; i++) {
      rects[i] = { w: L[num / 2 - 2 - i], h: L[i] };
    }

    if (level % 2 === 1) {
      initializeOddState(points);
    } else {
      initializeEvenState();
      if (num % 6 === 0) setOlympicTargetState();
      else setRingTargetState();
    }
    initializePairVertices();
    calcClickPoints();
    initProperFlags();
  }

  function svg(tag, attrs = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  // 菱形の頂点を (±1, 0), (0, ±1) として形を定義する。
  // 直線の模様は座標だけを伸縮し、細長いピースでも輪郭の太さを一定に保つ。
  function polygonPath(shape, w, h) {
    function polygon(points) {
      return 'M' + points.map(([x, y]) => `${x * w},${y * h}`).join(' ') + 'Z';
    }
    function diamond(x, y, radius) {
      return polygon([
        [x, y + radius],
        [x + radius, y],
        [x, y - radius],
        [x - radius, y],
      ]);
    }
    switch (shape) {
      case 'octagram':
        return polygon([
          [0, 1],
          [0.5, -0.5],
          [-1, 0],
          [0.5, 0.5],
          [0, -1],
          [-0.5, 0.5],
          [1, 0],
          [-0.5, -0.5],
        ]);
      case 'octangle': {
        const a = 1 / 3;
        const b = 2 / 3;
        return polygon([
          [a, b],
          [b, a],
          [b, -a],
          [a, -b],
          [-a, -b],
          [-b, -a],
          [-b, a],
          [-a, b],
        ]);
      }
      case 'rectS':
        return diamond(0, 0, 0.5);
      case 'rect':
        return diamond(0, 0, 0.8);
      case 'rects':
        return diamond(0, 0.5, 0.4) + diamond(0.5, 0, 0.4) + diamond(0, -0.5, 0.4) + diamond(-0.5, 0, 0.4);
      case 'plus1':
        return polygon([
          [0.35, 0.65],
          [0.65, 0.35],
          [0.3, 0],
          [0.65, -0.35],
          [0.35, -0.65],
          [0, -0.3],
          [-0.35, -0.65],
          [-0.65, -0.35],
          [-0.3, 0],
          [-0.65, 0.35],
          [-0.35, 0.65],
          [0, 0.3],
        ]);
      case 'plus2': {
        const a = 0.3 / Math.SQRT2;
        const b = 1 - a;
        return polygon([
          [-a, b],
          [a, b],
          [a, a],
          [b, a],
          [b, -a],
          [a, -a],
          [a, -b],
          [-a, -b],
          [-a, -a],
          [-b, -a],
          [-b, a],
          [-a, a],
        ]);
      }
      case 'div': {
        const a = 1 / 3;
        const b = 2 / 3;
        const inset = 0.28;
        return (
          polygon([
            [a, b],
            [b, a],
            [-a, -b],
            [-b, -a],
          ]) +
          polygon([
            [b, -a],
            [a, -b],
            [a - inset, inset - b],
            [b - inset, inset - a],
          ]) +
          polygon([
            [-b, a],
            [-a, b],
            [inset - a, b - inset],
            [inset - b, a - inset],
          ])
        );
      }
      case 'lines':
        return (
          polygon([
            [-0.75, -0.25],
            [-1, 0],
            [-0.75, 0.25],
          ]) +
          polygon([
            [-0.25, 0.75],
            [0, 1],
            [0.25, 0.75],
            [0.25, -0.75],
            [0, -1],
            [-0.25, -0.75],
          ]) +
          polygon([
            [0.75, -0.25],
            [1, 0],
            [0.75, 0.25],
          ])
        );
      case 'lines2':
        return (
          polygon([
            [-0.75, -0.25],
            [-0.75, 0.25],
            [-0.25, 0.75],
            [-0.25, -0.75],
          ]) +
          polygon([
            [0.75, -0.25],
            [0.75, 0.25],
            [0.25, 0.75],
            [0.25, -0.75],
          ])
        );
      default:
        return '';
    }
  }

  // 円弧の模様は正方形で描いてから、輪郭も含めて縦に伸縮する。
  function arcPath(shape) {
    const a = (Math.sqrt(3) - 1) / 2;
    function arcs(radius, points) {
      const start = points[points.length - 1];
      return `M${start} ` + points.map((point) => `A${radius} ${radius} 0 0 1 ${point}`).join(' ');
    }
    switch (shape) {
      case 'espille1':
      case 'flower1':
        return arcs(shape === 'flower1' ? 0.5 : Math.SQRT1_2, [
          [0.5, 0.5],
          [0.5, -0.5],
          [-0.5, -0.5],
          [-0.5, 0.5],
        ]);
      case 'espille2':
      case 'flower2':
        return arcs(shape === 'flower2' ? Math.SQRT1_2 : 1, [
          [1, 0],
          [0, -1],
          [-1, 0],
          [0, 1],
        ]);
      case 'cross1':
        return arcs(1, [
          [-a, 0],
          [-0.5, -0.5],
          [0, -a],
          [0.5, -0.5],
          [a, 0],
          [0.5, 0.5],
          [0, a],
          [-0.5, 0.5],
        ]);
      case 'cross2':
        return arcs(Math.SQRT2, [
          [-a, -a],
          [0, -1],
          [a, -a],
          [1, 0],
          [a, a],
          [0, 1],
          [-a, a],
          [-1, 0],
        ]);
      default:
        return '';
    }
  }

  function diamondPoints(w, h) {
    return `0,${h} ${w},0 0,${-h} ${-w},0`;
  }

  function defineShape(defs, type) {
    const { w, h } = rects[type];
    const id = `${defs.id}-${type}`;
    if (bShapeImage) {
      const clip = svg('clipPath', { id: id + '-clip' });
      clip.append(svg('polygon', { points: diamondPoints(w, h) }));
      defs.append(
        clip,
        svg('image', {
          id,
          href: imageUrl,
          x: -w,
          y: -h,
          width: 2 * w,
          height: 2 * h,
          preserveAspectRatio: 'none',
          'clip-path': `url(#${clip.id})`,
        }),
      );
    } else if (options.shape !== 'none') {
      const element = createShapeElement(options.shape, w, h, rects[0]);
      element.id = id;
      element.setAttribute('vector-effect', 'var(--piece-vector-effect, none)');
      defs.append(element);
    }
  }

  function createShapeElement(shape, w, h, first) {
    if (shape === '') return svg('rect', { x: -w / 2, y: -h / 2, width: w, height: h });
    if (shape === 'ellipse') {
      return svg('circle', { r: w / Math.SQRT2, transform: `scale(1 ${h / w})` });
    }
    if (shape.startsWith('circle')) {
      const radii = {
        circle1: h / 2,
        circle2: (w * h) / Math.hypot(w, h),
        circle3: first.h / 2,
        circle4: (first.w * first.h) / Math.hypot(first.w, first.h),
        circle5: h,
        circle6: w,
      };
      return svg('circle', { r: radii[shape] });
    }
    const arcs = arcPath(shape);
    const path = svg('path', { d: arcs || polygonPath(shape, w, h) });
    if (arcs) {
      path.setAttribute('transform', `scale(${w} ${h})`);
      path.setAttribute('stroke-width', `var(--piece-width, ${1 / w})`);
    }
    return path;
  }

  function createShapeSample(shape) {
    const sample = svg('svg', {
      class: 'shape-sample',
      viewBox: '-24 -24 48 48',
      'aria-hidden': true,
      fill: 'currentColor',
    });
    if (shape.startsWith('circle')) {
      // 大きさの異なる菱形を想定し、基準のピースに合わせる円と区別する。
      const circle = createShapeElement(shape, 21, 15, { w: 24, h: 10 });
      if (shape === 'circle5' || shape === 'circle6') {
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', 'currentColor');
        circle.setAttribute('stroke-width', 2.5);
      }
      sample.append(circle);
    } else if (shape === '' || shape === 'ellipse') {
      sample.append(createShapeElement(shape, 26, 17));
    } else {
      // 「十」「×」「田」などの向きを名前に合わせる。
      const group = svg('g', { transform: shape === 'div' ? 'rotate(-45)' : 'rotate(45)' });
      group.append(createShapeElement(shape, 23, 23));
      sample.append(group);
    }
    return sample;
  }

  function createShape(board, type, unused, overlay) {
    const href = `#${board.id}-shape-${type}`;
    if (bShapeImage) return svg('use', { href, class: 'piece-image' });
    if (options.shape === 'none') return null;
    let fill = 'currentColor';
    let stroke = 'none';
    if (unused) {
      fill = colorFillUnusedPiece;
      stroke = colorStrokeUnusedPiece;
    } else if (overlay) {
      fill = colorFillTargetPiece;
      stroke = colorStrokeTargetPiece;
    }
    if (options.shape === 'circle5' || options.shape === 'circle6') {
      if (stroke === 'none') stroke = fill;
      fill = 'none';
    } else if (['div', 'lines', 'lines2'].includes(options.shape)) {
      stroke = 'none';
    }
    if (!unused && !overlay) stroke = `var(--piece-outline, ${stroke})`;
    return svg('use', { href, fill, stroke });
  }

  function createPiece(id) {
    const type = rectTypes[id];
    const angle = (rots[id] * 180) / num;
    const group = svg('g');
    let shape;
    let label;
    if (!unusedFlags[id] || options.showUnusedPieces) {
      shape = createShape(boardMain, type, unusedFlags[id], false);
      if (shape) {
        shape.setAttribute('transform', `rotate(${angle})`);
        group.append(shape);
      }
    }
    if (options.showLozenges) {
      const { w, h } = rects[type];
      group.append(
        svg('polygon', {
          points: diamondPoints(w, h),
          transform: `rotate(${angle})`,
          fill: 'none',
          stroke: 'var(--lozenge)',
        }),
      );
    }
    if (options.showIndex) {
      // レベル12のサイズ14を基準に、ピースと同じ比率で拡大・縮小する。
      label = svg('text', {
        y: '0.35em',
        'text-anchor': 'middle',
        'font-size': (14 * 12) / level,
        'font-weight': 'bold',
        'font-family': 'sans-serif',
        fill: unusedFlags[id] ? colorFillUnusedPieceIndex : 'var(--index-color)',
      });
      label.textContent = id;
      group.append(label);
    }
    return { group, shape, label };
  }

  function createTarget(board) {
    const overlay = options.target === 'front' || options.target === 'back';
    const group = svg('g');
    if (options.target === 'topLeft') group.setAttribute('transform', 'scale(0.19)');
    for (let i = 0; i < pieceNum; i++) {
      if (targetUnusedFlags[i]) continue;
      const shape = createShape(board, targetRectTypes[i], false, overlay);
      if (!shape) continue;
      const angle = (targetRots[i] * 180) / num;
      shape.setAttribute('transform', `translate(${targetCxs[i]} ${targetCys[i]}) rotate(${angle})`);
      group.append(shape);
      if (!overlay) targetViews[i] = shape;
    }
    board.append(group);
    return group;
  }

  function updatePoints() {
    let red = '';
    let green = '';
    for (const { px, py, trio } of clickPoints) {
      const x = px - pointSize / 2;
      const y = py - pointSize / 2;
      const square = `M${x} ${y}h${pointSize}v${pointSize}h${-pointSize}Z`;
      if (trio) red += square;
      else green += square;
    }
    redPoints.setAttribute('d', red);
    greenPoints.setAttribute('d', green);
  }

  function updateLines() {
    let d = '';
    for (let i = 0; i < pieceNum * 4; i++) {
      const j = pairVertex[i];
      if (j < i) continue;
      const a = Math.floor(i / 4);
      const b = Math.floor(j / 4);
      d += `M${cxs[a]} ${cys[a]}L${cxs[b]} ${cys[b]}`;
    }
    lines.setAttribute('d', d);
  }

  // 菱形の辺の中点は、内接する長方形の頂点。左の外周を上から A0、A1、…、F1 とする。
  function updateBands() {
    if (level !== 12) return;
    bands.replaceChildren();
    const direction = elems.bandDirection.selectedIndex - 1;
    elems.lowerBound.hidden = !elems.showLowerBound.checked;
    if (direction < 0 && elems.lowerBound.hidden) return;
    const { pieceVertexX, pieceVertexY } = getPieceVertices();
    const x = (id) => pieceVertexX[Math.floor(id / 4)][id & 3];
    const y = (id) => pieceVertexY[Math.floor(id / 4)][id & 3];
    const starts = [];
    for (let id = 0; id < pairVertex.length; id++) {
      if (pairVertex[id] === -1 && x(id) < centerX) starts.push(id);
    }
    starts.sort((a, b) => y(a) - y(b));
    if (!elems.lowerBound.hidden) {
      const count = window.tyo2020pzl.getMoveLowerBound(starts, pairVertex, unusedFlags);
      const remaining = count.red + count.green;
      updateMoveCount('remaining-count', completedFlag ? '残り0手' : `残り${remaining}手以上`, count);
      elems.totalBound.textContent = `合計${clickCount.total + remaining}手${completedFlag ? '' : '以上'}`;
    }
    if (direction < 0) return;
    for (let i = 0; i < 2; i++) {
      let id = starts[2 * direction + i];
      const points = [x(id), y(id)];
      while (id !== -1) {
        const piece = Math.floor(id / 4);
        const opposite = id ^ 2;
        points.push(cxs[piece], cys[piece], x(opposite), y(opposite));
        id = pairVertex[opposite];
      }
      const attrs = { points: points.join(' ') };
      bands.append(svg('polyline', attrs), svg('polyline', { ...attrs, class: `band-${i}` }));
    }
  }

  const pieceViews = [];
  const targetViews = [];
  let targetGroup;
  let bands;
  let redPoints;
  let greenPoints;
  let lines;
  let completion;

  function resetBoard(board) {
    const defs = svg('defs', { id: board.id + '-shape' });
    for (const type of new Set(rectTypes)) defineShape(defs, type);
    board.replaceChildren(defs);
  }

  function updateColors() {
    // 白い盤面と区別しにくい色だけ、塗りを保ったまま輪郭と境界線を補う。
    const pale = hsv2rgb(hueValue, satValue, valValue).every((value) => value >= 224);
    elems.currentColor.style.backgroundColor = colorFillNormalPiece;
    for (const board of [boardMain, boardTarget]) {
      board.style.setProperty('--normal-color', colorFillNormalPiece);
      board.style.setProperty('--proper-color', colorFillProperPiece);
      board.style.setProperty('--normal-index', colorFillNormalPieceIndex);
      board.style.setProperty('--proper-index', colorFillProperPieceIndex);
      board.classList.toggle('pale-pieces', pale);
      board.style.setProperty('--lozenge', pale ? '#b8c9da' : colorStrokeLozenge);
    }
  }

  // 形や表示オプションを変更したときだけSVGの構成を作り直す。
  function draw() {
    // 地色が一定しない画像や中央が抜けた模様は、番号の輪郭でコントラストを確保する。
    boardMain.classList.toggle(
      'outlined-indices',
      bShapeImage || ['none', 'circle5', 'circle6', 'lines', 'lines2'].includes(options.shape),
    );
    resetBoard(boardMain);
    boardTarget.replaceChildren();
    targetViews.length = 0;
    if (options.target === 'other') {
      resetBoard(boardTarget);
      targetGroup = createTarget(boardTarget);
    } else if (options.target === 'topLeft' || options.target === 'back') {
      targetGroup = createTarget(boardMain);
    }
    const pieces = svg('g');
    for (let i = 0; i < pieceNum; i++) {
      pieceViews[i] = createPiece(i);
      pieces.append(pieceViews[i].group);
    }
    boardMain.append(pieces);
    if (options.target === 'front') targetGroup = createTarget(boardMain);

    if (level === 12) {
      bands = svg('g', { class: 'proof-bands' });
      boardMain.append(bands);
    }
    if (options.showPoints) {
      redPoints = svg('path', { fill: colorFillPoint3, stroke: colorStrokePoint3 });
      greenPoints = svg('path', { fill: colorFillPoint2, stroke: colorStrokePoint2 });
      boardMain.append(redPoints, greenPoints);
    }
    if (options.showLines) {
      lines = svg('path', { fill: 'none', stroke: 'magenta' });
      boardMain.append(lines);
    }
    completion = svg('image', {
      href: './images/completion.svg?2026.12.05',
      width: 128,
      height: 86,
    });
    boardMain.append(completion);
    updateColors();
    updateBoard();
    if (hint) boardMain.append(hint);
  }

  const turnAnimations = [];

  function cancelTurnAnimations() {
    for (const animation of turnAnimations) animation.cancel();
    turnAnimations.length = 0;
  }

  function turnDuration() {
    if (!options.animateTurns) return 0;
    const duration = 120;
    // 連続動作中も次の手までに回転を終える。
    if (playbackTimer !== null) return Math.min(duration, playbackIntervalMs() * 0.85);
    if (timerRandom !== null) return Math.min(duration, randomIntervalMs() * 0.85);
    return duration;
  }

  function animateTurn(view, x, y, direction, duration) {
    // 赤点・緑点とも、移動前後のピース中心を結ぶ線分の中点が回転中心。
    const cx = (view.x + x) / 2;
    const cy = (view.y + y) / 2;
    const transform = (angle) => `translate(${cx}px, ${cy}px) rotate(${angle}deg) translate(${x - cx}px, ${y - cy}px)`;
    const timing = { duration, easing: 'ease-in-out' };
    const start = -180 * direction;
    turnAnimations.push(
      view.group.animate(
        {
          transform: [transform(start), transform(0)],
        },
        timing,
      ),
    );
    if (view.label) {
      // 番号はピース中心と一緒に移動させ、文字だけ逆回転して正立させる。
      turnAnimations.push(
        view.label.animate(
          {
            transform: [`rotate(${-start}deg)`, 'rotate(0deg)'],
          },
          timing,
        ),
      );
    }
  }

  function updateBoard(direction = 0) {
    // 位置と向きは常に手順どおりに確定し、連打やシークでは直前の演出だけを終える。
    cancelTurnAnimations();
    const duration = direction === 0 ? 0 : turnDuration();

    // 手順の再生中も定義と描画順を保ち、移動したピースだけを更新する。
    for (let i = 0; i < pieceNum; i++) {
      const view = pieceViews[i];
      const x = cxs[i];
      const y = cys[i];
      if (view.x === x && view.y === y && view.turned === halfTurns[i]) continue;
      if (duration) animateTurn(view, x, y, direction, duration);
      if (bShapeImage && view.shape) {
        const angle = (rots[i] * 180) / num + (halfTurns[i] ? 180 : 0);
        view.shape.setAttribute('transform', `rotate(${angle})`);
      }
      view.turned = halfTurns[i];
      view.group.setAttribute('transform', `translate(${x} ${y})`);
      view.group.classList.toggle('proper', options.coloredProperPieces && properFlags[i] !== -1);
      view.x = x;
      view.y = y;
    }
    for (let i = 0; i < targetViews.length; i++) {
      targetViews[i]?.classList.toggle('proper', options.coloredProperPieces && properFlagsTarget[i] !== -1);
    }
    updateBands();
    if (options.showPoints) updatePoints();
    if (options.showLines) updateLines();
    if (options.target === 'topLeft') targetGroup.style.display = completedFlag ? 'none' : '';
    completion.style.display = completedFlag ? '' : 'none';
    if (completedFlag && duration) {
      // 最後のピースが着地してから完成マークを表示する。
      turnAnimations.push(completion.animate({ opacity: [0, 0] }, duration));
    }
  }

  function updateMoveCount(id, label, count) {
    const line = document.getElementById(id);
    line.querySelector('.count-label').textContent = label;
    line.querySelector('.red-count').textContent = count.red;
    line.querySelector('.green-count').textContent = count.green;
    line.querySelector('.count-detail').hidden = level % 2 === 1;
  }

  // 高レベルでは異なる配置の座標差が0.001未満になることがある。
  const eps = 1e-6;
  function nearlyEqual(a, b) {
    return Math.abs(a - b) < eps;
  }

  function nearlyEqualForRot(a, b, n) {
    return Math.abs(a - b) % ((2 * num) / n) === 0;
  }

  let pointNum;
  let clickPoints;

  // 次にクリックするID(clickID)がわかっている場合(セーブデータを読み込む場合など)は、計算を途中で打ち切ります。
  function calcClickPoints(clickID = null) {
    clickPoints = [];

    const { pieceVertexX, pieceVertexY } = getPieceVertices();
    pointNum = 0;
    for (let p11 = 0; p11 < pieceNum * 4; p11++) {
      const piece1id = Math.floor(p11 / 4);
      const point1id = p11 & 3;
      const point1X = pieceVertexX[piece1id][point1id];
      const point1Y = pieceVertexY[piece1id][point1id];

      const p12 = nextId[p11];
      const p21 = pairVertex[p12];
      if (p21 === -1) continue;
      const piece2id = Math.floor(p21 / 4);
      if (piece1id > piece2id) continue;
      const point2id = p21 & 3;
      const point2X = pieceVertexX[piece2id][point2id];
      const point2Y = pieceVertexY[piece2id][point2id];
      // for swapping 2 objects; (ペア)
      if (
        unusedFlags[piece1id] !== unusedFlags[piece2id] &&
        rectTypes[piece1id] === rectTypes[piece2id] &&
        nearlyEqualForRot(rots[piece1id], rots[piece2id], (rectTypes[piece1id] + 1) * 4 === num ? 4 : 2)
      ) {
        if (clickID === null || pointNum === clickID) {
          clickPoints[pointNum] = {
            px: point2X,
            py: point2Y,
            id1: p12,
            id2: p21,
            trio: false,
          };
          if (clickID !== null) {
            return;
          }
        }
        pointNum++;
        continue; // ペアになっている時、その2つ+1つの3つでトリオになることはあり得ません。
      }

      const p31 = pairVertex[nextId[p21]];
      if (p31 === -1) continue;
      const piece3id = Math.floor(p31 / 4);
      if (piece1id > piece3id) continue;
      const point3id = p31 & 3;
      const point3X = pieceVertexX[piece3id][point3id];
      const point3Y = pieceVertexY[piece3id][point3id];

      if (pairVertex[nextId[p31]] === p11) {
        if (clickID === null || pointNum === clickID) {
          // for swapping 3 objects; (トリオ)
          const px = ((cxs[piece1id] + cxs[piece2id] + cxs[piece3id]) * 2 - (point1X + point2X + point3X)) / 3;
          const py = ((cys[piece1id] + cys[piece2id] + cys[piece3id]) * 2 - (point1Y + point2Y + point3Y)) / 3;
          clickPoints[pointNum] = {
            px,
            py,
            id1: p11,
            id2: p21,
            id3: p31,
            trio: true,
          };
          if (clickID !== null) {
            return;
          }
        }
        pointNum++;
      }
    }
  }

  function pieceMatchCheck(targetId, pieceId) {
    return (
      targetRectTypes[targetId] === rectTypes[pieceId] &&
      nearlyEqual(targetCxs[targetId], cxs[pieceId]) &&
      nearlyEqual(targetCys[targetId], cys[pieceId]) &&
      nearlyEqualForRot(targetRots[targetId], rots[pieceId], (targetRectTypes[targetId] + 1) * 4 === num ? 4 : 2)
    );
  }

  function updateProperFlags(pieceId) {
    properFlags[pieceId] = -1;
    if (unusedFlags[pieceId]) return;
    for (let targetId = 0; targetId < pieceNum; targetId++) {
      if (targetUnusedFlags[targetId]) continue;
      if (pieceMatchCheck(targetId, pieceId)) {
        properFlags[pieceId] = targetId;
        properFlagsTarget[targetId] = pieceId;
        return;
      }
    }
  }
  function initProperFlags() {
    for (let i = 0; i < pieceNum; i++) {
      properFlags[i] = -1;
      properFlagsTarget[i] = -1;
    }
    for (let pieceId = 0; pieceId < pieceNum; pieceId++) {
      updateProperFlags(pieceId);
    }
  }
  function isFinished() {
    for (let targetId = 0; targetId < pieceNum; targetId++) {
      if (targetUnusedFlags[targetId]) continue;
      if (properFlagsTarget[targetId] === -1) return false;
    }
    return true;
  }

  function getPostParams(completion = null) {
    let title;

    if (level === 12) {
      title = '「東京2020オリンピック・エンブレム・パズル」';
    } else if (level === 6) {
      title = '「東京2020オリンピック・エンブレム・パズル（イージーモード）」';
    } else if (level % 2 === 1) {
      title = `「東京2020オリンピック・エンブレム・パズル（レベル${level}・正${num}角形）」`;
    } else {
      title = `「東京2020オリンピック・エンブレム・パズル（${num}角形ベース）」`;
    }

    const count = completion?.count ?? clickCount;
    const detail = level % 2 === 1 ? '' : `（赤${count.red}, 緑${count.green}）`;
    let text;
    if (completion) {
      text = `${title}を${count.total}手${detail}で解きました！`;
    } else if (count.total === 0) {
      text = `今から、${title}に挑戦します！`;
    } else {
      text = `${title}に挑戦中！ 現在${count.total}手目${detail}`;
    }

    const url = boardUrl(completion?.data ?? dataCurrent);
    return new URLSearchParams({ text: `${text}\n#tyo2020pzl\n${url}` }).toString();
  }

  function boardUrl(savedata) {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('level', level);
    if (savedata !== '') url.searchParams.set('s', savedata);
    return url.href;
  }

  function updateCopyButton() {
    elems.buttonCopyText.disabled = elems.textareaSavedata.textLength === 0;
  }

  function initCopyButton(button, getText) {
    const label = button.textContent;
    let timer;
    button.addEventListener('click', async () => {
      const text = getText();
      if (!text) return;
      let message = 'コピーしました';
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        if (button === elems.buttonCopyUrl) {
          window.prompt('現在の盤面のURLをコピーしてください。', text);
          return;
        }
        // 改行を保ったまま手動でコピーできるようにする。
        elems.textareaSavedata.focus();
        elems.textareaSavedata.select();
        message = '手動でコピー';
      }
      clearTimeout(timer);
      button.textContent = message;
      timer = setTimeout(() => {
        button.textContent = label;
      }, 1500);
    });
  }

  function itoa(n) {
    let c;
    if (n < 10) {
      c = n;
    } else if (n < 36) {
      c = String.fromCharCode(n - 10 + 65); // A-Z
    } else if (n < 36 + 26) {
      c = String.fromCharCode(n - 36 + 97); // a-z
    } else {
      c = `(${n})`;
    }
    return c;
  }

  function movePieces(clickID) {
    const point = clickPoints[clickID];
    if (!point) return;
    const pieceIds = [point.id1, point.id2];
    if (point.trio) pieceIds.push(point.id3);
    const ids = pieceIds.map((id) => Math.floor(id / 4));
    const vertexIds = new Set();
    for (const id of ids) {
      for (let vertex = id * 4; vertex < id * 4 + 4; vertex++) {
        vertexIds.add(vertex);
        if (pairVertex[vertex] !== -1) vertexIds.add(pairVertex[vertex]);
      }
    }
    const before = captureState(ids, [...vertexIds]);
    for (const id of ids) halfTurns[id] = !halfTurns[id];
    clickCount.total++;
    const token = String(itoa(clickID));
    dataCurrent += token;

    if (point.trio) clickCount.red++;
    else clickCount.green++;
    turnPieces(point);
    completedFlag = isFinished();
    if (completedFlag && firstCompletion === null) {
      firstCompletion = { count: { ...clickCount }, data: dataCurrent };
    }
    history.length = historyIndex;
    history.push({ token, before, after: captureState(ids, [...vertexIds]) });
    historyIndex++;
  }

  function turnPieces(point) {
    function f(iId, oId) {
      const po = pairVertex[oId];
      if (po !== -1) pairVertex[po] = iId;
      pairVertex[iId] = po;
    }
    function g(aId, bId) {
      if (aId !== -1) pairVertex[aId] = bId;
      if (bId !== -1) pairVertex[bId] = aId;
    }
    if (point.trio) {
      const px = point.px;
      const py = point.py;
      const piece1id = Math.floor(point.id1 / 4);
      const piece2id = Math.floor(point.id2 / 4);
      const piece3id = Math.floor(point.id3 / 4);

      cxs[piece1id] = 2 * px - cxs[piece1id];
      cys[piece1id] = 2 * py - cys[piece1id];
      cxs[piece2id] = 2 * px - cxs[piece2id];
      cys[piece2id] = 2 * py - cys[piece2id];
      cxs[piece3id] = 2 * px - cxs[piece3id];
      cys[piece3id] = 2 * py - cys[piece3id];
      if (properFlags[piece1id] !== -1) {
        properFlagsTarget[properFlags[piece1id]] = -1;
      }
      if (properFlags[piece2id] !== -1) {
        properFlagsTarget[properFlags[piece2id]] = -1;
      }
      if (properFlags[piece3id] !== -1) {
        properFlagsTarget[properFlags[piece3id]] = -1;
      }
      updateProperFlags(piece1id);
      updateProperFlags(piece2id);
      updateProperFlags(piece3id);

      const p11 = point.id1;
      const p12 = nextId[p11];
      const p13 = nextId[p12];
      const p14 = nextId[p13];
      const p21 = point.id2;
      const p22 = nextId[p21];
      const p23 = nextId[p22];
      const p24 = nextId[p23];
      const p31 = point.id3;
      const p32 = nextId[p31];
      const p33 = nextId[p32];
      const p34 = nextId[p33];

      f(p11, p34);
      f(p12, p23);
      f(p21, p14);
      f(p22, p33);
      f(p31, p24);
      f(p32, p13);
      g(p13, p34);
      g(p23, p14);
      g(p33, p24);
    } else {
      const piece1id = Math.floor(point.id1 / 4);
      const piece2id = Math.floor(point.id2 / 4);
      cxs[piece1id] = [cxs[piece2id], (cxs[piece2id] = cxs[piece1id])][0];
      cys[piece1id] = [cys[piece2id], (cys[piece2id] = cys[piece1id])][0];
      if (properFlags[piece1id] !== -1) {
        properFlagsTarget[properFlags[piece1id]] = -1;
      }
      if (properFlags[piece2id] !== -1) {
        properFlagsTarget[properFlags[piece2id]] = -1;
      }
      updateProperFlags(piece1id);
      updateProperFlags(piece2id);

      const p11 = point.id1;
      const p12 = nextId[p11];
      const p13 = nextId[p12];
      const p14 = nextId[p13];
      const p21 = point.id2;
      const p22 = nextId[p21];
      const p23 = nextId[p22];
      const p24 = nextId[p23];

      const pp12 = pairVertex[p12];
      const pp13 = pairVertex[p13];
      const pp14 = pairVertex[p14];
      const pp22 = pairVertex[p22];
      const pp23 = pairVertex[p23];
      const pp24 = pairVertex[p24];

      g(p11, pp23);
      g(p12, pp24);
      g(p14, pp22);
      g(p21, pp13);
      g(p22, pp14);
      g(p24, pp12);
      g(p13, p23);
    }
  }

  // 各手で変わるピースと接続だけを記録する。盤面全体を手数分複製しない。
  function captureState(pieceIds, vertexIds) {
    return {
      pieces: pieceIds.map((id) => [id, cxs[id], cys[id], halfTurns[id]]),
      vertices: vertexIds.map((id) => [id, pairVertex[id]]),
      count: { ...clickCount },
      completed: completedFlag,
      firstCompletion,
    };
  }

  function restoreState(state) {
    for (const [id, x, y, turned] of state.pieces) {
      if (properFlags[id] !== -1) properFlagsTarget[properFlags[id]] = -1;
      cxs[id] = x;
      cys[id] = y;
      halfTurns[id] = turned;
    }
    for (const [id] of state.pieces) updateProperFlags(id);
    for (const [id, pair] of state.vertices) pairVertex[id] = pair;
    clickCount = { ...state.count };
    completedFlag = state.completed;
    firstCompletion = state.firstCompletion;
  }

  // レベル6では全ピースが同じ形。番号と画像の半回転を除き、位置・向き・白かどうかで局面を区別する。
  function easyBoardKey() {
    return cxs
      .map((x, i) => `${Math.round(x)},${Math.round(cys[i])},${rots[i] % num},${Number(unusedFlags[i])}`)
      .sort()
      .join(';');
  }

  function findEasyHint() {
    const ids = [...cxs.keys()];
    const vertices = [...pairVertex.keys()];
    const start = captureState(ids, vertices);
    const queue = [{ state: start, steps: 0, first: null }];
    const seen = new Set([easyBoardKey()]);
    // 幅優先探索。履歴には触れず、各経路の最初の操作点だけを持ち回る。
    try {
      for (const { state, steps, first } of queue) {
        restoreState(state);
        calcClickPoints();
        for (const point of clickPoints) {
          turnPieces(point);
          if (isFinished()) return { point: first ?? point, steps: steps + 1 };
          const key = easyBoardKey();
          if (!seen.has(key)) {
            seen.add(key);
            queue.push({ state: captureState(ids, vertices), steps: steps + 1, first: first ?? point });
          }
          restoreState(state);
        }
      }
      return null;
    } finally {
      restoreState(start);
      calcClickPoints();
    }
  }

  let hint = null;

  function clearHint() {
    hint?.remove();
    hint = null;
    elems.buttonHint.textContent = 'ヒント';
    elems.hintText.textContent = '';
  }

  function toggleHint() {
    if (level !== 6 || completedFlag) return;
    if (hint) {
      clearHint();
      return;
    }
    stopAutoMoves();
    const result = findEasyHint();
    if (!result) return;
    const { point, steps } = result;
    const ring = { cx: point.px, cy: point.py, r: 22 };
    hint = svg('g');
    hint.append(svg('circle', { ...ring, class: 'hint-ring hint-outline' }), svg('circle', { ...ring, class: 'hint-ring' }));
    boardMain.append(hint);
    elems.buttonHint.textContent = 'ヒントを隠す';
    elems.hintText.textContent = `最短であと${steps}手`;
  }

  function refreshState({ updateText = true, direction = 0 } = {}) {
    if (level === 6) {
      if (hint) clearHint();
      elems.buttonHint.disabled = completedFlag;
    }
    if (updateText) {
      // 盤面を動かすか読み込みに成功したときだけ、復元待ちの手順を置き換える。
      if (pendingHistory) {
        pendingHistory = null;
        elems.buttonRestoreHistory.hidden = true;
      }
      elems.textareaSavedata.value = dataCurrent;
    }
    updateCopyButton();
    elems.buttonUndo.disabled = historyIndex === 0;
    elems.buttonRedo.disabled = historyIndex === history.length;
    elems.buttonHistoryStart.disabled = historyIndex === 0;
    elems.buttonHistoryEnd.disabled = historyIndex === history.length;
    elems.buttonHistoryPlay.disabled = history.length === 0;
    const seek = elems.historySeek;
    seek.disabled = history.length === 0;
    seek.max = history.length;
    seek.value = historyIndex;
    seek.setAttribute('aria-valuetext', `${history.length}手中${historyIndex}手目`);
    seek.style.setProperty('--seek-progress', history.length ? historyIndex / history.length : 0);
    // 初めて完成した手では、同じ盤面に対する手数と投稿ボタンを二重に表示しない。
    elems.currentStatus.hidden = firstCompletion?.count.total === clickCount.total;
    const finish = elems.finish;
    finish.hidden = firstCompletion === null;
    // 再生やシークで操作ボタンが上下しないよう、履歴の末尾で必要な高さを確保する。
    const finishStep = history.at(-1)?.after.firstCompletion?.count.total;
    const twoRows = finishStep !== undefined && finishStep < history.length;
    elems.currentStatus.classList.toggle('reserve-row', twoRows && elems.currentStatus.hidden);
    finish.classList.toggle('reserve-row', twoRows && finish.hidden);
    if (firstCompletion !== null) {
      const count = firstCompletion.count;
      updateMoveCount('text-finish-count', `${count.total}手目に完成！！`, count);
      if (finish.dataset.savedata !== firstCompletion.data) {
        elems.buttonTweet2.search = getPostParams(firstCompletion);
        finish.dataset.savedata = firstCompletion.data;
      }
    }
    updateMoveCount('text-click-count', `現在${clickCount.total}手目です。`, clickCount);
    if (pieceViews.length === 0) {
      draw();
    } else {
      updateBoard(direction);
    }
    if (!elems.currentStatus.hidden) elems.buttonTweet.search = getPostParams();
  }

  function onClick(e) {
    if (e.button !== 0) return;
    const bounds = boardMain.getBoundingClientRect();
    const ratio = boardMain.viewBox.baseVal.width / bounds.width;
    const x = (e.clientX - bounds.left) * ratio;
    const y = (e.clientY - bounds.top) * ratio;
    // 小さい画面でも操作点の判定範囲を確保する。
    const hitSize = Math.max(3 * pointSize, 12 * ratio);
    let minDistance = Infinity;
    let clickID = -1;
    for (let i = 0; i < pointNum; i++) {
      const { px, py } = clickPoints[i];
      if (Math.abs(px - x) < hitSize && Math.abs(py - y) < hitSize) {
        const distance = Math.abs(x - px) + Math.abs(y - py);
        if (distance < minDistance) {
          minDistance = distance;
          clickID = i;
        }
      }
    }
    if (clickID !== -1) {
      setHistoryPlaying(false);
      movePieces(clickID);
      calcClickPoints();
      refreshState({ direction: 1 });
    }
  }

  function moveRandom() {
    setHistoryPlaying(false);
    if (clickPoints.length === 0) return;
    const clickID = Math.floor(Math.random() * clickPoints.length);
    movePieces(clickID);
    calcClickPoints();
    refreshState({ direction: 1 });
  }

  let timerRandom = null;
  function randomIntervalMs() {
    return 550 - Number(elems.rangeRandom.value);
  }
  function updateRandomSpeed() {
    const range = elems.rangeRandom;
    const min = Number(range.min);
    const progress = (range.valueAsNumber - min) / (Number(range.max) - min);
    range.style.setProperty('--seek-progress', progress);
    range.setAttribute('aria-valuetext', `1手あたり${randomIntervalMs()}ミリ秒`);
  }
  function startRandomTimer() {
    clearInterval(timerRandom);
    timerRandom = setInterval(moveRandom, randomIntervalMs());
  }
  function toggleRandom() {
    if (timerRandom !== null) {
      stopRandom();
      return;
    }
    setHistoryPlaying(false);
    elems.buttonRandomInterval.textContent = '停止';
    startRandomTimer();
  }
  function stopRandom() {
    if (timerRandom === null) return;
    clearInterval(timerRandom);
    timerRandom = null;
    elems.buttonRandomInterval.textContent = '動かし続ける';
  }
  function stopAutoMoves() {
    setHistoryPlaying(false);
    stopRandom();
  }
  function onRandomSpeedChanged() {
    updateRandomSpeed();
    if (timerRandom !== null) startRandomTimer();
  }

  function parseSavedata(dataStr) {
    const moves = [];
    for (let i = 0; i < dataStr.length; i++) {
      const start = i;
      const char = dataStr[i];
      if (/\s/.test(char)) continue;
      let id;
      const code = char.charCodeAt(0);
      if (code >= 48 && code <= 57) id = code - 48;
      else if (code >= 65 && code <= 90) id = code - 65 + 10;
      else if (code >= 97 && code <= 122) id = code - 97 + 36;
      else if (char === '.') id = null;
      else if (char === '(') {
        const end = dataStr.indexOf(')', i + 1);
        const digits = end === -1 ? '' : dataStr.slice(i + 1, end);
        if (end === -1 || !/^\d+$/.test(digits) || !Number.isSafeInteger(Number(digits))) {
          throw Object.assign(new Error(`${i + 1}文字目からの括弧内には整数を指定し、閉じ括弧を付けてください。`), {
            start,
            end: end === -1 ? dataStr.length : end + 1,
          });
        }
        id = Number(digits);
        i = end;
      } else {
        const invalid = String.fromCodePoint(dataStr.codePointAt(i));
        throw Object.assign(new Error(`${i + 1}文字目（${invalid}）が想定外です。`), { start, end: start + invalid.length });
      }
      moves.push({ id, start, end: i + 1 });
    }
    return moves;
  }

  function restorePendingHistory() {
    if (!pendingHistory) return;
    const { moves, index, draft } = pendingHistory;
    if (!loadData(moves, index)) return;
    if (draft !== null) {
      elems.textareaSavedata.value = draft;
      updateCopyButton();
    }
  }

  function showInvalidMove(dataStr, { start, end }, message) {
    window.alert(message);
    const textarea = elems.textareaSavedata;
    if (textarea.value !== dataStr || start === undefined) return;
    setSectionExpanded('savedata', true);
    setSectionExpanded('savedata-str', true);
    textarea.focus();
    textarea.setSelectionRange(start, end);
    textarea.scrollIntoView({ block: 'nearest' });
  }

  function loadData(dataStr, index = null) {
    stopAutoMoves();
    let moves;
    try {
      moves = parseSavedata(dataStr);
    } catch (error) {
      refreshState({ updateText: false });
      showInvalidMove(dataStr, error, error.message);
      return false;
    }
    const previous = {
      state: captureState(
        Array.from({ length: pieceNum }, (_, i) => i),
        Array.from({ length: pieceNum * 4 }, (_, i) => i),
      ),
      data: dataCurrent,
      history,
      index: historyIndex,
    };
    init();
    for (const move of moves) {
      let id = move.id;
      if (id === null) {
        calcClickPoints();
        id = Math.floor(Math.random() * clickPoints.length);
      } else {
        calcClickPoints(id);
      }
      if (!clickPoints[id]) {
        restoreState(previous.state);
        dataCurrent = previous.data;
        history = previous.history;
        historyIndex = previous.index;
        calcClickPoints();
        refreshState({ updateText: false });
        showInvalidMove(dataStr, move, `${move.start + 1}文字目の操作は、この盤面では使えません。読み込む前の状態を保持しました。`);
        return false;
      }
      movePieces(id);
    }
    if (index !== null && index < history.length) {
      seekHistory(index, false);
    } else {
      calcClickPoints();
      refreshState();
    }
    return true;
  }

  // ======================================================================
  // セーブデータ
  function onButtonClickSavedataLoad(event) {
    event.preventDefault();
    loadData(elems.textareaSavedata.value);
  }

  function stepHistory(button) {
    if (button.disabled) return;
    goToHistoryStep(historyIndex + (button === elems.buttonUndo ? -1 : 1));
  }

  function goToHistoryStep(index) {
    stopAutoMoves();
    seekHistory(index);
  }

  function seekHistory(index, animate = true) {
    if (index === historyIndex) return;
    const delta = index - historyIndex;
    while (historyIndex > index) {
      const entry = history[--historyIndex];
      restoreState(entry.before);
      dataCurrent = dataCurrent.slice(0, -entry.token.length);
    }
    while (historyIndex < index) {
      const entry = history[historyIndex++];
      restoreState(entry.after);
      dataCurrent += entry.token;
    }
    calcClickPoints();
    refreshState({ direction: animate && Math.abs(delta) === 1 ? delta : 0 });
  }

  function playbackIntervalMs() {
    return 280 / Number(elems.historySpeed.value);
  }

  function startPlaybackTimer() {
    clearInterval(playbackTimer);
    playbackTimer = setInterval(() => {
      seekHistory(historyIndex + 1);
      if (historyIndex === history.length) setHistoryPlaying(false);
    }, playbackIntervalMs());
  }

  function setHistoryPlaying(playing) {
    if (playing === (playbackTimer !== null)) return;
    if (playing) {
      if (history.length === 0) return;
      stopRandom();
      if (historyIndex === history.length) seekHistory(0);
      startPlaybackTimer();
    } else {
      clearInterval(playbackTimer);
      playbackTimer = null;
    }
    const button = elems.buttonHistoryPlay;
    const label = playing ? '一時停止' : '再生';
    button.classList.toggle('is-playing', playing);
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  // ======================================================================
  // オプション
  function onOptionTargetChanged() {
    // 2列表示では盤面の高さだけが変わるので、選択欄が実際に動いた分だけ補正する。
    const radio = document.getElementById('options-target-other');
    const top = radio.getBoundingClientRect().top;
    updateTargetLocation();
    draw();
    const delta = radio.getBoundingClientRect().top - top;
    if (delta !== 0) window.scrollBy(0, delta);
  }

  function cancelPendingImage() {
    if (pendingImageUrl !== null) window.URL.revokeObjectURL(pendingImageUrl);
    pendingImageUrl = null;
  }

  function removeShapeImage() {
    cancelPendingImage();
    bShapeImage = false;
    if (imageUrl !== null) window.URL.revokeObjectURL(imageUrl);
    imageUrl = null;
  }
  function onOptionShapeChanged() {
    removeShapeImage();
    document.getElementById('my-file').value = '';
    showCurrentShape();
    draw();
  }

  // ======================================================================
  const hueR = 120;
  let hueCx;
  let hueCy;
  const hueMinR = hueR * 0.6;
  const hueMaxR = hueR * 0.9;
  const hueSplitNum = 12;
  let ctxColor;

  const svSize = hueMinR * Math.sqrt(2);
  let svX0;
  let svY0;

  function calcIndexColorText(c1) {
    function calcColorDistance(c1, c2) {
      return (
        Math.abs((c1[0] - c2[0]) * 299 + (c1[1] - c2[1]) * 587 + (c1[2] - c2[2]) * 114) *
        (Math.abs(c1[0] - c2[0]) + Math.abs(c1[1] - c2[1]) + Math.abs(c1[2] - c2[2]))
      );
    }

    let diffMax = 0;
    let c = [0, 0, 0];
    const c2s = [
      [0, 0, 0],
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [0, 255, 255],
      [255, 0, 255],
      [255, 255, 0],
      [255, 255, 255],
    ];
    for (const c2 of c2s) {
      const diff = calcColorDistance(c1, c2);
      if (diff > diffMax) {
        diffMax = diff;
        c = c2;
      }
    }
    return `rgba(${c[0]},${c[1]},${c[2]},1.0)`;
  }

  function hsv2rgb(h, s, v_) {
    const ii = h / 60 + 60; // ここでiiがマイナスになるようなhには非対応です。
    const v = Math.floor(v_);
    const f = ii - Math.floor(ii);
    const p = Math.round(v * (1 - s / 255));
    const q = Math.round(v * (1 - (s / 255) * f));
    const t = Math.round(v * (1 - (s / 255) * (1 - f)));
    switch (Math.floor(ii) % 6) {
      case 0:
        return [v, t, p];
      case 1:
        return [q, v, p];
      case 2:
        return [p, v, t];
      case 3:
        return [p, q, v];
      case 4:
        return [t, p, v];
      case 5:
        return [v, p, q];
    }
  }

  const hueDefault = 210;
  const hueRadDefault = ((hueDefault - 60) * Math.PI) / 180 - Math.PI / 2;
  const satDefault = 255;
  const valDefault = 128;
  let hueRad = hueRadDefault;
  let hueValue = hueDefault;
  let satValue = satDefault;
  let valValue = valDefault;

  let hueMode = false;
  let svMode = false;
  let colorPointerId = null;

  function getXYonColorCanvas(e) {
    const bounds = elems.canvasForColor.getBoundingClientRect();
    return [
      ((e.clientX - bounds.left) * elems.canvasForColor.width) / bounds.width,
      ((e.clientY - bounds.top) * elems.canvasForColor.height) / bounds.height,
    ];
  }

  function onColorSelectEnd(e) {
    if (e.pointerId !== colorPointerId) return;
    colorPointerId = null;
    hueMode = false;
    svMode = false;
  }
  function onColorSelectStart(e) {
    if (!e.isPrimary || e.button !== 0) return;
    colorPointerId = e.pointerId;
    elems.canvasForColor.setPointerCapture(e.pointerId);
    hueMode = false;
    svMode = false;
    const xy = getXYonColorCanvas(e);
    const x = xy[0];
    const y = xy[1];
    const rr = (hueCx - x) * (hueCx - x) + (hueCy - y) * (hueCy - y);
    if (hueMinR * hueMinR < rr && rr < hueMaxR * hueMaxR) {
      hueMode = true;
    } else if (svX0 <= x && x <= svX0 + svSize && svY0 <= y && y <= svY0 + svSize) {
      svMode = true;
    }
    onColorSelecting(e);
  }
  function onColorSelecting(e) {
    if (e.pointerId !== colorPointerId) return;
    if (!hueMode && !svMode) return;
    e.preventDefault();

    const xy = getXYonColorCanvas(e);
    const x = xy[0];
    const y = xy[1];
    let flag = false;
    if (hueMode) {
      flag = true;
      let rad = Math.atan2(y - hueCy, x - hueCx);
      rad += Math.PI / 2; // (0, 1)を0度とするためにπ/2を足します。
      rad += Math.PI / hueSplitNum;
      const hueI = Math.floor(rad / ((2 * Math.PI) / hueSplitNum));
      hueRad = ((2 * Math.PI) / hueSplitNum) * hueI - Math.PI / 2;
      hueValue = (360 * hueI) / hueSplitNum + 60;
    } else if (svMode) {
      flag = true;
      satValue = Math.max(0, Math.min(255, ((x - svX0) / svSize) * 255));
      valValue = Math.max(0, Math.min(255, 255 - ((y - svY0) / svSize) * 255));
    }
    if (flag) {
      const rgb = hsv2rgb(hueValue, satValue, valValue);
      const rgbProper = hsv2rgb(hueValue, satValue / 2, (valValue + 255) / 2);

      colorFillProperPiece = `rgba(${rgbProper[0]},${rgbProper[1]},${rgbProper[2]},1.0)`;
      colorFillNormalPiece = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},1.0)`;
      colorStrokeLozenge = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.5)`;
      colorFillProperPieceIndex = calcIndexColorText(rgbProper);
      colorFillNormalPieceIndex = calcIndexColorText(rgb);

      ctxColor.clearRect(0, 0, elems.canvasForColor.width, elems.canvasForColor.height);
      drawHSV();
      updateColors();
    }
  }

  function drawHSV() {
    function drawSelectedCircle(x, y) {
      ctxColor.save();
      ctxColor.strokeStyle = 'black';
      ctxColor.beginPath();
      ctxColor.arc(x, y, 7, 0, 2 * Math.PI, false);
      ctxColor.stroke();

      ctxColor.strokeStyle = 'white';
      ctxColor.beginPath();
      ctxColor.arc(x, y, 8, 0, 2 * Math.PI, false);
      ctxColor.stroke();
      ctxColor.restore();
    }

    function drawHueCircle() {
      ctxColor.save();
      ctxColor.beginPath();
      ctxColor.arc(hueCx, hueCy, hueMinR, 2 * Math.PI, 0, true);
      ctxColor.arc(hueCx, hueCy, hueMaxR, 0, 2 * Math.PI, false);
      ctxColor.clip();

      for (let i = 0; i < hueSplitNum; ++i) {
        const currRad = ((2 * Math.PI) / hueSplitNum) * (i - 0.5);
        const nextRad = ((2 * Math.PI) / hueSplitNum) * (i + 0.5);
        const rgb = hsv2rgb((360 * i) / hueSplitNum + 60, 255, 255);
        ctxColor.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        ctxColor.strokeStyle = ctxColor.fillStyle;

        ctxColor.beginPath();
        ctxColor.moveTo(hueCx, hueCy);
        ctxColor.lineTo(hueCx + 2 * hueR * Math.sin(currRad), hueCy - 2 * hueR * Math.cos(currRad));
        ctxColor.lineTo(hueCx + 2 * hueR * Math.sin(nextRad), hueCy - 2 * hueR * Math.cos(nextRad));
        ctxColor.lineTo(hueCx, hueCy);
        ctxColor.fill();
        ctxColor.stroke();
      }
      ctxColor.restore();
    }

    function drawHSVStroke() {
      ctxColor.strokeStyle = 'gray';

      // H
      ctxColor.beginPath();
      ctxColor.arc(hueCx, hueCy, hueMinR, 2 * Math.PI, 0, true);
      ctxColor.stroke();
      ctxColor.beginPath();
      ctxColor.arc(hueCx, hueCy, hueMaxR, 0, 2 * Math.PI, true);
      ctxColor.stroke();

      // SV
      ctxColor.strokeRect(svX0, svY0, svSize, svSize);
    }

    function drawSVRect() {
      ctxColor.save();
      const satGrad = ctxColor.createLinearGradient(svX0, 0, svX0 + svSize, 0);
      satGrad.addColorStop(0.0, 'white');
      const color = hsv2rgb(hueValue, 255, 255);
      satGrad.addColorStop(1.0, `rgb(${color[0]},${color[1]},${color[2]})`);
      ctxColor.fillStyle = satGrad;
      ctxColor.fillRect(svX0, svY0, svSize, svSize);

      const valGrad = ctxColor.createLinearGradient(0, svY0, 0, svY0 + svSize);
      valGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      valGrad.addColorStop(1.0, 'rgba(0, 0, 0, 1)');
      ctxColor.fillStyle = valGrad;
      ctxColor.fillRect(svX0, svY0, svSize, svSize);

      drawSelectedCircle(svX0 + (satValue / 255) * svSize, svY0 + svSize - (valValue / 255) * svSize);
      ctxColor.restore();
    }

    drawHueCircle();
    drawSVRect();
    drawHSVStroke();
    const r = (hueMinR + hueMaxR) / 2;
    drawSelectedCircle(hueCx + r * Math.cos(hueRad), hueCy + r * Math.sin(hueRad));
  }

  function drawColorSelector() {
    ctxColor = elems.canvasForColor.getContext('2d');
    hueCx = elems.canvasForColor.width / 2;
    hueCy = elems.canvasForColor.height / 2;
    svX0 = hueCx - svSize / 2;
    svY0 = hueCy - svSize / 2;

    elems.canvasForColor.addEventListener('pointerdown', onColorSelectStart);
    elems.canvasForColor.addEventListener('pointermove', onColorSelecting);
    elems.canvasForColor.addEventListener('pointerup', onColorSelectEnd);
    elems.canvasForColor.addEventListener('pointercancel', onColorSelectEnd);
    elems.canvasForColor.addEventListener('lostpointercapture', onColorSelectEnd);
    drawHSV();
  }

  function onButtonClickDefaultColor() {
    ctxColor.clearRect(0, 0, elems.canvasForColor.width, elems.canvasForColor.height);
    colorFillProperPiece = colorFillProperPieceDefault;
    colorFillNormalPiece = colorFillNormalPieceDefault;
    colorStrokeLozenge = colorStrokeLozengeDefault;
    colorFillUnusedPieceIndex = colorFillUnusedPieceIndexDefault;
    colorFillProperPieceIndex = colorFillProperPieceIndexDefault;
    colorFillNormalPieceIndex = colorFillNormalPieceIndexDefault;

    hueRad = hueRadDefault;
    hueValue = hueDefault;
    satValue = satDefault;
    valValue = valDefault;
    drawColorSelector();
    updateColors();
  }

  function onClickOpenClose(clickId) {
    setSectionExpanded(clickId, document.getElementById(clickId).hidden);
  }

  function setSectionExpanded(id, expanded) {
    if (id === 'savedata' && !expanded) setHistoryPlaying(false);
    if (id === 'random') {
      if (expanded) updateRandomSpeed();
      else stopRandom();
    }
    document.getElementById(id).hidden = !expanded;
    const title = document.getElementById(`${id}-title`);
    title.parentElement.setAttribute('aria-expanded', String(expanded));
  }

  window.tyo2020pzl.drawColorSelector = drawColorSelector;
  window.tyo2020pzl.onClickOpenClose = onClickOpenClose;
})();
