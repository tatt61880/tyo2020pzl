(function () {
  'use strict';

  window.tyo2020pzl = window.tyo2020pzl ? window.tyo2020pzl : {};

  let num = -1; // ベースとなる多角形の頂点数
  let numPrev; // コンソールからnumの値を変更してinitした時にも再読み込みされるように。
  let pieceNum;
  const sin = [];
  const cos = [];
  const nextId = [];
  let pointSize;

  const colorFillBackground = 'white';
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
  let playbackTimer = null;
  let firstCompletion = null;

  const OptionType = {
    checkbox: 1,
    radio: 2,
  };

  // for Options
  const options = {
    target: { type: OptionType.radio, onchange: onOptionTargetChanged },
    shape: { type: OptionType.radio, onchange: onOptionShapeChanged },

    coloredProperPieces: { type: OptionType.checkbox, onchange: draw },
    showPoints: { type: OptionType.checkbox, onchange: draw },
    showLozenges: { type: OptionType.checkbox, onchange: draw },
    showUnusedPieces: { type: OptionType.checkbox, onchange: draw },
    showIndex: { type: OptionType.checkbox, onchange: draw },
    showLines: { type: OptionType.checkbox, onchange: draw },

    showTweetButton: {
      type: OptionType.checkbox,
      onchange: onOptionShowTweetButtonChanged,
    },
  };

  const elems = {
    buttonLoad: { click: onButtonClickSavedataLoad },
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
    textareaSavedata: { focus: () => setHistoryPlaying(false) },

    buttonDefaultColor: { click: onButtonClickDefaultColor },
    buttonResetShape: { click: onButtonClickResetShape },
    buttonRandom: {},
    buttonRandomInterval: { click: onButtonClickRandomInterval },
    buttonRandomIntervalStop: { click: onButtonClickRandomIntervalStop },
    rangeRandom: { change: oninputRange, input: oninputRange },

    radioButtonModeEasy: { change: onRadioButtonChangeLevel },
    radioButtonModeNormal: { change: onRadioButtonChangeLevel },

    canvasForColor: {},
  };

  let clickCount = { total: 0, red: 0, green: 0 };
  let completedFlag = false;

  let canvas;
  let canvasTarget;
  let centerX;
  let centerY;
  let ctx;
  let ctxTarget;

  let scale;
  const r = [];
  const rr = [];
  const L = [];
  const rects = [];

  const rectTypes = [];
  const rots = [];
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

  const myImg = new Image();
  let bShapeImage = false;
  let imageUrl = null;

  window.addEventListener('DOMContentLoaded', onLoad);

  function updateButtonPressed(event) {
    if (!event.isPrimary || event.pointerType === 'mouse') return;
    const button = event.target.closest?.(
      'button.round, button.playback-button, input[type="button"], input[type="file"], a.twitter-share-button'
    );
    button?.classList.toggle('is-held', event.type === 'pointerdown' && event.button === 0);
  }

  function initEventListener() {
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) {
      document.addEventListener(type, updateButtonPressed);
    }
    for (const elemId in elems) {
      const elem = document.getElementById(elemId);
      const elemInfo = elems[elemId];
      for (const key in elemInfo) {
        elem.addEventListener(key, elemInfo[key], false);
      }

      elems[elemId] = elem;
    }
    initRepeatControls();

    const myFile = document.getElementById('myFile');
    // 画像ファイル選択時の処理です。
    myFile.addEventListener(
      'change',
      function () {
        const file = myFile.files[0];
        if (!file) return;
        removeShapeImage();
        const blobUrl = window.URL.createObjectURL(file);
        imageUrl = blobUrl;
        myImg.onload = function () {
          if (imageUrl !== blobUrl) return;
          bShapeImage = true;
          const preview = document.createElement('img');
          preview.src = blobUrl;
          preview.alt = '選択した模様';
          document.getElementById('myFileImg').replaceChildren(preview);
          draw();
        };
        myImg.onerror = function () {
          if (imageUrl !== blobUrl) return;
          removeShapeImage();
          draw();
          window.alert(
            'この画像を読み込めませんでした。別の画像を選択してください。'
          );
        };
        myImg.src = blobUrl;
      },
      false
    );
  }

  // オプションの初期化
  function initOptions() {
    for (const optionName in options) {
      const optionType = options[optionName].type;
      const optionOnchange = options[optionName].onchange;
      switch (optionType) {
        case OptionType.checkbox:
          {
            const elem = document.getElementById(`options-${optionName}`);
            options[optionName] = elem.checked;
            elem.addEventListener(
              'change',
              function () {
                options[optionName] = elem.checked;
                optionOnchange();
              },
              false
            );
          }
          break;
        case OptionType.radio:
          {
            const elems = document.getElementsByName(`options-${optionName}`);
            for (const elem of elems) {
              if (elem.checked) {
                options[optionName] = elem.value;
              }
              elem.addEventListener(
                'change',
                function () {
                  if (elem.checked) {
                    options[optionName] = elem.value;
                  }
                  optionOnchange();
                },
                false
              );
            }
          }
          break;
      }
    }
  }

  function onLoad() {
    initOptions();
    initEventListener();

    let dataLoad;
    // analyzing url
    {
      const params = new URLSearchParams(location.search);
      num = params.has('level') ? Number(params.get('level')) : 12;
      dataLoad = params.get('s') || '';
      const MAX_LEVEL = 70;
      if (!Number.isInteger(num) || num < 4 || num > MAX_LEVEL) {
        window.alert(
          `レベルは4〜${MAX_LEVEL}の偶数を指定してください。レベル12を読み込みます。`
        );
        num = 12;
      } else if (num % 2 === 1) {
        if (
          window.confirm(`奇数レベルには未対応です。申し訳ありません。
  1つ下のレベル（レベル${num - 1}）を読み込みます。良いですか？
  （キャンセルした場合、レベル12を読み込みます。）`)
        ) {
          num--;
        } else {
          num = 12;
        }
      }

      if (num === 6 || num === 12) {
        document.getElementById('upperTitle').style.display = 'block';
        document.getElementById('lowerTitle').style.display = 'none';
      } else {
        document.getElementById('upperTitle').style.display = 'none';
        document.getElementById('lowerTitle').style.display = 'block';
        options.target = '';
        for (const elem of document.getElementsByName('options-target')) {
          elem.checked = false;
        }
        document.getElementById('targetLocation').style.display = 'none';
        document.getElementById('coloredProperPieces').style.display = 'none';
        document.getElementById('options-coloredProperPieces').checked = false;
        options.coloredProperPieces = false;
      }
      // console.log("level = " + num);
      numPrev = num;
      numChanged();

      document.getElementById('finish').style.display = 'none';
      document.getElementById('radioButtonModeEasy').checked = num === 6;
      document.getElementById('radioButtonModeNormal').checked = num === 12;

      const selectLevel = document.getElementById('selectLevel');
      selectLevel.onchange = function () {
        const selectedItem = this.options[this.selectedIndex];
        num = Number(selectedItem.value);
        numChanged();
      };
      if (
        ![...selectLevel.options].some((option) => Number(option.value) === num)
      ) {
        const option = document.createElement('option');
        option.value = String(num);
        option.textContent = `レベル${num}`;
        selectLevel.appendChild(option);
      }
      selectLevel.value = String(num);
    }

    canvas = document.getElementById('canvasMain');
    canvasTarget = document.getElementById('canvasTarget');
    canvas.addEventListener('click', onClick);

    updateTargetLocation();
    updateShapeType();
    updateShowTweetButton();

    init();
    const maxLength = 10000;
    const length = dataLoad.length;
    if (length === 0) {
      refreshState();
    } else if (length < maxLength) {
      document.getElementById('textareaSavedata').value = dataLoad;
      loadData(dataLoad);
    } else {
      window.alert(`読み込もうとしたデータは${length}文字のデータです。
  ${maxLength}文字以上のデータは自動では読み込みません。
  （処理に時間がかかる可能性があるためです。）
  読み込みたい場合は、セーブデータからロードしてください。`);
      refreshState();
      document.getElementById('textareaSavedata').value = dataLoad;
    }
  }

  function initScale() {
    // 計算座標は固定し、画面サイズに応じた拡縮はCSSに任せる。
    const canvasSize = 600;
    canvas.setAttribute('width', canvasSize);
    canvas.setAttribute('height', canvasSize);
    canvasTarget.setAttribute('width', canvasSize);
    canvasTarget.setAttribute('height', canvasSize);
    centerX = canvas.width / 2;
    centerY = canvas.height / 2;
    ctx = canvas.getContext('2d');
    ctxTarget = canvasTarget.getContext('2d');
    scale = (centerX * 3) / 2 / num;
    pointSize = (10 * scale) / 25;
    if (pointSize > 15) pointSize = 15;
    if (pointSize < 4) pointSize = 4;
  }

  function updateTargetLocation() {
    options.target = '';
    for (const elem of document.getElementsByName('options-target')) {
      if (elem.checked) {
        options.target = elem.value;
      }
    }
    document.getElementById('divTargetCanvas').style.display =
      options.target === 'other' ? 'block' : 'none';
  }

  function updateShapeType() {
    const elems = document.getElementsByName('options-shape');
    for (const elem of elems) {
      if (elem.checked) {
        options.shape = elem.value;
      }
    }
  }

  function updateShowTweetButton() {
    if (options.showTweetButton) {
      addTweetButton(false);
    }
    document.getElementById('buttonTweet').style.display =
      options.showTweetButton ? 'inline' : 'none';
  }

  function initializePairVartex() {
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
      pieceVertexX[idx] = [
        cx + xc - ys,
        cx - xc - ys,
        cx - xc + ys,
        cx + xc + ys,
      ];
      pieceVertexY[idx] = [
        cy + xs + yc,
        cy - xs + yc,
        cy - xs - yc,
        cy + xs - yc,
      ];
    }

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
            if (
              nearlyEqual(point1X, pieceVertexX[piece2id][point2id]) &&
              nearlyEqual(point1Y, pieceVertexY[piece2id][point2id])
            ) {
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

  function initializeState() {
    const rotX = centerX;
    const rotY =
      (Math.pow(
        Math.pow(rr[num / 2 - 1], 2.0) - Math.pow(r[0] / 2.0, 2.0),
        0.5
      ) +
        rects[0].h / 2.0) /
      2.0;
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
    initializePairVartex();
    calcClickPoints();
  }

  function setTargetState() {
    const rot1X = [];
    const rot1Y = [];
    const rot2X = [];
    const rot2Y = [];

    const rx1 = 0.0;
    const ry1 =
      (Math.pow(
        Math.pow(rr[num / 2 - 1], 2.0) - Math.pow(r[0] / 2.0, 2.0),
        0.5
      ) +
        rects[0].h / 2.0) /
      2.0;

    let theta;
    for (let i = 0; i < 3; i++) {
      theta = (i * 2 * num) / 3.0;
      rot1X[i] = centerX + rx1 * cos[theta] - ry1 * sin[theta];
      rot1Y[i] = centerY + rx1 * sin[theta] + ry1 * cos[theta];
    }

    const rx2A = L[num / 6] / 2.0;
    const ry2A = -Math.pow(
      Math.pow(rr[num / 6], 2.0) - Math.pow(rx2A, 2.0),
      0.5
    );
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
        } else if (
          j + 1 < index - (num * 2) / 3 &&
          index - (num * 2) / 3 < j + 1 + (num / 6) * 2 &&
          index - (num * 2) / 3 < num - j
        ) {
          typeNum = 2;
        } else if (
          j + 1 < index - (num * 4) / 3 &&
          index - (num * 4) / 3 < j + 1 + (num / 6) * 2 &&
          index - (num * 4) / 3 < num - j
        ) {
          typeNum = 3;
        } else if (j + 1 < index && index < num - j) {
          typeNum = 1;
          unusedFlag = true;
        } else if (
          j + 1 < index - (num * 2) / 3 &&
          index - (num * 2) / 3 < num - j
        ) {
          typeNum = 2;
          unusedFlag = true;
        } else if (
          j + 1 < index - (num * 4) / 3 &&
          index - (num * 4) / 3 < num - j
        ) {
          typeNum = 3;
          unusedFlag = true;
        } else if (
          j + 1 < index + (num * 2) / 3 &&
          index + (num * 2) / 3 < num - j
        ) {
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
          cx =
            (cxOld - rot1X[posIdx]) * cos[rotAdd] -
            (cyOld - rot1Y[posIdx]) * sin[rotAdd] +
            rot1X[posIdx];
          cy =
            (cxOld - rot1X[posIdx]) * sin[rotAdd] +
            (cyOld - rot1Y[posIdx]) * cos[rotAdd] +
            rot1Y[posIdx];
          rot += rotAdd;
        }

        for (let n = 0; n < 3; n++) {
          if (
            j + 1 < index - (num * 2 * n) / 3 &&
            index - (num * 2 * n) / 3 < num / 3 + 1 - j
          ) {
            unusedFlag = false;
            const rotAdd = num;
            const cxOld = cx;
            const cyOld = cy;
            cx =
              (cxOld - rot2X[posIdx]) * cos[rotAdd] -
              (cyOld - rot2Y[posIdx]) * sin[rotAdd] +
              rot2X[posIdx];
            cy =
              (cxOld - rot2X[posIdx]) * sin[rotAdd] +
              (cyOld - rot2Y[posIdx]) * cos[rotAdd] +
              rot2Y[posIdx];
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
    const repeatIntervalMs = 140;
    const { buttonUndo, buttonRedo, buttonRandom } = elems;
    let held = null;

    function stepButton(button) {
      if (button === buttonRandom) moveRandom();
      else stepHistory(button);
    }

    function stopRepeat() {
      if (!held) return;
      clearInterval(held.timer);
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
        timer: setInterval(step, repeatIntervalMs),
      };
      step();

      function step() {
        stepButton(button);
        if (button.disabled) stopRepeat();
      }
    }

    document.addEventListener(
      'pointerdown',
      (event) => {
        if (event.isPrimary && event.button === 0) stopRepeat();
      },
      true
    );
    for (const button of [buttonUndo, buttonRedo, buttonRandom]) {
      button.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        if (button === buttonRandom) button.focus({ preventScroll: true });
        button.setPointerCapture(event.pointerId);
        startRepeat(button, event);
      });
      // ポインターは押した時点で処理済み。キーボードや支援技術からのクリックも受け付ける。
      button.addEventListener('click', (event) => {
        if (event.detail === 0) stepButton(button);
      });
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      document.addEventListener(
        type,
        (event) => {
          if (event.pointerId === held?.pointerId) stopRepeat();
        },
        true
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
        event.target.closest?.(
          'textarea, select, input:not([type="button"]), [contenteditable]'
        )
      )
        return;
      const key = event.key.toLowerCase();
      let button;
      if (key === 'z' || key === 'arrowleft') {
        button = buttonUndo;
      } else if (key === 'y' || key === 'arrowright') {
        button = buttonRedo;
      } else if (
        event.target === buttonRandom && (key === ' ' || key === 'enter')
      ) {
        button = buttonRandom;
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
    buttonRandom.addEventListener('blur', stopRepeat);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopRepeat();
        setHistoryPlaying(false);
      }
    });
    window.addEventListener('blur', stopRepeat);
  }

  function init() {
    document.getElementById('textClickCount').innerText = '初期化中…';

    if (numPrev !== num) {
      numPrev = num;
      numChanged();
    }
    initScale();

    {
      clickCount = { total: 0, red: 0, green: 0 };
      completedFlag = false;
      firstCompletion = null;
      history = [];
      historyIndex = 0;
    }

    pieceNum = (num * num) / 2 - num;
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
      points[i] = { x: scale * cos[2 * i], y: scale * sin[2 * i] };
    }
    for (let i = 0; i < num / 2; i++) {
      const dx = points[0].x - points[i + 1].x;
      const dy = points[0].y - points[i + 1].y;
      L[i] = Math.sqrt(dx * dx + dy * dy);
    }
    for (let i = 0; i < num / 2 - 1; i++) {
      rects[i] = { w: L[num / 2 - 2 - i], h: L[i] };
    }
    r[0] = L[num / 2 - 2];
    for (let i = 1; i < num / 2 - 1; i++) {
      r[i] =
        Math.pow(
          Math.pow(r[i - 1] + rects[i - 1].w / 2.0, 2.0) +
            Math.pow(rects[i - 1].h / 2.0, 2.0) -
            Math.pow(rects[i].h / 2.0, 2.0),
          0.5
        ) +
        rects[i].w / 2.0;
    }
    rr[0] = L[num / 2 - 1] / 2.0;
    for (let i = 1; i < num / 2; i++) {
      rr[i] = Math.pow(
        Math.pow(
          Math.pow(
            Math.pow(rr[i - 1], 2.0) - Math.pow(rects[i - 1].h / 2.0, 2.0),
            0.5
          ) + rects[i - 1].w,
          2.0
        ) + Math.pow(rects[i - 1].h / 2.0, 2.0),
        0.5
      );
    }

    initializeState();
    setTargetState();
    initProperFlags();
  }

  function numChanged() {
    const params = new URLSearchParams(location.search);
    const numUrl = params.has('level') ? Number(params.get('level')) : 12;
    if (numUrl !== num) location.search = `?level=${num}`;
  }

  function showIndex(idx, cx, cy, unusedFlag, bProperFlag) {
    ctx.save();
    if (unusedFlag) {
      ctx.fillStyle = colorFillUnusedPieceIndex;
    } else {
      if (bProperFlag) {
        ctx.fillStyle = colorFillProperPieceIndex;
      } else {
        ctx.fillStyle = colorFillNormalPieceIndex;
      }
    }
    ctx.fillText(idx, cx - 4, cy + 4);
    ctx.restore();
  }

  function drawPiece(idx) {
    const rectType = rectTypes[idx];
    const cx = cxs[idx];
    const cy = cys[idx];
    const rot = rots[idx];
    const unusedFlag = unusedFlags[idx];
    const bProperFlag = options.coloredProperPieces && properFlags[idx] !== -1;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(cx, cy);
    ctx.rotate((rot * Math.PI) / num);

    if (unusedFlag) {
      if (options.showUnusedPieces) {
        ctx.fillStyle = colorFillUnusedPiece;
        ctx.strokeStyle = colorStrokeUnusedPiece;
        drawShape(ctx, rectType, true);
      }
    } else {
      if (options.coloredProperPieces && bProperFlag) {
        ctx.fillStyle = ctx.strokeStyle = colorFillProperPiece;
      } else {
        ctx.fillStyle = ctx.strokeStyle = colorFillNormalPiece;
      }
      drawShape(ctx, rectType, false);
    }

    if (options.showLozenges) {
      ctx.strokeStyle = colorStrokeLozenge;
      ctx.beginPath();
      ctx.moveTo(0, rects[rectType].h);
      ctx.lineTo(rects[rectType].w, 0);
      ctx.lineTo(0, -rects[rectType].h);
      ctx.lineTo(-rects[rectType].w, 0);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();

    if (options.showIndex) {
      showIndex(idx, cx, cy, unusedFlag, bProperFlag);
    }
  }

  function drawShape(ctx, rectType, strokeOn) {
    ctx.save();
    ctx.beginPath();
    let h = rects[rectType].h;
    let w = rects[rectType].w;
    if (bShapeImage) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.lineTo(0, h);
      ctx.lineTo(w, 0);
      ctx.lineTo(0, -h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(
        myImg,
        0,
        0,
        myImg.width,
        myImg.height,
        -w,
        -h,
        w * 2,
        h * 2
      );
      ctx.restore();
    } else if (options.shape === 'ellipse') {
      ctx.scale(1, h / w);
      ctx.arc(0, 0, w / Math.sqrt(2.0), 0, 2 * Math.PI, false);
    } else if (options.shape === 'octagram') {
      const hDiv2 = h / 2;
      const wDiv2 = w / 2;
      ctx.moveTo(0, h);
      ctx.lineTo(wDiv2, -hDiv2);
      ctx.lineTo(-w, 0);
      ctx.lineTo(wDiv2, hDiv2);
      ctx.lineTo(0, -h);
      ctx.lineTo(-wDiv2, hDiv2);
      ctx.lineTo(w, 0);
      ctx.lineTo(-wDiv2, -hDiv2);
      ctx.closePath();
    } else if (options.shape === 'octangle') {
      ctx.moveTo(w / 3, (h * 2) / 3);
      ctx.lineTo((w * 2) / 3, h / 3);
      ctx.lineTo((w * 2) / 3, -h / 3);
      ctx.lineTo(w / 3, (-h * 2) / 3);
      ctx.lineTo(-w / 3, (-h * 2) / 3);
      ctx.lineTo((-w * 2) / 3, -h / 3);
      ctx.lineTo((-w * 2) / 3, h / 3);
      ctx.lineTo(-w / 3, (h * 2) / 3);
      ctx.closePath();
    } else if (options.shape === 'espille1') {
      // ※ellipseの逆スペル
      ctx.scale(1, h / w);
      const r = w / Math.sqrt(2.0);
      const piDiv4 = Math.PI / 4;
      ctx.arc(0, w, r, 5 * piDiv4, 7 * piDiv4, false);
      ctx.arc(w, 0, r, 3 * piDiv4, 5 * piDiv4, false);
      ctx.arc(0, -w, r, piDiv4, 3 * piDiv4, false);
      ctx.arc(-w, 0, r, -1 * piDiv4, piDiv4, false);
    } else if (options.shape === 'espille2') {
      ctx.scale(1, h / w);
      const r = w;
      const piDiv2 = Math.PI / 2;
      ctx.arc(w, w, r, 2 * piDiv2, 3 * piDiv2, false);
      ctx.arc(w, -w, r, piDiv2, 2 * piDiv2, false);
      ctx.arc(-w, -w, r, 0 * piDiv2, piDiv2, false);
      ctx.arc(-w, w, r, -1 * piDiv2, 0 * piDiv2, false);
    } else if (options.shape === 'cross1') {
      const wDiv2 = w / 2;
      const r = w;
      ctx.scale(1, h / w);
      const piDiv6 = Math.PI / 6;
      ctx.arc(wDiv2, wDiv2, r, 6 * piDiv6, 7 * piDiv6, false);
      ctx.arc(wDiv2, -wDiv2, r, 5 * piDiv6, 6 * piDiv6, false);
      ctx.arc(-wDiv2, wDiv2, r, 9 * piDiv6, 10 * piDiv6, false);
      ctx.arc(wDiv2, wDiv2, r, 8 * piDiv6, 9 * piDiv6, false);
      ctx.arc(-wDiv2, -wDiv2, r, 0 * piDiv6, piDiv6, false);
      ctx.arc(-wDiv2, wDiv2, r, 11 * piDiv6, 12 * piDiv6, false);
      ctx.arc(wDiv2, -wDiv2, r, 3 * piDiv6, 4 * piDiv6, false);
      ctx.arc(-wDiv2, -wDiv2, r, 2 * piDiv6, 3 * piDiv6, false);
    } else if (options.shape === 'cross2') {
      const r = w * Math.sqrt(2.0);
      ctx.scale(1, h / w);
      const piDiv12 = Math.PI / 12;
      ctx.arc(0, w, r, 15 * piDiv12, 17 * piDiv12, false);
      ctx.arc(w, 0, r, 13 * piDiv12, 15 * piDiv12, false);
      ctx.arc(-w, 0, r, 21 * piDiv12, 23 * piDiv12, false);
      ctx.arc(0, w, r, 19 * piDiv12, 21 * piDiv12, false);
      ctx.arc(0, -w, r, 3 * piDiv12, 5 * piDiv12, false);
      ctx.arc(-w, 0, r, 25 * piDiv12, 27 * piDiv12, false);
      ctx.arc(w, 0, r, 9 * piDiv12, 11 * piDiv12, false);
      ctx.arc(0, -w, r, 7 * piDiv12, 9 * piDiv12, false);
    } else if (options.shape === 'flower1') {
      const wDiv2 = w / 2;
      const r = wDiv2;
      ctx.scale(1, h / w);
      const piDiv2 = Math.PI / 2;
      ctx.arc(0, wDiv2, r, 2 * piDiv2, 4 * piDiv2, false);
      ctx.arc(wDiv2, 0, r, piDiv2, 3 * piDiv2, false);
      ctx.arc(0, -wDiv2, r, 0 * piDiv2, 2 * piDiv2, false);
      ctx.arc(-wDiv2, 0, r, 3 * piDiv2, piDiv2, false);
    } else if (options.shape === 'flower2') {
      const wDiv2 = w / 2;
      const r = wDiv2 * Math.sqrt(2.0);
      ctx.scale(1, h / w);
      const piDiv4 = Math.PI / 4;
      ctx.arc(wDiv2, wDiv2, r, 3 * piDiv4, 7 * piDiv4, false);
      ctx.arc(wDiv2, -wDiv2, r, piDiv4, 5 * piDiv4, false);
      ctx.arc(-wDiv2, -wDiv2, r, 7 * piDiv4, 3 * piDiv4, false);
      ctx.arc(-wDiv2, wDiv2, r, 5 * piDiv4, piDiv4, false);
    } else if (options.shape === 'rectS') {
      const rate = 0.5;
      ctx.moveTo(0, h * rate);
      ctx.lineTo(w * rate, 0);
      ctx.lineTo(0, -h * rate);
      ctx.lineTo(-w * rate, 0);
      ctx.closePath();
    } else if (options.shape === 'rect') {
      const rate = 0.8;
      ctx.moveTo(0, h * rate);
      ctx.lineTo(w * rate, 0);
      ctx.lineTo(0, -h * rate);
      ctx.lineTo(-w * rate, 0);
      ctx.closePath();
    } else if (options.shape === 'rects') {
      const paddingRate = 0.1;
      const wDiv2 = w / 2;
      const hDiv2 = h / 2;

      {
        ctx.beginPath();
        ctx.moveTo(0, h * (1 - paddingRate));
        ctx.lineTo(wDiv2 * (1 - paddingRate * 2), hDiv2);
        ctx.lineTo(0, h * paddingRate);
        ctx.lineTo(-wDiv2 * (1 - paddingRate * 2), hDiv2);
        ctx.closePath();
      }
      ctx.fill();
      {
        ctx.beginPath();
        ctx.moveTo(wDiv2, hDiv2 * (1 - paddingRate * 2));
        ctx.lineTo(w * (1 - paddingRate), 0);
        ctx.lineTo(wDiv2, -hDiv2 * (1 - paddingRate * 2));
        ctx.lineTo(w * paddingRate, 0);
        ctx.closePath();
      }
      ctx.fill();
      {
        ctx.beginPath();
        ctx.moveTo(0, -h * (1 - paddingRate));
        ctx.lineTo(wDiv2 * (1 - paddingRate * 2), -hDiv2);
        ctx.lineTo(0, -h * paddingRate);
        ctx.lineTo(-wDiv2 * (1 - paddingRate * 2), -hDiv2);
        ctx.closePath();
      }
      ctx.fill();
      {
        ctx.beginPath();
        ctx.moveTo(-wDiv2, hDiv2 * (1 - paddingRate * 2));
        ctx.lineTo(-w * (1 - paddingRate), 0);
        ctx.lineTo(-wDiv2, -hDiv2 * (1 - paddingRate * 2));
        ctx.lineTo(-w * paddingRate, 0);
        ctx.closePath();
      }
      ctx.fill();
      if (strokeOn) {
        // TODO 暫定的にコピペで実装しているのをまともなコードに修正する。
        {
          ctx.beginPath();
          ctx.moveTo(0, h * (1 - paddingRate));
          ctx.lineTo(wDiv2 * (1 - paddingRate * 2), hDiv2);
          ctx.lineTo(0, h * paddingRate);
          ctx.lineTo(-wDiv2 * (1 - paddingRate * 2), hDiv2);
          ctx.closePath();
        }
        ctx.stroke();
        {
          ctx.beginPath();
          ctx.moveTo(wDiv2, hDiv2 * (1 - paddingRate * 2));
          ctx.lineTo(w * (1 - paddingRate), 0);
          ctx.lineTo(wDiv2, -hDiv2 * (1 - paddingRate * 2));
          ctx.lineTo(w * paddingRate, 0);
          ctx.closePath();
        }
        ctx.stroke();
        {
          ctx.beginPath();
          ctx.moveTo(0, -h * (1 - paddingRate));
          ctx.lineTo(wDiv2 * (1 - paddingRate * 2), -hDiv2);
          ctx.lineTo(0, -h * paddingRate);
          ctx.lineTo(-wDiv2 * (1 - paddingRate * 2), -hDiv2);
          ctx.closePath();
        }
        ctx.stroke();
        {
          ctx.beginPath();
          ctx.moveTo(-wDiv2, hDiv2 * (1 - paddingRate * 2));
          ctx.lineTo(-w * (1 - paddingRate), 0);
          ctx.lineTo(-wDiv2, -hDiv2 * (1 - paddingRate * 2));
          ctx.lineTo(-w * paddingRate, 0);
          ctx.closePath();
        }
        ctx.stroke();
      }
    } else if (options.shape === 'plus1') {
      const widthRate = 0.3;
      const wDiv2 = w / 2;
      const hDiv2 = h / 2;
      ctx.moveTo(wDiv2 * (1 - widthRate), hDiv2 * (1 + widthRate));
      ctx.lineTo(wDiv2 * (1 + widthRate), hDiv2 * (1 - widthRate));
      ctx.lineTo(w * widthRate, 0);
      ctx.lineTo(wDiv2 * (1 + widthRate), -hDiv2 * (1 - widthRate));
      ctx.lineTo(wDiv2 * (1 - widthRate), -hDiv2 * (1 + widthRate));
      ctx.lineTo(0, -h * widthRate);
      ctx.lineTo(-wDiv2 * (1 - widthRate), -hDiv2 * (1 + widthRate));
      ctx.lineTo(-wDiv2 * (1 + widthRate), -hDiv2 * (1 - widthRate));
      ctx.lineTo(-w * widthRate, 0);
      ctx.lineTo(-wDiv2 * (1 + widthRate), hDiv2 * (1 - widthRate));
      ctx.lineTo(-wDiv2 * (1 - widthRate), hDiv2 * (1 + widthRate));
      ctx.lineTo(0, h * widthRate);
      ctx.closePath();
    } else if (options.shape === 'plus2') {
      const widthRate = 0.3 / Math.sqrt(2.0);
      ctx.moveTo(-w * widthRate, h * (1 - widthRate));
      ctx.lineTo(w * widthRate, h * (1 - widthRate));
      ctx.lineTo(w * widthRate, h * widthRate);
      ctx.lineTo(w * (1 - widthRate), h * widthRate);
      ctx.lineTo(w * (1 - widthRate), -h * widthRate);
      ctx.lineTo(w * widthRate, -h * widthRate);
      ctx.lineTo(w * widthRate, -h * (1 - widthRate));
      ctx.lineTo(-w * widthRate, -h * (1 - widthRate));
      ctx.lineTo(-w * widthRate, -h * widthRate);
      ctx.lineTo(-w * (1 - widthRate), -h * widthRate);
      ctx.lineTo(-w * (1 - widthRate), h * widthRate);
      ctx.lineTo(-w * widthRate, h * widthRate);
      ctx.closePath();
    } else if (options.shape === 'div') {
      {
        ctx.beginPath();
        ctx.moveTo(w / 3, (h * 2) / 3);
        ctx.lineTo((w * 2) / 3, h / 3);
        ctx.lineTo(-w / 3, (-h * 2) / 3);
        ctx.lineTo((-w * 2) / 3, -h / 3);
        ctx.closePath();
        ctx.fill();
      }
      {
        ctx.beginPath();
        ctx.moveTo((w * 2) / 3, -h / 3);
        ctx.lineTo(w / 3, (-h * 2) / 3);
        ctx.lineTo(
          (w / 3) * 0.72 - ((w * 2) / 3) * 0.28,
          ((-h * 2) / 3) * 0.72 + (h / 3) * 0.28
        );
        ctx.lineTo(
          ((w * 2) / 3) * 0.72 - (w / 3) * 0.28,
          (-h / 3) * 0.72 + ((h * 2) / 3) * 0.28
        );
        ctx.closePath();
        ctx.fill();
      }
      {
        ctx.beginPath();
        ctx.moveTo((-w * 2) / 3, h / 3);
        ctx.lineTo(-w / 3, (h * 2) / 3);
        ctx.lineTo(
          (-w / 3) * 0.72 + ((w * 2) / 3) * 0.28,
          ((h * 2) / 3) * 0.72 - (h / 3) * 0.28
        );
        ctx.lineTo(
          ((-w * 2) / 3) * 0.72 + (w / 3) * 0.28,
          (h / 3) * 0.72 - ((h * 2) / 3) * 0.28
        );
        ctx.closePath();
        ctx.fill();
      }
    } else if (options.shape === 'circle1') {
      ctx.arc(0, 0, 0.5 * h, 0, 2 * Math.PI, false);
    } else if (options.shape === 'circle2') {
      ctx.arc(0, 0, (w * h) / Math.sqrt(w * w + h * h), 0, 2 * Math.PI, false);
    } else if (options.shape === 'circle3') {
      h = rects[0].h;
      ctx.arc(0, 0, 0.5 * h, 0, 2 * Math.PI, false);
    } else if (options.shape === 'circle4') {
      h = rects[0].h;
      w = rects[0].w;
      ctx.arc(0, 0, (w * h) / Math.sqrt(w * w + h * h), 0, 2 * Math.PI, false);
    } else if (options.shape === 'circle5') {
      ctx.arc(0, 0, h, 0, 2 * Math.PI, false);
    } else if (options.shape === 'circle6') {
      ctx.arc(0, 0, w, 0, 2 * Math.PI, false);
    } else if (options.shape === 'lines') {
      const widthRate = 0.25;
      const rate = 1 - widthRate;
      ctx.beginPath();
      ctx.moveTo(-w * rate, -h * widthRate);
      ctx.lineTo(-w, 0);
      ctx.lineTo(-w * rate, h * widthRate);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-w * widthRate, h * rate);
      ctx.lineTo(0, h);
      ctx.lineTo(w * widthRate, h * rate);
      ctx.lineTo(w * widthRate, -h * rate);
      ctx.lineTo(0, -h);
      ctx.lineTo(-w * widthRate, -h * rate);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * rate, -h * widthRate);
      ctx.lineTo(w, 0);
      ctx.lineTo(w * rate, h * widthRate);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
    } else if (options.shape === 'lines2') {
      const widthRate = 0.25;
      const rate = 1 - widthRate;
      ctx.beginPath();
      ctx.moveTo(-w * rate, -h * widthRate);
      ctx.lineTo(-w * rate, h * widthRate);
      ctx.lineTo(-w * widthRate, h * rate);
      ctx.lineTo(-w * widthRate, -h * rate);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * rate, -h * widthRate);
      ctx.lineTo(w * rate, h * widthRate);
      ctx.lineTo(w * widthRate, h * rate);
      ctx.lineTo(w * widthRate, -h * rate);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
    } else if (options.shape === 'none') {
      1;
    } else {
      ctx.rect(-w / 2, -h / 2, w, h);
    }

    if (options.shape !== 'rects' && options.shape !== 'div' && !bShapeImage) {
      if (options.shape === 'circle5' || options.shape === 'circle6') {
        ctx.stroke();
      } else {
        ctx.fill();
        if (strokeOn) ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawTarget(ctx, smallSize, normalColor) {
    ctx.save();
    if (!normalColor) {
      ctx.strokeStyle = colorStrokeTargetPiece;
      ctx.fillStyle = colorFillTargetPiece;
    }
    for (let idx = 0; idx < pieceNum; idx++) {
      if (targetUnusedFlags[idx]) continue;
      const rectType = targetRectTypes[idx];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (smallSize) ctx.scale(0.19, 0.19);
      if (normalColor) {
        if (options.coloredProperPieces && properFlagsTarget[idx] !== -1) {
          ctx.fillStyle = ctx.strokeStyle = colorFillProperPiece;
        } else {
          ctx.fillStyle = ctx.strokeStyle = colorFillNormalPiece;
        }
      }
      ctx.translate(targetCxs[idx], targetCys[idx]);
      ctx.rotate((targetRots[idx] * Math.PI) / num);
      drawShape(ctx, rectType, !normalColor);
    }
    ctx.restore();
  }

  function drawPoints() {
    ctx.save();
    for (let i = 0; i < pointNum; i++) {
      const px = clickPoints[i].px;
      const py = clickPoints[i].py;
      if (clickPoints[i].trio) {
        ctx.fillStyle = colorFillPoint3;
        ctx.strokeStyle = colorStrokePoint3;
      } else {
        ctx.fillStyle = colorFillPoint2;
        ctx.strokeStyle = colorStrokePoint2;
      }
      ctx.beginPath();
      ctx.rect(px - pointSize / 2, py - pointSize / 2, pointSize, pointSize);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCircle(x_, y_, rotStart, rotEnd, strokeStyle) {
    ctx.save();

    const radius = centerX / 20.0;
    const x = x_ * radius;
    const y = y_ * radius;

    ctx.beginPath();
    ctx.arc(x, y, radius, rotStart, rotEnd, false);

    ctx.strokeStyle = 'white';
    ctx.lineWidth = radius / 3.0;
    ctx.stroke();

    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = radius / 4.0;
    ctx.stroke();

    ctx.restore();
  }

  function drawCongratulations() {
    ctx.save();

    ctx.font = 'bold 14px sans-serif';
    ctx.translate(5, 15);
    ctx.fillStyle = 'red';
    ctx.fillText('Congratulations!', 0, 0);

    ctx.fillStyle = 'navy';
    ctx.fillText('TOKYO 2020', 0, 16);
    ctx.restore();

    ctx.save();
    ctx.translate(-3, 50);
    // 五輪マークを描画
    drawCircle(2 + 0 / 60, 0, Math.PI * 0.0, Math.PI * 2.0, '#0081c8'); // 青
    drawCircle(3 + 12 / 60, 1, -Math.PI * 0.5, Math.PI * 1.4, '#fcb131'); // 黄
    drawCircle(4 + 24 / 60, 0, -Math.PI * 0.95, Math.PI * 0.95, 'black'); // 黒
    drawCircle(5 + 36 / 60, 1, -Math.PI * 0.5, Math.PI * 1.4, '#00a651'); // 緑
    drawCircle(6 + 48 / 60, 0, -Math.PI * 0.95, Math.PI * 0.95, '#ee334e'); // 赤
    ctx.restore();
  }

  function drawLines() {
    ctx.save();
    ctx.strokeStyle = 'magenta';
    for (let i = 0; i < pieceNum * 4; i++) {
      const j = pairVertex[i];
      if (j === -1) continue;
      const idxI = Math.floor(i / 4);
      const idxJ = Math.floor(j / 4);
      ctx.beginPath();
      ctx.moveTo(cxs[idxI], cys[idxI]);
      ctx.lineTo(cxs[idxJ], cys[idxJ]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    document.getElementById(
      'textClickCount'
    ).innerText = `現在${clickCount.total}手目です。（赤${clickCount.red}, 緑${clickCount.green}）`;
    ctx.fillStyle = colorFillBackground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctxTarget.fillStyle = colorFillBackground;
    ctxTarget.fillRect(0, 0, canvasTarget.width, canvasTarget.height);

    if (options.target === 'topLeft' && !completedFlag) {
      drawTarget(ctx, true, true);
    } else if (options.target === 'other') {
      drawTarget(ctxTarget, false, true);
    } else if (options.target === 'back') {
      drawTarget(ctx, false, false);
    }
    for (let i = 0; i < pieceNum; i++) {
      drawPiece(i, false);
    }
    if (options.target === 'front') {
      drawTarget(ctx, false, false);
    }

    if (options.showPoints) {
      drawPoints();
    }
    if (options.showLines) {
      drawLines();
    }

    if (completedFlag) {
      drawCongratulations();
    }
  }

  const eps = 0.001;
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
      pieceVertexX[idx] = [
        cx + xc - ys,
        cx - xc - ys,
        cx - xc + ys,
        cx + xc + ys,
      ];
      pieceVertexY[idx] = [
        cy + xs + yc,
        cy - xs + yc,
        cy - xs - yc,
        cy + xs - yc,
      ];
    }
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
        nearlyEqualForRot(
          rots[piece1id],
          rots[piece2id],
          (rectTypes[piece1id] + 1) * 4 === num ? 4 : 2
        )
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
          const px =
            ((cxs[piece1id] + cxs[piece2id] + cxs[piece3id]) * 2 -
              (point1X + point2X + point3X)) /
            3;
          const py =
            ((cys[piece1id] + cys[piece2id] + cys[piece3id]) * 2 -
              (point1Y + point2Y + point3Y)) /
            3;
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
      nearlyEqualForRot(
        targetRots[targetId],
        rots[pieceId],
        (rectTypes[targetId] + 1) * 4 === num ? 4 : 2
      )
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
    if (num !== 6 && num !== 12) return false;
    for (let targetId = 0; targetId < pieceNum; targetId++) {
      if (targetUnusedFlags[targetId]) continue;
      if (properFlagsTarget[targetId] === -1) return false;
    }
    return true;
  }

  function addTweetButton(finished) {
    if (!finished && !options.showTweetButton) return;
    const buttonID = finished ? 'buttonTweet2' : 'buttonTweet';
    const d = document.getElementById(buttonID);
    while (d.firstChild !== null) d.removeChild(d.firstChild);

    const ele = document.createElement('a');
    ele.setAttribute('target', '_blank');
    ele.setAttribute('rel', 'noopener noreferrer');
    ele.setAttribute('class', 'twitter-share-button');

    let title;

    if (num === 12) {
      title = '「東京オリンピック・エンブレム・パズル」';
    } else if (num === 6) {
      title = '「東京オリンピック・エンブレム・パズル（イージーモード）」';
    } else {
      title = `「東京オリンピック・エンブレム・パズル（${num}角形ベース）」`;
    }

    if (finished) {
      ele.setAttribute(
        'data-text',
        `${title}を${firstCompletion.count.total}手（赤${firstCompletion.count.red}, 緑${firstCompletion.count.green}）で解きました！`
      );
    } else {
      if (clickCount.total === 0) {
        ele.setAttribute('data-text', `今から、${title}に挑戦します！`);
      } else {
        ele.setAttribute(
          'data-text',
          `${title}に挑戦中！ 現在${clickCount.total}手目（赤${clickCount.red}, 緑${clickCount.green}）`
        );
      }
    }
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('level', num);
    const savedata = finished ? firstCompletion.data : dataCurrent;
    if (savedata !== '') url.searchParams.set('s', savedata);
    ele.setAttribute('data-url', url.href);
    ele.setAttribute('data-via', 'tatt61880');
    ele.setAttribute('data-hashtags', 'tyo2020pzl');
    const intent = new URL('https://twitter.com/intent/tweet');
    intent.searchParams.set('text', ele.getAttribute('data-text'));
    intent.searchParams.set('url', url.href);
    intent.searchParams.set('via', 'tatt61880');
    intent.searchParams.set('hashtags', 'tyo2020pzl');
    ele.href = intent.href;
    const str = document.createTextNode('Xで共有');
    ele.appendChild(str);
    d.appendChild(ele);

    window.twttr?.widgets?.load(d);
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
    clickCount.total++;
    const token = String(itoa(clickID));
    dataCurrent += token;

    function f(iId, oId) {
      const po = pairVertex[oId];
      if (po !== -1) pairVertex[po] = iId;
      pairVertex[iId] = po;
    }
    function g(aId, bId) {
      if (aId !== -1) pairVertex[aId] = bId;
      if (bId !== -1) pairVertex[bId] = aId;
    }
    if (clickPoints[clickID].trio) {
      clickCount.red++;
      const px = clickPoints[clickID].px;
      const py = clickPoints[clickID].py;
      const piece1id = Math.floor(clickPoints[clickID].id1 / 4);
      const piece2id = Math.floor(clickPoints[clickID].id2 / 4);
      const piece3id = Math.floor(clickPoints[clickID].id3 / 4);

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

      const p11 = clickPoints[clickID].id1;
      const p12 = nextId[p11];
      const p13 = nextId[p12];
      const p14 = nextId[p13];
      const p21 = clickPoints[clickID].id2;
      const p22 = nextId[p21];
      const p23 = nextId[p22];
      const p24 = nextId[p23];
      const p31 = clickPoints[clickID].id3;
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
      clickCount.green++;
      const piece1id = Math.floor(clickPoints[clickID].id1 / 4);
      const piece2id = Math.floor(clickPoints[clickID].id2 / 4);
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

      const p11 = clickPoints[clickID].id1;
      const p12 = nextId[p11];
      const p13 = nextId[p12];
      const p14 = nextId[p13];
      const p21 = clickPoints[clickID].id2;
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

    completedFlag = isFinished();
    if (completedFlag && firstCompletion === null) {
      firstCompletion = { count: { ...clickCount }, data: dataCurrent };
    }
    history.length = historyIndex;
    history.push({ token, before, after: captureState(ids, [...vertexIds]) });
    historyIndex++;
  }

  // 各手で変わるピースと接続だけを記録する。盤面全体を手数分複製しない。
  function captureState(pieceIds, vertexIds) {
    return {
      pieces: pieceIds.map((id) => [id, cxs[id], cys[id]]),
      vertices: vertexIds.map((id) => [id, pairVertex[id]]),
      count: { ...clickCount },
      completed: completedFlag,
      firstCompletion,
    };
  }

  function restoreState(state) {
    for (const [id, x, y] of state.pieces) {
      if (properFlags[id] !== -1) properFlagsTarget[properFlags[id]] = -1;
      cxs[id] = x;
      cys[id] = y;
    }
    for (const [id] of state.pieces) updateProperFlags(id);
    for (const [id, pair] of state.vertices) pairVertex[id] = pair;
    clickCount = { ...state.count };
    completedFlag = state.completed;
    firstCompletion = state.firstCompletion;
  }

  function refreshState(updateText = true) {
    if (updateText) elems.textareaSavedata.value = dataCurrent;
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
    const finish = document.getElementById('finish');
    finish.style.display = firstCompletion === null ? 'none' : 'block';
    if (firstCompletion !== null) {
      const count = firstCompletion.count;
      document.getElementById(
        'textFinishCount'
      ).innerText = `${count.total}手目に完成！！（赤${count.red}, 緑${count.green}）`;
      if (finish.dataset.savedata !== firstCompletion.data) {
        addTweetButton(true);
        finish.dataset.savedata = firstCompletion.data;
      }
    }
    draw();
    addTweetButton(false);
  }

  function onClick(e) {
    if (e.button !== 0) return;
    const bounds = canvas.getBoundingClientRect();
    const ratio = canvas.width / bounds.width;
    const x = (e.clientX - bounds.left) * ratio;
    const y = ((e.clientY - bounds.top) * canvas.height) / bounds.height;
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
      refreshState();
    }
  }

  function moveRandom() {
    setHistoryPlaying(false);
    if (clickPoints.length === 0) return;
    const clickID = Math.floor(Math.random() * clickPoints.length);
    movePieces(clickID);
    calcClickPoints();
    refreshState();
  }

  let timerRandom;
  let bRandomInterval = false;
  function setTimerRandom() {
    const randomSpeed = Number(550 - elems.rangeRandom.value);
    timerRandom = setInterval(moveRandom, randomSpeed);
  }
  function onButtonClickRandomInterval(event) {
    setHistoryPlaying(false);
    elems.buttonRandomIntervalStop.style.visibility = 'visible';
    event.preventDefault();
    if (!bRandomInterval) {
      bRandomInterval = true;
      setTimerRandom();
    }
  }
  function onButtonClickRandomIntervalStop(event) {
    elems.buttonRandomIntervalStop.style.visibility = 'hidden';
    event.preventDefault();
    stopRandom();
  }
  function oninputRange(event) {
    event.preventDefault();
    if (bRandomInterval) {
      clearInterval(timerRandom);
      setTimerRandom();
    }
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
        const digits = dataStr.slice(i + 1, end);
        if (
          end === -1 ||
          !/^\d+$/.test(digits) ||
          !Number.isSafeInteger(Number(digits))
        ) {
          throw new Error(
            `${
              i + 1
            }文字目からの括弧内には整数を指定し、閉じ括弧を付けてください。`
          );
        }
        id = Number(digits);
        i = end;
      } else {
        throw new Error(`${i + 1}文字目(${char})が想定外です。`);
      }
      moves.push({ id, position: start + 1 });
    }
    return moves;
  }

  function loadData(dataStr) {
    setHistoryPlaying(false);
    stopRandom();
    let moves;
    try {
      moves = parseSavedata(dataStr);
    } catch (error) {
      window.alert(error.message);
      refreshState(false);
      return false;
    }
    const previous = {
      state: captureState(
        Array.from({ length: pieceNum }, (_, i) => i),
        Array.from({ length: pieceNum * 4 }, (_, i) => i)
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
        refreshState(false);
        window.alert(
          `${move.position}文字目の操作は、この盤面では使えません。読み込む前の状態を保持しました。`
        );
        return false;
      }
      movePieces(id);
    }
    calcClickPoints();
    refreshState();
    return true;
  }

  // ======================================================================
  // セーブデータ
  function onButtonClickSavedataLoad(event) {
    event.preventDefault();
    loadData(elems.textareaSavedata.value);
  }

  function stopRandom() {
    bRandomInterval = false;
    clearInterval(timerRandom);
    elems.buttonRandomIntervalStop.style.visibility = 'hidden';
  }

  function stepHistory(button) {
    if (button.disabled) return;
    goToHistoryStep(historyIndex + (button === elems.buttonUndo ? -1 : 1));
  }

  function goToHistoryStep(index) {
    setHistoryPlaying(false);
    stopRandom();
    seekHistory(index);
  }

  function seekHistory(index) {
    if (index === historyIndex) return;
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
    refreshState();
  }

  function startPlaybackTimer() {
    clearInterval(playbackTimer);
    const stepIntervalMs = 280 / Number(elems.historySpeed.value);
    playbackTimer = setInterval(() => {
      seekHistory(historyIndex + 1);
      if (historyIndex === history.length) setHistoryPlaying(false);
    }, stepIntervalMs);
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
    let scrollDistance = -Math.max.apply(null, [
      document.body.clientHeight,
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
      document.documentElement.clientHeight,
    ]);
    updateTargetLocation();
    scrollDistance += Math.max.apply(null, [
      document.body.clientHeight,
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
      document.documentElement.clientHeight,
    ]);
    scrollBy(0, scrollDistance);
    draw();
  }

  function removeShapeImage() {
    bShapeImage = false;
    myImg.onload = null;
    myImg.onerror = null;
    if (imageUrl !== null) window.URL.revokeObjectURL(imageUrl);
    imageUrl = null;
    document.getElementById('myFileImg').innerText = '';
  }
  function onOptionShapeChanged() {
    updateShapeType();
    removeShapeImage();
    draw();
  }
  function onOptionShowTweetButtonChanged() {
    updateShowTweetButton();
  }

  function onButtonClickResetShape(event) {
    event.preventDefault();
    options.shape = '';
    const elems = document.getElementsByName('options-shape');
    for (const elem of elems) {
      elem.checked = false;
    }
    onOptionShapeChanged();
  }

  // ======================================================================
  // レベル
  function onRadioButtonChangeLevel() {
    if (document.getElementById('radioButtonModeNormal').checked) {
      num = 12;
    } else if (document.getElementById('radioButtonModeEasy').checked) {
      num = 6;
    }
    numChanged();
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
        Math.abs(
          (c1[0] - c2[0]) * 299 + (c1[1] - c2[1]) * 587 + (c1[2] - c2[2]) * 114
        ) *
        (Math.abs(c1[0] - c2[0]) +
          Math.abs(c1[1] - c2[1]) +
          Math.abs(c1[2] - c2[2]))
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
    } else if (
      svX0 <= x &&
      x <= svX0 + svSize &&
      svY0 <= y &&
      y <= svY0 + svSize
    ) {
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

      ctxColor.clearRect(
        0,
        0,
        elems.canvasForColor.width,
        elems.canvasForColor.height
      );
      drawHSV();
      draw();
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
        ctxColor.lineTo(
          hueCx + 2 * hueR * Math.sin(currRad),
          hueCy - 2 * hueR * Math.cos(currRad)
        );
        ctxColor.lineTo(
          hueCx + 2 * hueR * Math.sin(nextRad),
          hueCy - 2 * hueR * Math.cos(nextRad)
        );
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

      drawSelectedCircle(
        svX0 + (satValue / 255) * svSize,
        svY0 + svSize - (valValue / 255) * svSize
      );
      ctxColor.restore();
    }

    drawHueCircle();
    drawSVRect();
    drawHSVStroke();
    const r = (hueMinR + hueMaxR) / 2;
    drawSelectedCircle(
      hueCx + r * Math.cos(hueRad),
      hueCy + r * Math.sin(hueRad)
    );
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
    elems.canvasForColor.addEventListener(
      'lostpointercapture',
      onColorSelectEnd
    );
    drawHSV();
  }

  function onButtonClickDefaultColor() {
    ctxColor.clearRect(
      0,
      0,
      elems.canvasForColor.width,
      elems.canvasForColor.height
    );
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
    draw();
  }

  function onClickOpenClose(clickId) {
    const obj = document.getElementById(clickId).style;
    const closedFlag = obj.display === 'none';
    if (clickId === 'savedata' && !closedFlag) setHistoryPlaying(false);
    obj.display = closedFlag ? 'block' : 'none';
    const title = document.getElementById(`${clickId}Title`);
    title.parentElement.setAttribute('aria-expanded', String(closedFlag));
  }

  window.tyo2020pzl.drawColorSelector = drawColorSelector;
  window.tyo2020pzl.onClickOpenClose = onClickOpenClose;
})();
