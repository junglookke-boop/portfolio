/* 05 Device 지도 — 내비게이션 주행 모션
   「현재 위치」 표시가 형광 경로를 따라 천천히 OASIS 쪽으로 이동하고,
   지나온 길은 뒤에서 줄어들며 사라진다. 라벨 「현재 위치」도 표시를 따라간다.

   나침반(지도 왼쪽 위 · 오른쪽 N 버튼)은 표시가 가는 방향에 맞춰 천천히 함께 돈다.

   방법: 디바이스 이미지(imgSubtract.webp, 4203×2807)에 원래 그려진 경로선·현재 위치 표시·라벨을
   주변 지도 질감으로 메운 '깨끗한 지도' 조각을 캔버스로 덮고, 그 위에 같은 모양의
   경로선/표시/라벨을 SVG로 다시 그려 움직인다. 좌표는 모두 이미지 픽셀 기준(원본에서 측정). */
(function () {
  var node = document.querySelector('[data-node-id="914:6713"]');
  var srcImg = node && node.querySelector('img');
  var box = srcImg && srcImg.parentElement;
  if (!box) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var IW = 4203, IH = 2807;
  // 경로 (현재 위치 중심 → OASIS 중심), 이미지 형광선 픽셀에서 추출
  var P = [[1732.3,1574.9],[1742.3,1565.3],[1761.8,1570],[1781.4,1564.1],[1797.6,1554.9],[1814,1544.1],[1829.6,1530.7],
    [1841.3,1516.6],[1851.6,1501.7],[1865.9,1486],[1880.9,1471.1],[1897.3,1461.7],[1917.5,1456.6],[1943.1,1456.4],
    [1965.8,1458.3],[1987.3,1458],[2010.3,1450],[2027.2,1441.3],[2044.5,1434.4],[2063.1,1428.8],[2080.8,1422.9],
    [2097.6,1414.2],[2111.8,1401.4],[2124.4,1384.5],[2135.2,1364.9],[2145.1,1348],[2155.3,1331.8],[2166.8,1316.2],
    [2182.9,1298.7],[2196.9,1286.6],[2212.2,1274.7],[2228.9,1266.6],[2248.5,1262.5],[2270.5,1262.5],[2291.1,1266.3],
    [2310.5,1272],[2329.7,1278.6],[2352.3,1284.5],[2371.6,1288.9],[2392,1291],[2411.4,1291],[2433.6,1288.4],
    [2452.4,1281.4],[2470.8,1270.6],[2486.8,1257.1],[2497.4,1241.5],[2505.6,1223.9],[2510.7,1205.7],[2515.5,1185.6],
    [2520.1,1165.1],[2526,1145.3],[2535.3,1124.3],[2547.8,1106.9],[2562,1092],[2578.8,1079.4],[2598.7,1069.1],
    [2619.1,1062.3],[2638,1058.7],[2656.2,1054.6],[2675.2,1049.8],[2691.4,1040.9],[2708,1028.3],[2722.6,1012.7],
    [2738.6,1002],[2758.3,971]];
  var START = P[0], OASIS = P[P.length - 1];
  var OASIS_R = 44;                 // OASIS 표시 반경(이 안은 원본 유지)
  var MARK_R = 50;                  // 현재 위치 표시 지울 반경
  var LABEL = { x0: 1618, y0: 1636, x1: 1834, y1: 1703, dx: -6.5, base: 116, size: 52 };
  var REG = { x: 1590, y: 880, w: 1270, h: 840 };  // 덮을 지도 영역

  // ── SVG 경로 문자열 (Catmull-Rom → Bézier)
  var d = 'M' + P[0][0] + ' ' + P[0][1];
  for (var i = 0; i < P.length - 1; i++) {
    var p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' +
         (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0] + ' ' + p2[1];
  }

  var NS = 'http://www.w3.org/2000/svg';
  var built = false, canvas, svg, line, lineGlow, lineCore, mark, label, LEN, dials = [], dialEls = [];

  // ── 1) 깨끗한 지도 조각 만들기
  function buildClean() {
    var c = document.createElement('canvas');
    c.width = IW; c.height = IH;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(srcImg, 0, 0, IW, IH);
    var src;
    try {
      dials = DIALS.map(function (D) { return buildDial(g, D); });
      // 나침반을 지운 바탕을 먼저 반영해 두어야 아래 지도 조각에 원래 나침반이 남지 않음
      dials.forEach(function (D) { g.drawImage(D.base, D.x, D.y); });
      src = g.getImageData(REG.x, REG.y, REG.w, REG.h);
    } catch (e) { return null; } // file:// 등
    var S = src.data, O = new Uint8ClampedArray(S), M = new Uint8Array(REG.w * REG.h);
    var W = REG.w, H = REG.h;
    function idx(x, y) { x = Math.round(x - REG.x); y = Math.round(y - REG.y); if (x < 0 || y < 0 || x >= W || y >= H) return -1; return (y * W + x); }
    function put(dst, k, col) { dst[k * 4] = col[0]; dst[k * 4 + 1] = col[1]; dst[k * 4 + 2] = col[2]; }
    function get(buf, x, y) { var k = idx(x, y); if (k < 0) return [0, 0, 0]; return [buf[k * 4], buf[k * 4 + 1], buf[k * 4 + 2]]; }
    function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

    // 경로 촘촘히 샘플링
    var tmp = document.createElementNS(NS, 'path'); tmp.setAttribute('d', d);
    var s = document.createElementNS(NS, 'svg'); s.style.cssText = 'position:absolute;width:0;height:0'; s.appendChild(tmp); document.body.appendChild(s);
    var L = tmp.getTotalLength(), HW = 22;
    for (var l = 0; l <= L; l += 1) {
      var a = tmp.getPointAtLength(Math.max(0, l - 1)), b = tmp.getPointAtLength(Math.min(L, l + 1)), c0 = tmp.getPointAtLength(l);
      if (Math.hypot(c0.x - OASIS[0], c0.y - OASIS[1]) < OASIS_R) continue;
      var tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
      for (var sd = -HW; sd <= HW; sd += 0.5) {
        var k = idx(c0.x + nx * sd, c0.y + ny * sd); if (k < 0) continue;
        var up = HW + 2 + (HW - sd) * 0.5, dn = HW + 2 + (HW + sd) * 0.5;
        var A = get(S, c0.x - nx * dn, c0.y - ny * dn), B = get(S, c0.x + nx * up, c0.y + ny * up);
        put(O, k, lerp(A, B, (sd + HW) / (2 * HW))); M[k] = 1;
      }
    }
    document.body.removeChild(s);
    // 현재 위치 표시: 바깥 링에서 방사형으로 메움
    for (var y = START[1] - MARK_R; y <= START[1] + MARK_R; y++) for (var x = START[0] - MARK_R; x <= START[0] + MARK_R; x++) {
      var dx = x - START[0], dy = y - START[1], r = Math.hypot(dx, dy); if (r > MARK_R) continue;
      var ang = Math.atan2(dy, dx), rr = MARK_R + 3 + (MARK_R - r) * 0.5, k2 = idx(x, y); if (k2 < 0) continue;
      put(O, k2, get(O, START[0] + Math.cos(ang) * rr, START[1] + Math.sin(ang) * rr)); M[k2] = 1;
    }
    // 라벨: 위·아래 띠에서 세로로 메움
    var lh = LABEL.y1 - LABEL.y0;
    for (y = LABEL.y0; y <= LABEL.y1; y++) for (x = LABEL.x0; x <= LABEL.x1; x++) {
      var t = (y - LABEL.y0) / lh, k3 = idx(x, y); if (k3 < 0) continue;
      var U = get(O, x, LABEL.y0 - 3 - (y - LABEL.y0) * 0.4), D = get(O, x, LABEL.y1 + 3 + (LABEL.y1 - y) * 0.4);
      put(O, k3, lerp(U, D, t)); M[k3] = 1;
    }
    // 메운 부분만 살짝 블러(이음새 정리)
    for (var pass = 0; pass < 2; pass++) {
      var B2 = new Uint8ClampedArray(O);
      for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
        var k4 = y * W + x; if (!M[k4]) continue;
        for (var ch = 0; ch < 3; ch++) {
          var sum = 0;
          for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) sum += B2[((y + oy) * W + x + ox) * 4 + ch];
          O[k4 * 4 + ch] = sum / 9;
        }
      }
    }
    var out = document.createElement('canvas'); out.width = W; out.height = H;
    out.getContext('2d').putImageData(new ImageData(O, W, H), 0, 0);
    return out;
  }

  // ── 1-2) 나침반 분리: 원(cx, cy, R) 안의 나침반 그림만 떼어 내고(회전용), 자리는 주변 색으로 메움
  //   base: 나침반을 지운 바탕 / fg: 나침반 그림(투명 배경). 회전 0°에서 fg를 얹으면 원본과 같다.
  var DIALS = [
    { cx: 1491, cy: 1088, R: 212 },   // 지도 왼쪽 위 큰 나침반
    { cx: 3604, cy: 1575, R: 71 }     // 오른쪽 N 버튼 (위 점·아래 빨간 표시는 고정)
  ];
  function buildDial(g, D) {
    var R = D.R, S = Math.ceil(R * 2 + 4), x0 = Math.round(D.cx - S / 2), y0 = Math.round(D.cy - S / 2);
    var img = g.getImageData(x0, y0, S, S), O = img.data, cx = D.cx - x0, cy = D.cy - y0;
    // 가장자리 띠(R-6~R)의 각도별 평균색 + 전체 평균
    var BINS = 72, acc = [], mean = [0, 0, 0], mn = 0, x, y, i, k;
    for (k = 0; k < BINS; k++) acc.push([0, 0, 0, 0]);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var r = Math.hypot(x - cx, y - cy);
      if (r < R - 6 || r > R) continue;
      i = (y * S + x) * 4;
      k = Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (2 * Math.PI)) * BINS) % BINS;
      acc[k][0] += O[i]; acc[k][1] += O[i + 1]; acc[k][2] += O[i + 2]; acc[k][3]++;
      mean[0] += O[i]; mean[1] += O[i + 1]; mean[2] += O[i + 2]; mn++;
    }
    mean = mean.map(function (v) { return v / mn; });
    var ring = acc.map(function (a) { return a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : mean; });
    function ringAt(t) { // 각도별 평균을 이웃과 부드럽게 섞음
      var f = ((t + Math.PI) / (2 * Math.PI)) * BINS - 0.5, out = [0, 0, 0], wsum = 0;
      for (var o = -4; o <= 4; o++) {
        var j = ((Math.floor(f) + o) % BINS + BINS) % BINS, w = 5 - Math.abs(o);
        out[0] += ring[j][0] * w; out[1] += ring[j][1] * w; out[2] += ring[j][2] * w; wsum += w;
      }
      return [out[0] / wsum, out[1] / wsum, out[2] / wsum];
    }
    var base = new Uint8ClampedArray(O), fg = new Uint8ClampedArray(S * S * 4);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var rr = Math.hypot(x - cx, y - cy);
      if (rr >= R) continue;
      i = (y * S + x) * 4;
      var e = ringAt(Math.atan2(y - cy, x - cx)), t2 = Math.pow(rr / R, 2);
      var B = [mean[0] + (e[0] - mean[0]) * t2, mean[1] + (e[1] - mean[1]) * t2, mean[2] + (e[2] - mean[2]) * t2];
      base[i] = B[0]; base[i + 1] = B[1]; base[i + 2] = B[2];
      // 바탕과 다른 만큼 진하게 (가장자리 쪽은 서서히 0)
      var diff = Math.max(Math.abs(O[i] - B[0]), Math.abs(O[i + 1] - B[1]), Math.abs(O[i + 2] - B[2]));
      var a = Math.min(1, diff / 22) * Math.min(1, (R - rr) / 8);
      if (a < 0.02) continue;
      for (var ch = 0; ch < 3; ch++) fg[i + ch] = (O[i + ch] - (1 - a) * B[ch]) / a; // 얹었을 때 원본과 같도록
      fg[i + 3] = a * 255;
    }
    function toCanvas(buf) {
      var c = document.createElement('canvas'); c.width = S; c.height = S;
      c.getContext('2d').putImageData(new ImageData(buf, S, S), 0, 0);
      return c;
    }
    return { x: x0, y: y0, S: S, base: toCanvas(base), fg: toCanvas(fg).toDataURL('image/png') };
  }

  // ── 2) 레이어 만들기
  function build() {
    if (built) return true;
    canvas = buildClean();
    if (!canvas) return false;
    canvas.className = 'route-nav-clean';
    canvas.style.left = (REG.x / IW * 100) + '%';
    canvas.style.top = (REG.y / IH * 100) + '%';
    canvas.style.width = (REG.w / IW * 100) + '%';
    canvas.style.height = (REG.h / IH * 100) + '%';

    svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'route-nav');
    svg.setAttribute('viewBox', '0 0 ' + IW + ' ' + IH);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      '<defs>' +
      '<filter id="rnGlow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>' +
      '<filter id="rnSoft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter>' +
      '<filter id="rnMarkGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="7"/></filter>' +
      '<radialGradient id="rnRing"><stop offset="55%" stop-color="#f06a0c"/><stop offset="100%" stop-color="#c85406"/></radialGradient>' +
      '</defs>' +
      '<path class="rn-glow" d="' + d + '"/>' +
      '<path class="rn-line" d="' + d + '"/>' +
      '<path class="rn-core" d="' + d + '"/>' +
      '<g class="rn-mark">' +
        '<circle r="46" class="rn-mark-glow"/>' +
        '<circle r="38.5" class="rn-mark-edge"/>' +
        '<circle r="37" fill="url(#rnRing)"/>' +
        '<circle r="21.5" class="rn-mark-core"/>' +
      '</g>' +
      '<text class="rn-label" text-anchor="middle">현재 위치</text>';
    dials.forEach(function (D) { // 나침반 자리 바탕
      var c = D.base;
      c.className = 'route-nav-clean';
      c.style.left = (D.x / IW * 100) + '%'; c.style.top = (D.y / IH * 100) + '%';
      c.style.width = (D.S / IW * 100) + '%'; c.style.height = (D.S / IH * 100) + '%';
      box.appendChild(c);
    });
    box.appendChild(canvas);
    box.appendChild(svg);
    dialEls = dials.map(function (D, n) { // 회전하는 나침반 그림 (경로 아래)
      var im = document.createElementNS(NS, 'image');
      im.setAttribute('href', D.fg);
      im.setAttribute('x', D.x); im.setAttribute('y', D.y);
      im.setAttribute('width', D.S); im.setAttribute('height', D.S);
      svg.insertBefore(im, svg.querySelector('.rn-glow'));
      return { el: im, cx: DIALS[n].cx, cy: DIALS[n].cy };
    });
    lineGlow = svg.querySelector('.rn-glow'); line = svg.querySelector('.rn-line'); lineCore = svg.querySelector('.rn-core');
    mark = svg.querySelector('.rn-mark'); label = svg.querySelector('.rn-label');
    label.setAttribute('font-size', LABEL.size);
    LEN = line.getTotalLength();
    built = true;
    render(0, 1);
    return true;
  }

  // ── 3) 그리기: head = 지나온 거리(0~LEN), vis = 표시 투명도
  var HEAD0 = null, dialRot = null, instant = false;
  function render(head, vis, lineVis) {
    if (lineVis == null) lineVis = 1;
    var rest = Math.max(0, LEN - head);
    [lineGlow, line, lineCore].forEach(function (el) {
      el.style.strokeDasharray = rest.toFixed(1) + ' ' + (LEN + 10).toFixed(1);
      el.style.strokeDashoffset = (-head).toFixed(1);
      el.style.opacity = lineVis;
    });
    var pt = line.getPointAtLength(Math.min(head, LEN));
    // 진행 방향(접선 각도) → 나침반 회전: 차가 오른쪽으로 돌면 나침반은 반대로 돈다
    var h0 = line.getPointAtLength(Math.max(0, Math.min(head, LEN) - 30)), h1 = line.getPointAtLength(Math.min(LEN, Math.max(head, 0) + 30));
    var hd = Math.atan2(h1.y - h0.y, h1.x - h0.x) * 180 / Math.PI;
    if (HEAD0 == null) HEAD0 = hd;
    var target = -(hd - HEAD0);
    if (dialRot == null) dialRot = target;
    var diff = ((target - dialRot + 540) % 360) - 180;
    dialRot += diff * (instant ? 1 : 0.035);           // 천천히 따라 돌도록 감쇠
    dialEls.forEach(function (D) { D.el.setAttribute('transform', 'rotate(' + dialRot.toFixed(2) + ' ' + D.cx + ' ' + D.cy + ')'); });
    mark.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
    mark.style.opacity = vis;
    label.setAttribute('x', (pt.x + LABEL.dx).toFixed(1));
    label.setAttribute('y', (pt.y + LABEL.base).toFixed(1));
    // 라벨은 OASIS 라벨과 겹치지 않도록 도착 직전에 먼저 사라짐
    var near = Math.min(1, Math.max(0, (LEN - head) / (LEN * 0.12)));
    label.style.opacity = vis * near;
  }

  // ── 4) 타임라인 (화면에 들어오면 시작, 벗어나면 멈추고 처음 상태로)
  // 실제 차량처럼 천천히: 경로의 앞쪽 일부(DIST)만 TRAVEL 동안 주행 → 잠시 정지 → 처음으로
  var DIST = 0.5;                        // 경로 전체 중 주행할 비율 (오아시스까지 가지 않음)
  var TRAVEL = 16000, STOP = 1400, FADE = 700, BACK = 800;
  var CYCLE = TRAVEL + STOP + FADE + BACK;
  var ACC = 0.12;                        // 출발 가속 / 정지 감속 구간 비율 (나머지는 일정한 속도)
  function drive(t) {                    // 사다리꼴 속도 곡선 → 위치 (0~1)
    var vmax = 1 / (1 - ACC);
    if (t < ACC) return 0.5 * vmax * t * t / ACC;
    if (t > 1 - ACC) { var r = 1 - t; return 1 - 0.5 * vmax * r * r / ACC; }
    return 0.5 * vmax * ACC + vmax * (t - ACC);
  }
  var raf = 0, t0 = 0, running = false;
  function frame(now) {
    if (!t0) t0 = now;
    var t = (now - t0) % CYCLE, end = LEN * DIST;
    if (t < TRAVEL) render(end * drive(t / TRAVEL), 1);
    else if (t < TRAVEL + STOP) render(end, 1);                                           // 잠시 정지
    else if (t < TRAVEL + STOP + FADE) render(end, 1 - (t - TRAVEL - STOP) / FADE);       // 표시 사라짐
    else { var q = (t - TRAVEL - STOP - FADE) / BACK; render(0, q, q); }                  // 처음 상태로 다시 나타남
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running) return;
    if (!build()) return;
    running = true; t0 = 0; raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); if (built) { instant = true; render(0, 1); instant = false; } }

  function whenReady(fn) { if (srcImg.complete && srcImg.naturalWidth) fn(); else srcImg.addEventListener('load', fn, { once: true }); }

  if (!('IntersectionObserver' in window)) { whenReady(start); return; }
  // 미리 준비(지도 정리)는 가까워지면, 재생은 화면에 들어오면
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { srcImg.loading = 'eager'; whenReady(build); } });
  }, { rootMargin: '80% 0px' }).observe(node);
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.isIntersecting ? whenReady(start) : stop(); });
  }, { threshold: 0.45 }).observe(node);
})();
