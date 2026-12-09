/* 09 Main HUD (914:7372, image 1806) — 유리창 HUD 안의 UI만 움직임. 배경은 그대로(추후 영상).
   이미지에 HUD가 구워져 있으므로, 움직일 요소의 획만 캔버스에서 지우고(주변 픽셀로 메움) 매 프레임 다시 그린다.
   - 상단 방위 테이프: 진행 방향(heading)에 따라 글자가 좌우로 흐름. 가운데 주황 밑줄은 고정, 가운데 온 글자가 주황.
   - 오른쪽 나침반: 원본 그림을 그대로 떼어 heading만큼 회전 (가운데 주황 마름모는 고정)
   - 가운데 속도 숫자: 38~46 km/h 사이에서 자연스럽게 변화
   - 오른쪽 카드: 남은 시간·거리가 조금씩 줄어듦
   - 가운데 주황 화살표(셰브론): 빛이 앞으로 흘러가듯 반짝임
   좌표는 모두 원본 이미지 픽셀(1717×916). 영상(hud-main-day-to-sunset.mp4)이 들어오면 자동으로 꺼진다. */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var slot = document.querySelector('[data-node-id="914:7372"]');
  var srcImg = slot && slot.querySelector('img.vslot-fallback');
  if (!slot || !srcImg) return;

  var W = 1717, H = 916;
  var FONT = "'Onest', 'Inter', 'Pretendard', sans-serif";
  var TAPE = { x0: 692, x1: 1022, y0: 293, y1: 314, cx: 858, base: 309, step: 74, size: 15.5 };
  var COMP = { x: 1322, y: 410, r: 86 };
  var SPEED = { x0: 824, y0: 528, x1: 893, y1: 577, cx: 858, base: 571, size: 52.5 };
  var CARD = [{ x0: 1274, y0: 496, x1: 1372, y1: 518, x: 1278, base: 513.5 }, { x0: 1274, y0: 526, x1: 1346, y1: 548, x: 1278, base: 543.5 }];
  var CARD_SIZE = 18.3;
  var CHEV = { x0: 822, y0: 440, x1: 896, y1: 512 };
  var CYCLE = 8000;    // 한 바퀴(ms): 방향·속도가 이 주기로 자연스럽게 반복
  var ORANGE_MAX_Y = 606;                                  // 이 아래는 대시보드 → 효과 제외
  var ARROW = { x0: 462, y0: 380, x1: 540, y1: 452 };      // OASIS 우회전 화살표
  var WARN = { x0: 396, y0: 494, x1: 450, y1: 546 };       // SOFT SAND 경고 삼각형
  var ARC = { x0: 715, y0: 512, x1: 1000, y1: 606 };       // 속도 아치
  var PIN = { x0: 1244, y0: 524, x1: 1270, y1: 554 };      // 카드 위치 핀

  var cv = document.createElement('canvas');
  cv.className = 'hud-ui';
  slot.appendChild(cv);
  var g = cv.getContext('2d');

  // ── 픽셀 도구 ──
  function lumAt(D, i) { return 0.299 * D[i] + 0.587 * D[i + 1] + 0.114 * D[i + 2]; }
  function openLum(D, w, h, r) {   // 밝은 가는 획을 지운 배경 밝기(최소→최대 필터)
    var L = new Float32Array(w * h), A = new Float32Array(w * h), B = new Float32Array(w * h), x, y, k;
    for (k = 0; k < w * h; k++) L[k] = lumAt(D, k * 4);
    function pass(S, T, isMin) {
      var tmp = new Float32Array(w * h);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var m = isMin ? 1e9 : -1e9;
        for (k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { var v = S[y * w + k]; m = isMin ? Math.min(m, v) : Math.max(m, v); }
        tmp[y * w + x] = m;
      }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var m2 = isMin ? 1e9 : -1e9;
        for (k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { var v2 = tmp[k * w + x]; m2 = isMin ? Math.min(m2, v2) : Math.max(m2, v2); }
        T[y * w + x] = m2;
      }
    }
    pass(L, A, true); pass(A, B, false);
    return { L: L, B: B };
  }
  function dilate(M, w, h, r) {
    var O = new Uint8Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (M[y * w + x])
      for (var yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++) for (var xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++) O[yy * w + xx] = 1;
    return O;
  }
  function inpaint(D, M, w, h) {   // 지운 획 자리를 양옆(또는 위아래) 픽셀을 거울처럼 비춰 채움 → 모래·바위 질감 유지
    var S = new Uint8ClampedArray(D), x, y, c, k;
    function ok(xx, yy) { return xx >= 0 && yy >= 0 && xx < w && yy < h && !M[yy * w + xx]; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      k = y * w + x; if (!M[k]) continue;
      var a = x, b = x, c0 = y, d = y;
      while (a > 0 && M[y * w + a - 1]) a--;
      while (b < w - 1 && M[y * w + b + 1]) b++;
      while (c0 > 0 && M[(c0 - 1) * w + x]) c0--;
      while (d < h - 1 && M[(d + 1) * w + x]) d++;
      var p1 = -1, p2 = -1, t = 0;
      function tryH() {
        var lx = a - 1 - (x - a), rx = b + 1 + (b - x);
        if (!ok(lx, y)) lx = a - 1; if (!ok(rx, y)) rx = b + 1;
        p1 = ok(lx, y) ? (y * w + lx) : -1; p2 = ok(rx, y) ? (y * w + rx) : -1; t = (x - a + 1) / (b - a + 2);
      }
      function tryV() {
        var ty = c0 - 1 - (y - c0), by = d + 1 + (d - y);
        if (!ok(x, ty)) ty = c0 - 1; if (!ok(x, by)) by = d + 1;
        p1 = ok(x, ty) ? (ty * w + x) : -1; p2 = ok(x, by) ? (by * w + x) : -1; t = (y - c0 + 1) / (d - c0 + 2);
      }
      if ((b - a) <= (d - c0)) { tryH(); if (p1 < 0 && p2 < 0) tryV(); }
      else { tryV(); if (p1 < 0 && p2 < 0) tryH(); }
      if (p1 < 0 && p2 < 0) continue;
      if (p1 < 0) { p1 = p2; t = 1; } if (p2 < 0) { p2 = p1; t = 0; }
      for (c = 0; c < 3; c++) D[k * 4 + c] = S[p1 * 4 + c] * (1 - t) + S[p2 * 4 + c] * t;
    }
  }
  function isOrange(D, i) { return D[i] > 170 && D[i] - D[i + 2] > 70; }
  function canvasOf(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // 사각형 안의 밝은 획을 지운 배경 조각을 만든다. keep(i,x,y) 가 true면 지우지 않음.
  function cleanPatch(src, x0, y0, x1, y1, r, thr, keep, grow, orange, accept) {
    var w = x1 - x0 + 1, h = y1 - y0 + 1;
    var id = src.getImageData(x0, y0, w, h), D = id.data, O = new Uint8ClampedArray(D);
    var ol = openLum(D, w, h, r), M = new Uint8Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var k = y * w + x;
      var i4 = k * 4;
      var hit = ol.L[k] - ol.B[k] > thr && (!accept || accept(i4, D));
      if (orange === true && D[i4] > 140 && D[i4] - D[i4 + 2] > 28) hit = true;
      else if (typeof orange === 'function' && orange(x0 + x, y0 + y)) hit = true;   // 지정 구역은 색과 상관없이 지움          // 주황 글자 + 번진 빛
      if (hit && !(keep && keep(i4, D, x0 + x, y0 + y))) M[k] = 1;
    }
    M = dilate(M, w, h, grow == null ? 2 : grow);
    if (keep) for (var k2 = 0; k2 < w * h; k2++) if (M[k2] && keep(k2 * 4, D, x0 + (k2 % w), y0 + ((k2 / w) | 0))) M[k2] = 0;
    inpaint(D, M, w, h);
    // 고친 픽셀만 불투명, 나머지는 투명 → 손대지 않은 곳은 원본 <img>가 그대로 보임 (경계 1px 부드럽게)
    var M1 = dilate(M, w, h, 1);
    for (var q = 0; q < w * h; q++) D[q * 4 + 3] = M[q] ? 255 : (M1[q] ? 110 : 0);
    var c = canvasOf(w, h); c.getContext('2d').putImageData(id, 0, 0);
    return { c: c, x: x0, y: y0, w: w, h: h, O: O, B: D, M: M };
  }

  // 사각형 전체를 테두리 색으로 부드럽게 메움(Coons 보간) + 고운 모래 입자 → 원래 숫자 흔적이 전혀 남지 않음
  function smoothPatch(src, x0, y0, x1, y1, fe) {
    var w = x1 - x0 + 1, h = y1 - y0 + 1, B = 3;
    var id = src.getImageData(x0 - B, y0 - B, w + 2 * B, h + 2 * B), D = id.data, W2 = w + 2 * B;
    function px(x, y, c) { return D[((y + B) * W2 + (x + B)) * 4 + c]; }
    function edge(x, y, dx, dy, c) { var s = 0; for (var k = 1; k <= B; k++) s += px(x + dx * k, y + dy * k, c); return s / B; }
    var out = src.createImageData(w, h), O = out.data, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var u = (x + 0.5) / w, v = (y + 0.5) / h, n = rnd() * 7, i = (y * w + x) * 4;
      for (var c = 0; c < 3; c++) {
        var L = 0, R = 0, cnt = 0;   // 좌우 테두리만 사용(위=주황 아치, 아래=KM/H 글자라 제외), 세로로 흐리게 평균
        for (var yy = Math.max(0, y - 4); yy <= Math.min(h - 1, y + 4); yy++) { L += edge(0, yy, -1, 0, c); R += edge(w - 1, yy, 1, 0, c); cnt++; }
        L /= cnt; R /= cnt;
        var val = (1 - u) * L + u * R;
        O[i + c] = val + n;
      }
      var d = Math.min(Math.min(x, w - 1 - x) + 1) / (fe + 1), dv = (Math.min(y, h - 1 - y) + 1) / 3;
      O[i + 3] = Math.round(255 * Math.min(1, d, dv));
    }
    var cnv = canvasOf(w, h); cnv.getContext('2d').putImageData(out, 0, 0);
    return { c: cnv, x: x0, y: y0, w: w, h: h };
  }

  var P = null;
  function build() {
    var base = canvasOf(W, H), bg = base.getContext('2d');
    bg.drawImage(srcImg, 0, 0, W, H);
    P = {};
    // 방위 테이프: 글자·점만 (밑줄 행 제외)
    P.tape = cleanPatch(bg, TAPE.x0, TAPE.y0, TAPE.x1, TAPE.y1, 3, 18, null, 3, true);
    function whitish(i, D) { var mx = Math.max(D[i], D[i + 1], D[i + 2]), mn = Math.min(D[i], D[i + 1], D[i + 2]); return mx - mn < 46 && mx > 150; }
    // 속도 숫자
    P.speed = smoothPatch(bg, 818, 525, 898, 577, 4);
    // 카드 숫자 두 줄
    P.card = CARD.map(function (r) { return cleanPatch(bg, r.x0, r.y0, r.x1, r.y1, 3, 16, null, 1); });
    // 나침반: 흰 선만 떼어냄 (주황 마름모·주황 HUD 테두리는 남김)
    var cx0 = COMP.x - COMP.r, cy0 = COMP.y - COMP.r, cs = COMP.r * 2;
    // 바깥 원(링)은 돌려도 모양이 같으므로 그대로 두고, 눈금·글자·십자선·방위 점만 떼어 회전
    var RING = 60, CARD_PTS = [[0, -RING], [RING, 0], [0, RING], [-RING, 0]];
    function nearCardinal(x, y, r) {
      for (var q = 0; q < 4; q++) { var ex = x - COMP.x - CARD_PTS[q][0], ey = y - COMP.y - CARD_PTS[q][1]; if (ex * ex + ey * ey < r * r) return true; }
      return false;
    }
    var comp = cleanPatch(bg, cx0, cy0, cx0 + cs, cy0 + cs, 4, 9, function (i, D, x, y) {
      var dx = x - COMP.x, dy = y - COMP.y, dist = Math.sqrt(dx * dx + dy * dy);
      return dist < 24 || dist > COMP.r || (dist > 54 && dist < 61.5);   // 가운데 마름모·원 밖·링(바깥 원 r59 + 안쪽 점선 r56)은 그대로
    }, 2, false, whitish);
    // 떼어낸 선: 색 = 원본, 투명도 = 원본이 배경보다 얼마나 밝은지
    var fg = canvasOf(comp.w, comp.h), fctx = fg.getContext('2d'), fid = fctx.createImageData(comp.w, comp.h), F = fid.data;
    for (var k = 0; k < comp.w * comp.h; k++) {
      if (!comp.M[k]) continue;
      var i = k * 4, lo = lumAt(comp.O, i), lb = lumAt(comp.B, i);
      var a = Math.max(0, Math.min(1, (lo - lb) / Math.max(30, 250 - lb)));
      if (a <= 0.02) continue;
      for (var c = 0; c < 3; c++) F[i + c] = Math.max(0, Math.min(255, (comp.O[i + c] - (1 - a) * comp.B[i + c]) / a));
      F[i + 3] = a * 255;
    }
    fctx.putImageData(fid, 0, 0);
    P.comp = comp; P.compFg = fg;
    // 셰브론: 주황 픽셀만 (덧그려 반짝임)
    var chw = CHEV.x1 - CHEV.x0 + 1, chh = CHEV.y1 - CHEV.y0 + 1;
    var cid = bg.getImageData(CHEV.x0, CHEV.y0, chw, chh), CD = cid.data;
    for (var j = 0; j < CD.length; j += 4) if (!(CD[j] > 200 && CD[j] - CD[j + 2] > 60)) CD[j + 3] = 0;
    P.chev = canvasOf(chw, chh); P.chev.getContext('2d').putImageData(cid, 0, 0);
    // HUD 주황 선·아이콘만 담은 레이어 (빛 흐름·깜빡임에 사용)
    var oid = bg.getImageData(0, 0, W, ORANGE_MAX_Y), OD = oid.data;
    for (var q = 0; q < OD.length; q += 4) {
      var d = OD[q] - OD[q + 2];
      if (OD[q] > 190 && d > 105) OD[q + 3] = Math.min(255, (d - 105) * 4);   // 채도 높은 HUD 주황만 (모래 제외)
      else OD[q + 3] = 0;
    }
    P.orange = canvasOf(W, ORANGE_MAX_Y); P.orange.getContext('2d').putImageData(oid, 0, 0);
    P.orange.getContext('2d').clearRect(812, 520, 92, 90);   // 속도 숫자·KM/H 영역은 빛 효과 제외
    P.tmp = canvasOf(W, ORANGE_MAX_Y);
  }
  function glowRegion(r, alpha, blur) {   // 주황 레이어의 일부를 빛나게 덧그림
    if (alpha <= 0.01) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(1, alpha);
    if (blur) { g.shadowColor = 'rgba(255,140,40,0.9)'; g.shadowBlur = blur * K; }
    var w = r.x1 - r.x0, h = r.y1 - r.y0;
    g.drawImage(P.orange, r.x0, r.y0, w, h, r.x0, r.y0, w, h);
    g.restore();
  }

  // ── 상태 ──
  var LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function heading(t) {   // 도(°), 0 = N
    var u = (t % CYCLE) / CYCLE * Math.PI * 2;
    return 30 * Math.sin(u) + 11 * Math.sin(u * 3 + 0.8);
  }
  function speedAt(t) {
    var u = (t % CYCLE) / CYCLE * Math.PI * 2;
    return 42.5 + 4.5 * Math.sin(u * 2 + 0.4) - 2 * Math.abs(Math.sin(u)) + 1.6 * Math.sin(t / 1730) + 1.1 * Math.sin(t / 610 + 1);
  }
  var shownSpeed = null, shownAt = -1e9, holdMs = 400;   // 숫자가 바뀐 뒤 0.25~1초(불규칙) 동안 유지 → 깜빡임 없이 자연스럽게
  var override = null;   // 디버그: window.__hudUI.freeze({h, v, min, km})

  var K = 1;
  function resize() {
    var r = slot.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var target = Math.min(2, Math.max(1, (r.width * dpr) / W));
    var cw = Math.round(W * target), ch = Math.round(H * target);
    if (cv.width !== cw) { cv.width = cw; cv.height = ch; }
    K = cw / W;
  }

  function text(str, x, y, size, color, align, weight, glow, sx) {
    if (sx) { g.save(); g.translate(x, y); g.scale(sx, 1); x = 0; y = 0; }
    g.font = (weight || 400) + ' ' + size + 'px ' + FONT;
    g.textAlign = align || 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = color;
    g.shadowColor = glow || 'rgba(255,255,255,0.35)';
    g.shadowBlur = 6 * K;
    g.fillText(str, x, y);
    g.shadowBlur = 0;
    if (sx) g.restore();
  }
  function mix(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; }

  function render(t) {
    var s = override || {};
    var h = s.h != null ? s.h : heading(t);
    var v = s.v != null ? s.v : speedAt(t);
    var mins = s.min != null ? s.min : Math.max(1, 134 - Math.floor(t / 1500));       // 2 hr 14 min → 1.5초마다 1분씩, 되돌아가지 않음
    var km = s.km != null ? s.km : Math.max(1, 186 - Math.floor(t / 1100));           // 목적지까지 남은 거리: 1.1초마다 1 km씩 계속 줄어듦
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    g.setTransform(K, 0, 0, K, 0, 0);

    // 지운 배경 조각
    [P.tape, P.speed, P.card[0], P.card[1], P.comp].forEach(function (p) { g.drawImage(p.c, p.x, p.y); });

    // 방위 테이프
    g.save();
    g.beginPath(); g.rect(TAPE.x0, TAPE.y0 - 4, TAPE.x1 - TAPE.x0, TAPE.y1 - TAPE.y0 + 8); g.clip();
    var span = (TAPE.x1 - TAPE.x0) / 2;
    for (var b = -360; b <= 360; b += 22.5) {
      var x = TAPE.cx + (b - h) * TAPE.step / 45;
      if (x < TAPE.x0 - 30 || x > TAPE.x1 + 30) continue;
      var edge = Math.max(0, Math.min(1, (span + 8 - Math.abs(x - TAPE.cx)) / 14));   // 양 끝 바깥으로 나갈 때만 서서히 사라짐
      var isLabel = Math.abs(b % 45) < 0.01;
      g.globalAlpha = edge;
      if (isLabel) {
        var name = LABELS[((Math.round(b / 45) % 8) + 8) % 8];
        var on = Math.max(0, 1 - Math.abs(x - TAPE.cx) / 22);
        text(name, x, TAPE.base, TAPE.size, mix([244, 244, 240], [255, 160, 64], on), 'center', 500,
          on > 0.3 ? 'rgba(255,130,30,0.7)' : 'rgba(255,255,255,0.3)');
      } else {
        g.fillStyle = 'rgba(240,240,236,0.9)';
        g.beginPath(); g.arc(x, 304.5, 1.4, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
    g.globalAlpha = 1;

    // 나침반 (원본 선을 heading 반대로 회전 → 북쪽이 실제 북쪽을 가리킴)
    g.save();
    g.translate(COMP.x, COMP.y);
    g.rotate(-h * Math.PI / 180);
    g.drawImage(P.compFg, P.comp.x - COMP.x, P.comp.y - COMP.y);
    g.restore();

    // 속도
    var vr = Math.round(v);
    if (s.v != null) shownSpeed = vr;
    else if (shownSpeed == null || (vr !== shownSpeed && t - shownAt > holdMs) || t < shownAt) { shownSpeed = vr; shownAt = t; holdMs = 250 + Math.random() * 750; }
    text(String(shownSpeed), SPEED.cx, SPEED.base, SPEED.size, '#f6f6f4', 'center', 500, 'rgba(255,255,255,0.45)', 0.91);

    // 카드: 남은 시간·거리
    var hh = Math.floor(mins / 60), mm = mins % 60;
    text(hh + ' hr ' + mm + ' min', CARD[0].x, CARD[0].base, CARD_SIZE, '#f1efec', 'left', 400);
    text(km + ' km', CARD[1].x, CARD[1].base, CARD_SIZE, '#f1efec', 'left', 400);

    // 셰브론: 멀리서 가까이로 빛이 흘러옴
    var ph = (t % 600) / 600, ch = CHEV.y1 - CHEV.y0;
    var wy = CHEV.y0 + ph * (ch + 24) - 12;
    g.globalCompositeOperation = 'lighter';
    for (var yy = 0; yy < ch; yy += 2) {
      var a = Math.exp(-Math.pow((CHEV.y0 + yy - wy) / 7, 2)) * 0.85;
      if (a < 0.02) continue;
      g.globalAlpha = a;
      g.drawImage(P.chev, 0, yy, P.chev.width, 2, CHEV.x0, CHEV.y0 + yy, P.chev.width, 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';

    // HUD 테두리 주황 선 위로 빛이 왼→오 훑고 지나감 (2.8초마다)
    var SW = 2800, sp = (t % SW) / SW, band = 220;
    var sx = -band + sp * (W + band * 2);
    var bx = Math.max(0, Math.floor(sx - band)), bw = Math.min(W, Math.ceil(sx + band)) - bx;
    if (bw > 0) {
      var tc = P.tmp.getContext('2d');
      tc.globalCompositeOperation = 'source-over';
      tc.clearRect(0, 0, P.tmp.width, P.tmp.height);
      tc.drawImage(P.orange, bx, 0, bw, ORANGE_MAX_Y, bx, 0, bw, ORANGE_MAX_Y);
      tc.globalCompositeOperation = 'destination-in';
      var gr = tc.createLinearGradient(sx - band, 0, sx + band, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      tc.fillStyle = gr; tc.fillRect(bx, 0, bw, ORANGE_MAX_Y);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.85;
      g.drawImage(P.tmp, bx, 0, bw, ORANGE_MAX_Y, bx, 0, bw, ORANGE_MAX_Y);
      g.restore();
    }

    // 경고 삼각형: 경고등처럼 깜빡임
    var bl = Math.sin((t % 900) / 900 * Math.PI * 2);
    glowRegion(WARN, Math.pow(Math.max(0, bl), 2) * 1.1, 10);

    // 우회전 화살표: 오른쪽으로 당기듯 맥박
    var ap = (t % 2600) / 2600;
    glowRegion(ARROW, Math.pow(Math.sin(ap * Math.PI), 2) * 0.75, 14);

    // 속도 아치: 속도가 오를수록 밝게
    glowRegion(ARC, Math.max(0, (v - 39) / 10) * 0.55, 8);

    // 위치 핀: 남은 거리가 줄어드는 순간 반짝
    var kmPh = (t % 1100) / 1100;
    if (km > 1) glowRegion(PIN, Math.max(0, 1 - kmPh * 3) * 1.1, 10);
  }

  var raf = 0, t0 = 0, running = false;
  function frame(now) {
    raf = 0;
    if (!running) return;
    if (slot.classList.contains('is-video-ready')) { cv.style.display = 'none'; running = false; return; }
    if (!t0) t0 = now;
    render(now - t0);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running) return;
    if (!P) {
      if (!srcImg.complete || !srcImg.naturalWidth) { srcImg.addEventListener('load', start, { once: true }); return; }
      build();
    }
    resize();
    t0 = 0;           // 프레임이 화면에 들어올 때마다 처음부터 시작
    running = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    t0 = 0;
    if (P && !slot.classList.contains('is-video-ready')) render(0);   // 화면 밖에선 첫 장면으로 되돌려 둠
  }

  window.addEventListener('resize', function () { if (P) { resize(); } });
  function begin() {
    if (!('IntersectionObserver' in window)) { start(); return; }
    new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? start() : stop(); }); },
      { threshold: 0.4 }).observe(slot);   // HUD 프레임이 화면에 40% 이상 들어오면 시작, 벗어나면 멈춤
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(begin); else begin();

  window.__hudUI = {
    freeze: function (s) { override = s; if (P) render(0); },
    resume: function () { override = null; },
    canvas: cv
  };
})();
