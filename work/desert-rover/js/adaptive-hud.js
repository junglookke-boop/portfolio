/* 09 Adaptive HUD (914:7490 카드 + 914:7491 반사) — 오른쪽 카드의 남은 시간·거리가 영상 속 주행 속도만큼 줄어든다.
   영상(../../desert-rover/assets/videos/hud-adaptive-day-to-sunset.mp4, 2944×1152, 8초 loop — 2026-12-09 left-margin 버전으로 교체)에는 「2 hr 14 min / 186 km」가 고정으로 구워져 있으므로,
   매 프레임 영상 전체를 캔버스에 그리고, 카드 안 원래 글자 모양만 주변 카드 색(쿤스 패치)으로 덮은 뒤 숫자를 다시 그린다.
   - 속도: 영상 속 계기판 숫자를 시점별로 읽은 표(SPEED)를 보간
   - 거리: 속도 × 시간 × FAST (눈에 보이도록 시간을 FAST배 빠르게) 만큼 감소. 남은 시간 = 거리 ÷ 평균 83.2 km/h (원본 186 km = 2 hr 14 min)
   - 프레임이 화면에 들어올 때마다, 그리고 영상이 loop로 처음에 돌아갈 때마다 186 km에서 다시 시작 (0에 닿아도 처음으로)
   좌표는 모두 영상 픽셀. 영상 박스 위치는 css/motion.css(left 70.18 · top 48.06 · 1403.33 × 590.47 (가로만 7% 좁힘))와 같아야 한다.
   (이전 1520×608 영상 좌표 × 1.946 − (13.5, 16.4) 로 옮기고, 원래 글자 위치를 실측해 확인) */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var slot = document.querySelector('[data-node-id="914:7490"]');
  var mirrorBox = document.querySelector('[data-node-id="914:7491"] [data-name="image 1809"]');
  var v = slot && slot.querySelector('video.vslot');
  if (!v) return;

  var SPEED = [[0, 42], [1, 41], [2, 46], [3, 89], [4, 187], [4.4, 191], [5, 170], [6, 116], [7, 100], [8.05, 100]];
  var FAST = 240;                   // 시간 배속 — 가운데 속도 숫자처럼 눈에 띄게 (최고속 191 km/h에서 초당 약 13 km)
  var START_KM = 186, AVG = 186 / (2 + 14 / 60);
  var VID = { left: 70.18, top: 48.06, kx: 1403.33 / 2944, ky: 590.47 / 1152 };   // 2026-12-09: 가로만 7% 좁힘(kx ≠ ky)   // 영상 px → 슬롯 px
  var R = { x: 2096, y: 781, w: 467, h: 167 };                 // 작업 영역(카드 안쪽)
  // 원래 숫자를 덮을 영역: 줄마다 글자 바로 둘레만 (줄 사이·바깥의 진짜 카드 질감은 그대로 둔다)
  var ERASES = [{ x0: 2156, x1: 2499, y0: 797, y1: 860 }, { x0: 2160, x1: 2400, y0: 870, y1: 932 }];
  var LINES = [{ x: 2166, base: 850.5 }, { x: 2169, base: 922.5 }];
  var FONT = "400 60.3px 'Roboto', 'Inter', 'Pretendard', sans-serif";

  function speedAt(t) {
    for (var i = 1; i < SPEED.length; i++) {
      if (t <= SPEED[i][0]) {
        var a = SPEED[i - 1], b = SPEED[i], p = (t - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * p;
      }
    }
    return SPEED[SPEED.length - 1][1];
  }

  // 2026-12-09: 영상·왼쪽 위 틈 메우기·숫자를 「한 장의 캔버스」에 모두 그린다(영상 위를 덮음).
  // 브라우저가 영상을 캔버스로 옮길 때 색이 영상 자체와 미세하게 달라, 일부만 캔버스로 그리면 이음매(세로 줄·숫자 뒤 네모)가
  // 보였다. 전부 같은 캔버스 경로를 거치면 색이 하나로 맞는다. 반사는 이 캔버스를 그대로 복사 → 재생 위치도 항상 일치.
  var EDGE_W = 100, SRC_W = 6;          // 영상 왼쪽에 이어 붙일 폭(영상 px) · 옆으로 늘릴 맨 왼쪽 열 수
  var FW = EDGE_W + 2944, FH = 1152;
  function makeFull(parent) {
    var c = document.createElement('canvas');
    c.width = FW; c.height = FH;
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;pointer-events:none;opacity:0;' +
      'left:' + (VID.left - EDGE_W * VID.kx) + 'px;top:' + VID.top + 'px;' +
      'width:' + (FW * VID.kx) + 'px;height:' + (FH * VID.ky) + 'px';
    parent.appendChild(c);
    return c;
  }
  var cv = makeFull(slot);
  var mcv = mirrorBox ? makeFull(mirrorBox) : null;
  var mv = mirrorBox && mirrorBox.querySelector('video.vslot');
  if (mv) mv.dataset.follow = 'canvas';   // 반사 영상은 재생하지 않음(js/video-slots.js가 건너뜀) — 캔버스 복사로 대신
  var ctx = cv.getContext('2d');
  var work = document.createElement('canvas'); work.width = R.w; work.height = R.h;
  var wctx = work.getContext('2d', { willReadFrequently: true });

  // 영역 바로 바깥 픽셀(두께 3px 평균)로 네 변의 색을 읽고, 쿤스 패치(네 변을 모두 잇는 보간)로 안을 채운다.
  // → 경계에서 원래 영상과 색이 끊기지 않아 네모 테두리가 보이지 않음. 가장자리는 FEATHER px에 걸쳐 원본과 섞는다.
  var FEATHER = 10;
  function px3(d, x, y, dx, dy) {
    var r = 0, g = 0, b = 0;
    for (var k = 1; k <= 3; k++) {
      var i = ((y + dy * k) * R.w + (x + dx * k)) * 4;
      r += d[i]; g += d[i + 1]; b += d[i + 2];
    }
    return [r / 3, g / 3, b / 3];
  }
  function fillPatch(d, E) {
    var x0 = E.x0 - R.x, x1 = E.x1 - R.x, y0 = E.y0 - R.y, y1 = E.y1 - R.y;
    var W = x1 - x0, H = y1 - y0, x, y, c;
    var L = [], Rr = [], T = [], B = [];
    for (y = y0; y <= y1; y++) { L.push(px3(d, x0, y, -1, 0)); Rr.push(px3(d, x1, y, 1, 0)); }
    for (x = x0; x <= x1; x++) { T.push(px3(d, x, y0, 0, -1)); B.push(px3(d, x, y1, 0, 1)); }
    var c00 = T[0], c10 = T[W], c01 = B[0], c11 = B[W];
    var out = new Float32Array((W + 1) * (H + 1) * 3);
    for (y = 0; y <= H; y++) {
      var v_ = y / H;
      for (x = 0; x <= W; x++) {
        var u = x / W, o = (y * (W + 1) + x) * 3;
        for (c = 0; c < 3; c++) {
          out[o + c] = (1 - u) * L[y][c] + u * Rr[y][c] + (1 - v_) * T[x][c] + v_ * B[x][c]
            - ((1 - u) * (1 - v_) * c00[c] + u * (1 - v_) * c10[c] + (1 - u) * v_ * c01[c] + u * v_ * c11[c]);
        }
      }
    }
    // 2026-12-09: 사각형 전체를 덮지 않고 「원래 글자 모양 + 둘레」만 덮는다.
    // 브라우저가 영상을 캔버스에 그릴 때 색이 영상 화면과 미세하게 달라(특히 어두운 밤 장면), 사각형을 통째로 덮으면
    // 네모 박스가 보였다. 이제 글자가 아닌 곳은 캔버스를 투명하게 두어 진짜 영상이 그대로 보인다.
    // 글자 판정: 원본 밝기가 배경 추정(쿤스 패치)보다 GLYPH_T 이상 밝은 곳 → GROW px 넓히고 SOFT px 부드럽게.
    var m = new Float32Array((W + 1) * (H + 1));
    for (y = 0; y <= H; y++) {
      for (x = 0; x <= W; x++) {
        var ii = ((y0 + y) * R.w + (x0 + x)) * 4, po = (y * (W + 1) + x) * 3;
        var lo = 0.299 * d[ii] + 0.587 * d[ii + 1] + 0.114 * d[ii + 2];
        var lp = 0.299 * out[po] + 0.587 * out[po + 1] + 0.114 * out[po + 2];
        var t = (lo - lp - GLYPH_T) / 20;
        m[y * (W + 1) + x] = t <= 0 ? 0 : t >= 1 ? 1 : t;
      }
    }
    m = boxMax(m, W + 1, H + 1, GROW);
    m = boxBlur(m, W + 1, H + 1, SOFT);
    for (y = 0; y <= H; y++) {
      for (x = 0; x <= W; x++) {
        var e = Math.min(x, W - x, y, H - y);
        var edge = e >= FEATHER ? 1 : (e + 0.5) / FEATHER; edge = edge * edge * (3 - 2 * edge);
        var a = m[y * (W + 1) + x] * edge;
        var i = ((y0 + y) * R.w + (x0 + x)) * 4, oo = (y * (W + 1) + x) * 3;
        d[i] = out[oo]; d[i + 1] = out[oo + 1]; d[i + 2] = out[oo + 2];
        d[i + 3] = Math.round(255 * a);
      }
    }
  }
  var GLYPH_T = 14, GROW = 4, SOFT = 2;
  function boxMax(src, w, h, r) {
    var tmp = new Float32Array(w * h), dst = new Float32Array(w * h), x, y, k, v;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      v = 0; for (k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) if (src[y * w + k] > v) v = src[y * w + k];
      tmp[y * w + x] = v;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      v = 0; for (k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) if (tmp[k * w + x] > v) v = tmp[k * w + x];
      dst[y * w + x] = v;
    }
    return dst;
  }
  function boxBlur(src, w, h, r) {
    var tmp = new Float32Array(w * h), dst = new Float32Array(w * h), x, y, k, s, n;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      s = 0; n = 0; for (k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { s += src[y * w + k]; n++; }
      tmp[y * w + x] = s / n;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      s = 0; n = 0; for (k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { s += tmp[k * w + x]; n++; }
      dst[y * w + x] = s / n;
    }
    return dst;
  }

  var km = START_KM, lastT = null, lastNow = 0, broken = false;
  function fmt() {
    var k = Math.max(0, km), mins = Math.round(k / AVG * 60);
    return [Math.floor(mins / 60) + ' hr ' + (mins % 60) + ' min', Math.floor(k) + ' km'];
  }

  function draw() {
    if (!v.videoWidth) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(v, 0, 0, 2944, FH, EDGE_W, 0, 2944, FH);
    // 왼쪽 위 틈: 맨 왼쪽 SRC_W 열을 옆으로 늘려 하늘·지평선·땅의 가로 띠를 그대로 잇는다(뒤집기는 첫 열이 이음매 쪽에 오게)
    ctx.setTransform(-1, 0, 0, 1, EDGE_W, 0);
    ctx.drawImage(v, 0, 0, SRC_W, v.videoHeight, 0, 0, EDGE_W, FH);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (!broken) {
      var d;
      try {
        wctx.clearRect(0, 0, R.w, R.h);
        wctx.drawImage(v, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h);
        d = wctx.getImageData(0, 0, R.w, R.h);
      } catch (e) { broken = true; }
      if (d) {
        ERASES.forEach(function (E) { fillPatch(d.data, E); });
        wctx.putImageData(d, 0, 0);
        ERASES.forEach(function (E) {
          var sx = E.x0 - R.x, sy = E.y0 - R.y, sw = E.x1 - E.x0 + 1, sh = E.y1 - E.y0 + 1;
          ctx.drawImage(work, sx, sy, sw, sh, EDGE_W + E.x0, E.y0, sw, sh);
        });
        ctx.font = FONT;
        ctx.fillStyle = '#fff';
        ctx.textBaseline = 'alphabetic';
        var txt = fmt();
        ctx.fillText(txt[0], EDGE_W + LINES[0].x, LINES[0].base);
        ctx.fillText(txt[1], EDGE_W + LINES[1].x, LINES[1].base);
      }
    }

    if (mcv) mcv.getContext('2d').drawImage(cv, 0, 0);
    if (cv.style.opacity !== '1') { cv.style.opacity = 1; if (mcv) mcv.style.opacity = 1; }
  }

  function tick(now) {
    var t = v.currentTime;
    if (lastT !== null && t < lastT - 1) { km = START_KM; lastT = null; }   // 영상이 처음으로 돌아가면(loop) 186 km부터 다시
    if (lastT !== null && !v.paused) {
      var dt = Math.min(0.25, Math.max(0, (now - lastNow) / 1000));
      km -= speedAt(t) * dt * FAST / 3600;
      if (km <= 0) km = START_KM;
    }
    lastT = t; lastNow = now;
    draw();
  }

  var running = false, handle = 0;
  var rvfc = typeof v.requestVideoFrameCallback === 'function';
  function loop(now) {
    handle = 0;
    if (!running) return;
    tick(typeof now === 'number' ? now : performance.now());
    handle = rvfc ? v.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
  }
  function start() {
    if (running) return;
    running = true; km = START_KM; lastT = null;
    handle = rvfc ? v.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (handle) { if (rvfc) v.cancelVideoFrameCallback(handle); else cancelAnimationFrame(handle); handle = 0; }
  }

  // 영상이 실제로 준비된 뒤에만 (영상이 없으면 원본 이미지 그대로)
  function ready() { return slot.classList.contains('is-video-ready'); }
  if (!('IntersectionObserver' in window)) { v.addEventListener('playing', start); return; }
  var visible = false;
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { visible = e.isIntersecting; if (visible && ready()) start(); else if (!visible) stop(); });
  }, { threshold: 0 }).observe(slot);   // 조금이라도 보이면 계속 그림(캔버스가 영상을 덮고 있으므로)
  v.addEventListener('loadeddata', function () { if (visible) start(); });
  v.addEventListener('playing', function () { if (visible && !running) start(); });
})();
