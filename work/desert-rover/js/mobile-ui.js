/* 11 Mobile UI 마이크로 인터랙션
   모바일 화면(폰 프레임)은 그대로 두고, 화면 안쪽 UI만 실제로 쓰는 것처럼 천천히 움직인다.
   - 상단 상태 표시(시간·연결 상태)와 하단 탭바는 건드리지 않는다.
   - 화면은 Figma에서 통이미지 조각이므로, 움직일 요소만 원본 이미지에서 지운 뒤(canvas)
     같은 위치·같은 색으로 SVG로 다시 그려 움직인다. 좌표는 모두 원본 이미지 픽셀 기준.
   - 폰이 화면에 들어오면 시작, 벗어나면 멈춤. 동작 줄이기 설정이면 원본 그대로. */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var NS = 'http://www.w3.org/2000/svg';
  var ORANGE = '#ff9429', HUD_ORANGE = '#fd8801', GRAY = 'rgb(105,105,107)', TEXT = '#f4f1eb';
  var FONT = "'Pretendard', 'Noto Sans KR', sans-serif";

  /* ── 공용 도구 ───────────────────────────────────────── */
  function q(id) { return document.querySelector('[data-node-id="' + id + '"]'); }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function ease(t) { return t <= 0 ? 0 : t >= 1 ? 1 : -(Math.cos(Math.PI * t) - 1) / 2; }
  // [[시간, 값], ...] 사이를 부드럽게 보간 (같은 값이 이어지면 그대로 멈춤)
  function keys(t, k) {
    if (t <= k[0][0]) return k[0][1];
    for (var i = 1; i < k.length; i++) {
      if (t < k[i][0]) {
        var a = k[i - 1], b = k[i];
        return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0]));
      }
    }
    return k[k.length - 1][1];
  }
  // at 부터 dur 동안 0→1 진행값, 범위 밖이면 -1
  function phase(t, at, dur) { return t >= at && t <= at + dur ? (t - at) / dur : -1; }
  // 누름 효과: 빠르게 올라갔다가 천천히 빠지는 0→1→0
  function press(t, at, dur) {
    var p = phase(t, at, dur || 900);
    if (p < 0) return 0;
    return p < 0.25 ? ease(p / 0.25) : 1 - ease((p - 0.25) / 0.75);
  }
  function polar(cx, cy, r, deg) {
    var a = deg * Math.PI / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  }
  function arcPath(cx, cy, r, a0, a1) { // a0 → a1 (시계 방향, 도 단위)
    if (a1 - a0 < 0.01) a1 = a0 + 0.01;
    var p0 = polar(cx, cy, r, a0), p1 = polar(cx, cy, r, a1);
    return 'M' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + 'A' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2);
  }
  function glowFilter(defs, id, std) {
    var f = svg('filter', { id: id, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    svg('feGaussianBlur', { stdDeviation: std, result: 'b' }, f);
    var m = svg('feMerge', {}, f);
    svg('feMergeNode', { in: 'b' }, m);
    svg('feMergeNode', { in: 'SourceGraphic' }, m);
    return 'url(#' + id + ')';
  }
  function blurFilter(defs, id, std) {
    var f = svg('filter', { id: id, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    svg('feGaussianBlur', { stdDeviation: std }, f);
    return 'url(#' + id + ')';
  }

  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = rej;
      im.src = src;
    });
  }

  /* 폰 하나 준비: 원본 이미지 정리(지우기) → 조각 이미지 교체 → 조각마다 SVG 레이어 */
  var uid = 0;
  function setupPhone(cfg) {
    var crops = cfg.crops.map(q).filter(Boolean);
    if (!crops.length) return Promise.reject('no crops');
    var src = crops[0].querySelector('img').getAttribute('src');
    return loadImage(src).then(function (im) {
      var W = im.naturalWidth, H = im.naturalHeight;
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var ctx = c.getContext('2d');
      ctx.drawImage(im, 0, 0);
      cfg.clean(ctx, W, H);
      return new Promise(function (res) { c.toBlob(res, 'image/png'); }).then(function (blob) {
        var url = URL.createObjectURL(blob);
        var layers = crops.map(function (crop) {
          var img = crop.querySelector('img');
          img.removeAttribute('loading');
          img.src = url;
          var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', 'aria-hidden': 'true', class: 'mui-layer' });
          s.style.cssText = img.style.cssText;
          img.parentNode.appendChild(s);
          var cr = crop.getBoundingClientRect(), ir = img.getBoundingClientRect();
          var kx = W / ir.width, ky = H / ir.height;
          return {
            svg: s, defs: svg('defs', {}, s), id: 'mui' + (uid++),
            x0: (cr.left - ir.left) * kx, y0: (cr.top - ir.top) * ky,
            x1: (cr.right - ir.left) * kx, y1: (cr.bottom - ir.top) * ky
          };
        });
        // (x, y)를 보여 주는 조각의 레이어
        function at(x, y) {
          for (var i = 0; i < layers.length; i++) {
            var L = layers[i];
            if (x >= L.x0 && x <= L.x1 && y >= L.y0 && y <= L.y1) return L;
          }
          return null;
        }
        return cfg.build(at);
      });
    });
  }

  // 지우기 도구 (원본에서 움직일 요소만 투명하게)
  function eraser(ctx) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = ctx.strokeStyle = '#000';
    return {
      rect: function (x, y, w, h, r) {
        ctx.beginPath();
        if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
        ctx.fill();
      },
      circle: function (x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); },
      arc: function (cx, cy, r, width, a0, a1) {
        ctx.beginPath();
        ctx.lineWidth = width;
        ctx.lineCap = 'butt';
        ctx.arc(cx, cy, r, a0 * Math.PI / 180, a1 * Math.PI / 180);
        ctx.stroke();
      },
      done: function () { ctx.globalCompositeOperation = 'source-over'; }
    };
  }

  // 사각형 안에서 mask(x, y)가 참인 픽셀을 주변 색으로 매끄럽게 채움 (라플라스 보간)
  function inpaint(d, W, x0, y0, x1, y1, mask) {
    var w = x1 - x0 + 1, h = y1 - y0 + 1, n = w * h, m = new Uint8Array(n), c = [0, 1, 2, 3].map(function () { return new Float32Array(n); });
    var x, y, j, k, ch;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      j = y * w + x; k = ((y + y0) * W + x + x0) * 4;
      m[j] = mask(x + x0, y + y0) ? 1 : 0;
      var al = d[k + 3] / 255; // 미리 곱한 색으로 계산 (투명 가장자리 번짐 방지)
      c[0][j] = d[k] * al; c[1][j] = d[k + 1] * al; c[2][j] = d[k + 2] * al; c[3][j] = d[k + 3];
    }
    for (y = 0; y < h; y++) { // 시작값: 같은 줄 양끝을 직선으로 이음
      var L = -1;
      for (x = 0; x < w; x++) {
        j = y * w + x;
        if (m[j]) continue;
        if (L >= 0 && x - L > 1) for (var q = L + 1; q < x; q++) for (ch = 0; ch < 4; ch++) c[ch][y * w + q] = c[ch][y * w + L] + (c[ch][j] - c[ch][y * w + L]) * (q - L) / (x - L);
        L = x;
      }
    }
    for (var it = 0; it < 400; it++) {
      for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
        j = y * w + x;
        if (!m[j]) continue;
        for (ch = 0; ch < 4; ch++) { var A = c[ch]; A[j] = (A[j - 1] + A[j + 1] + A[j - w] + A[j + w]) / 4; }
      }
    }
    for (j = 0; j < n; j++) {
      if (!m[j]) continue;
      x = j % w; y = (j - x) / w; k = ((y + y0) * W + x + x0) * 4;
      var a2 = c[3][j], f = a2 > 0.5 ? 255 / a2 : 0;
      d[k] = c[0][j] * f; d[k + 1] = c[1][j] * f; d[k + 2] = c[2][j] * f; d[k + 3] = a2;
    }
  }

  /* ── 01 HUD 제어 (imgImage1819, 961×1636) ─────────────── */
  var HUD = {
    crops: ['914:7525', '914:7527', '914:7528', '914:7529'],
    CYCLE: 19000,
    clean: function (ctx, W, H) {
      var CX = 470, CY = 873, KNOB = -40.7;
      var data = ctx.getImageData(0, 0, W, H), d = data.data;

      // 다이얼 링의 원래 색·투명도를 각도별(0.5°)로 기록 → 링 전체를 이음새 없이 다시 그릴 때 사용
      var ring = [];
      for (var k = 0; k < 720; k++) {
        var rad = (k / 2 - 180) * Math.PI / 180, sr = 0, sg = 0, sb = 0, sa = 0, n = 0;
        for (var r = 168; r <= 177; r++, n++) {
          var i = (Math.round(CY + r * Math.sin(rad)) * W + Math.round(CX + r * Math.cos(rad))) * 4, al = d[i + 3];
          sr += d[i] * al; sg += d[i + 1] * al; sb += d[i + 2] * al; sa += al;
        }
        ring.push(sa ? [sr / sa, sg / sa, sb / sa, sa / n / 255] : [0, 0, 0, 0]);
      }
      function idx(a) { return ((Math.round((a + 180) * 2) % 720) + 720) % 720; }
      // 노브 자리(±7.5°)는 양옆의 주황 / 회색으로 바꿔 둠
      for (var a = KNOB - 7.5; a <= KNOB + 7.5; a += 0.5) ring[idx(a)] = ring[idx(a <= KNOB ? KNOB - 8 : KNOB + 8)].slice();
      this.ring = ring;

      // 숫자(70%) 자리와 노브 주변: 바깥 색에서 부드럽게 번져 들어오도록 채움 (경계 자국 없음)
      inpaint(d, W, 381, 810, 576, 918, function (x, y) { return x >= 383 && x <= 574 && y >= 812 && y <= 916; });
      inpaint(d, W, 572, 735, 626, 789, function (x, y) { return Math.hypot(x - 599, y - 762) <= 25; });

      // 표시 위치 미리보기의 점선 박스: 위·아래 색을 세로로 이어 채움
      for (var x = 228; x <= 406; x++) {
        var a = (1176 * W + x) * 4, b = (1244 * W + x) * 4;
        for (var y = 1177; y < 1244; y++) {
          var t = (y - 1176) / 68, k = (y * W + x) * 4;
          for (var ch = 0; ch < 4; ch++) d[k + ch] = d[a + ch] + (d[b + ch] - d[a + ch]) * t;
        }
      }
      ctx.putImageData(data, 0, 0);

      var e = eraser(ctx);
      e.arc(CX, CY, 172.5, 17.5, 0, 360);           // 다이얼 링 전체 (다시 그림)
      e.rect(774, 960, 128, 72, 36);                  // 화면 표시 토글
      e.rect(160, 1468, 580, 52, 26);                 // 안내 음량 슬라이더
      e.rect(766, 1452, 140, 72, 8);                  // 60%
      e.done();
    },
    build: function (at) {
      var CX = 470, CY = 873, R = 172.5;
      function ang(v) { return -40.7 + (v - 70) * 2.8; }

      // 다이얼
      var L = at(CX, CY), g = L.svg;
      var glow = glowFilter(L.defs, L.id + 'g', 7), soft = blurFilter(L.defs, L.id + 's', 5);
      // 링을 1° 조각으로 다시 그림: 노브 앞은 주황, 뒤는 회색, 원래 그라데이션·끝부분 흐려짐 그대로
      var ring = this.ring;
      function col(a) { // a: 링 진행 각도(-250 ~ 60)
        var c = ring[((Math.round((a + 180) * 2) % 720) + 720) % 720];
        return c;
      }
      var dialGlow = svg('path', { fill: 'none', stroke: HUD_ORANGE, 'stroke-width': 22, opacity: 0.4, filter: soft }, g);
      var segs = [];
      for (var sa = -252; sa < 62; sa += 1) {
        segs.push({ a: sa, el: svg('path', { d: arcPath(CX, CY, R, sa, sa + 1.12), fill: 'none', 'stroke-width': 16 }, g), key: '' });
      }
      var ORANGE_FULL = col(-49), GRAY_NEAR = col(-32);
      var knobHalo = svg('circle', { r: 15, fill: '#fff', opacity: 0, filter: soft }, g);
      var knob = svg('circle', { r: 15, fill: '#fbfbfb', filter: glow }, g);
      var num = svg('text', { x: 523, y: 906, 'text-anchor': 'end', fill: '#fff', 'font-family': FONT, 'font-weight': 300, 'font-size': 118, filter: glow }, g);
      var pct = svg('text', { x: 528, y: 906, fill: '#fff', 'font-family': FONT, 'font-weight': 300, 'font-size': 56, filter: glow }, g);
      pct.textContent = '%';

      // 화면 표시 토글
      var T = at(838, 996).svg;
      var tGlow = svg('rect', { x: 787, y: 972, width: 102, height: 48, rx: 24, fill: HUD_ORANGE, opacity: 0.5, filter: soft }, T);
      var tTrack = svg('rect', { x: 787, y: 972, width: 102, height: 48, rx: 24, fill: HUD_ORANGE }, T);
      var tKnob = svg('circle', { cy: 996, r: 19.5, fill: '#f6f6f6' }, T);

      // 표시 위치: 점선 박스 + 방향 패드
      var B = at(315, 1210), Bs = B.svg;
      var box = svg('g', {}, Bs);
      svg('rect', { x: 238, y: 1187, width: 155, height: 47, rx: 10, fill: 'rgba(255,140,60,0.28)', filter: blurFilter(B.defs, B.id + 'bb', 6) }, box);
      svg('rect', { x: 238, y: 1187, width: 155, height: 47, rx: 10, fill: 'none', stroke: '#f2560f', 'stroke-width': 7, opacity: 0.7, filter: blurFilter(B.defs, B.id + 'bs', 3) }, box);
      svg('rect', { x: 238, y: 1187, width: 155, height: 47, rx: 10, fill: 'none', stroke: '#fff6ec', 'stroke-width': 3, 'stroke-dasharray': '9 6' }, box);
      var P = at(741, 1223), Ps = P.svg;
      var pSoft = blurFilter(P.defs, P.id + 'p', 9);
      var pads = {
        up: svg('circle', { cx: 742, cy: 1139, r: 34, fill: HUD_ORANGE, opacity: 0, filter: pSoft }, Ps),
        down: svg('circle', { cx: 742, cy: 1308, r: 34, fill: HUD_ORANGE, opacity: 0, filter: pSoft }, Ps)
      };

      // 안내 음량
      var V = at(450, 1493), Vs = V.svg;
      svg('rect', { x: 176, y: 1487, width: 545, height: 13, rx: 6.5, fill: 'rgb(128,128,130)' }, Vs);
      var vGlow = svg('rect', { x: 176, y: 1484, height: 19, rx: 9.5, fill: HUD_ORANGE, opacity: 0.55, filter: blurFilter(V.defs, V.id + 'v', 6) }, Vs);
      var vFill = svg('rect', { x: 176, y: 1487, height: 13, rx: 6.5, fill: HUD_ORANGE }, Vs);
      var vKnob = svg('circle', { cy: 1493.5, r: 18, fill: '#f8f8f8', filter: glowFilter(V.defs, V.id + 'k', 5) }, Vs);
      var vTxt = svg('text', { x: 888, y: 1509, 'text-anchor': 'end', fill: '#e2e0de', 'font-family': FONT, 'font-weight': 400, 'font-size': 60, filter: glowFilter(V.defs, V.id + 't', 4) }, Vs);

      return function (t) {
        // 밝기 70 → 85 … 85 → 70
        var v = keys(t, [[0, 70], [1200, 70], [3600, 85], [15200, 85], [17600, 70]]);
        var a = ang(v), kp = polar(CX, CY, R, a);
        dialGlow.setAttribute('d', arcPath(CX, CY, R, -235, a));
        segs.forEach(function (sg) {
          var mid = sg.a + 0.5, c;
          if (mid <= a) c = mid <= -40.7 ? col(mid) : ORANGE_FULL;   // 노브 앞: 주황
          else c = mid > -40.7 ? col(mid) : GRAY_NEAR;                // 노브 뒤: 회색
          var key = c.map(function (v, i) { return i < 3 ? Math.round(v) : v.toFixed(2); }).join(',');
          if (key === sg.key) return;
          sg.key = key;
          if (c[3] < 0.02) { sg.el.setAttribute('stroke', 'none'); return; }
          sg.el.setAttribute('stroke', 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')');
          sg.el.setAttribute('stroke-opacity', Math.min(1, c[3]).toFixed(3));
        });
        knob.setAttribute('cx', kp[0]); knob.setAttribute('cy', kp[1]);
        knobHalo.setAttribute('cx', kp[0]); knobHalo.setAttribute('cy', kp[1]);
        var hold = Math.max(phase(t, 1000, 2900) >= 0 ? 1 : 0, phase(t, 15000, 2900) >= 0 ? 1 : 0);
        knobHalo.setAttribute('r', 15 + 9 * hold);
        knobHalo.setAttribute('opacity', 0.45 * hold);
        num.textContent = Math.round(v);

        // 방향 패드: 위 → (멈춤) → 아래, 박스가 따라 움직임
        var up = press(t, 4400, 1000), dn = press(t, 6800, 1000);
        pads.up.setAttribute('opacity', 0.75 * up);
        pads.down.setAttribute('opacity', 0.75 * dn);
        box.setAttribute('transform', 'translate(0 ' + keys(t, [[0, 0], [4500, 0], [5300, -16], [6900, -16], [7700, 0]]).toFixed(2) + ')');

        // 화면 표시 끄기 → 켜기
        var on = keys(t, [[0, 1], [8600, 1], [9300, 0], [10800, 0], [11500, 1]]);
        tKnob.setAttribute('cx', 811 + 53.5 * on);
        tTrack.setAttribute('fill', 'rgb(' + Math.round(128 + 125 * on) + ',' + Math.round(128 + 8 * on) + ',' + Math.round(130 - 129 * on) + ')');
        tGlow.setAttribute('opacity', 0.5 * on);

        // 음량 60 → 80 → 45 → 60
        var vol = keys(t, [[0, 60], [12000, 60], [13300, 80], [13900, 80], [15000, 45], [15600, 45], [16700, 60]]);
        var vx = 176 + 545 * vol / 100;
        vFill.setAttribute('width', vx - 176); vGlow.setAttribute('width', vx - 176);
        vKnob.setAttribute('cx', vx);
        vTxt.textContent = Math.round(vol) + '%';
      };
    }
  };

  /* ── 02 원격 제어 (imgImage1824, 950×1656) ─────────────── */
  var REMOTE = {
    crops: ['914:7507', '914:7508', '914:7509'],
    CYCLE: 16000,
    clean: function (ctx) {
      var e = eraser(ctx);
      e.rect(742, 1270, 118, 74, 37);                 // 경적 알림 토글
      e.done();
    },
    build: function (at) {
      var CX = 474, CY = 545, RING = 291;
      var C = at(CX, 400), Cs = C.svg;
      var soft = blurFilter(C.defs, C.id + 's', 10), wide = blurFilter(C.defs, C.id + 'w', 18);
      // 차량 둘레 주황 구간(위·왼쪽·오른쪽)이 천천히 숨 쉬듯 밝아짐
      var arcs = [[-104, -76], [165, 195], [-15, 15]].map(function (a) {
        return svg('path', { d: arcPath(CX, CY, RING, a[0], a[1]), fill: 'none', stroke: '#ffb04a', 'stroke-width': 16, 'stroke-linecap': 'round', opacity: 0, filter: soft }, Cs);
      });
      // 신호 파동 (원격 명령 전송)
      var waves = [0, 1, 2].map(function () {
        return svg('circle', { cx: CX, cy: CY, r: 120, fill: 'none', stroke: ORANGE, 'stroke-width': 5, opacity: 0 }, Cs);
      });
      var lockGlow = svg('circle', { cx: 474, cy: 557, r: 46, fill: '#ffe2bd', opacity: 0, filter: wide }, Cs);

      // 버튼 누름
      var Bt = at(474, 923).svg, Bd = at(474, 923).defs, bid = at(474, 923).id;
      var bSoft = blurFilter(Bd, bid + 'b', 14);
      function button(x, y, r, color) {
        return {
          fill: svg('circle', { cx: x, cy: y, r: r, fill: color, opacity: 0, filter: bSoft }, Bt),
          ring: svg('circle', { cx: x, cy: y, r: r, fill: 'none', stroke: color, 'stroke-width': 6, opacity: 0 }, Bt)
        };
      }
      var bUnlock = button(733.5, 926, 96, '#ffd3a1'), bStart = button(474, 923.5, 116, ORANGE), bLock = button(219.5, 926, 96, '#ffd3a1');
      var startGlow = svg('circle', { cx: 474, cy: 923.5, r: 112, fill: 'none', stroke: '#ffae4d', 'stroke-width': 14, opacity: 0, filter: bSoft }, Bt);
      function ripple(b, t, at0) {
        var p = phase(t, at0, 1400);
        var k = press(t, at0, 900);
        b.fill.setAttribute('opacity', 0.32 * k);
        if (p < 0) { b.ring.setAttribute('opacity', 0); return; }
        var r0 = +b.fill.getAttribute('r');
        b.ring.setAttribute('r', r0 * (1 + 0.28 * ease(p)));
        b.ring.setAttribute('opacity', 0.8 * (1 - p));
      }

      // 경적 알림 토글
      var Tg = at(800, 1307), Ts = Tg.svg;
      var tGlow = svg('rect', { x: 752, y: 1280, width: 98, height: 54, rx: 27, fill: '#fd8802', opacity: 0, filter: blurFilter(Tg.defs, Tg.id + 't', 8) }, Ts);
      var tTrack = svg('rect', { x: 752, y: 1280, width: 98, height: 54, rx: 27 }, Ts);
      var tKnob = svg('circle', { cy: 1307, r: 21, fill: '#f6f6f6' }, Ts);

      return function (t) {
        // 둘레 빛: 위 → 오른쪽 → 왼쪽 순서로 아주 천천히
        arcs.forEach(function (p, i) {
          var s = 0.5 - 0.5 * Math.cos((t / 3200 - i / 3) * Math.PI * 2);
          p.setAttribute('opacity', (0.15 + 0.5 * s).toFixed(3));
        });
        // 잠금 해제 → 시동 → 경적 켜기/끄기 → 잠금
        ripple(bUnlock, t, 1400);
        ripple(bStart, t, 4200);
        ripple(bLock, t, 13200);
        var sg = keys(t, [[0, 0], [4200, 0], [4500, 1], [7000, 1], [7800, 0]]);
        startGlow.setAttribute('opacity', (0.65 * sg).toFixed(3));
        lockGlow.setAttribute('opacity', (0.5 * (press(t, 1500, 1600) + press(t, 13300, 1600))).toFixed(3));
        waves.forEach(function (w, i) {
          var p = Math.max(phase(t, 1600 + i * 450, 2200), phase(t, 4400 + i * 450, 2200), phase(t, 13400 + i * 450, 2200));
          if (p < 0) { w.setAttribute('opacity', 0); return; }
          w.setAttribute('r', 150 + 150 * ease(p));
          w.setAttribute('opacity', (0.45 * (1 - p)).toFixed(3));
        });
        var on = keys(t, [[0, 0], [8200, 0], [8900, 1], [11000, 1], [11700, 0]]);
        tKnob.setAttribute('cx', 779 + 44 * on);
        tTrack.setAttribute('fill', 'rgb(' + Math.round(142 + 111 * on) + ',' + Math.round(141 - 5 * on) + ',' + Math.round(139 - 137 * on) + ')');
        tGlow.setAttribute('opacity', (0.55 * on).toFixed(3));
      };
    }
  };

  /* ── 03 차량 제어 (imgImage1845, 1800×3600) ───────────── */
  var CONTROL = {
    crops: ['914:7537', '914:7538', '914:7539', '914:7540'],
    CYCLE: 18000,
    clean: function (ctx) {
      var e = eraser(ctx);
      e.rect(300, 2540, 345, 84, 6);                  // NORMAL
      e.rect(380, 2738, 196, 42, 21);                 // 페이지 점
      e.arc(1357.5, 2770.5, 290.5, 40, 140, 395);     // 배터리 게이지
      e.rect(1200, 2700, 320, 132, 6);                // 78%
      e.rect(1200, 2972, 360, 96, 6);                 // 186 km
      e.done();
    },
    build: function (at) {
      // 지도: 현재 위치·OASIS 맥박
      var M = at(411, 1524), Ms = M.svg;
      var posWaves = [0, 1].map(function () { return svg('circle', { cx: 411, cy: 1525, r: 90, fill: 'none', stroke: ORANGE, 'stroke-width': 6, opacity: 0 }, Ms); });
      var pinGlow = svg('ellipse', { cx: 1361, cy: 1002, rx: 70, ry: 34, fill: ORANGE, opacity: 0, filter: blurFilter(M.defs, M.id + 'p', 14) }, Ms);

      // 안내 시작 버튼 누름
      var Bn = at(1444, 2090), Bs = Bn.svg;
      var btnFlash = svg('rect', { x: 1155, y: 1995, width: 580, height: 190, rx: 48, fill: '#fff', opacity: 0 }, Bs);
      var btnRing = svg('rect', { x: 1155, y: 1995, width: 580, height: 190, rx: 48, fill: 'none', stroke: ORANGE, 'stroke-width': 6, opacity: 0 }, Bs);

      // 주행 모드
      var D = at(473, 2581), Ds = D.svg;
      var clip = svg('clipPath', { id: D.id + 'c' }, D.defs);
      svg('rect', { x: 205, y: 2500, width: 536, height: 160 }, clip);
      var modeG = svg('g', { 'clip-path': 'url(#' + D.id + 'c)' }, Ds);
      var modeA = svg('text', { x: 473, y: 2609, 'text-anchor': 'middle', fill: TEXT, 'font-family': FONT, 'font-weight': 500, 'font-size': 78, 'letter-spacing': 1 }, modeG);
      var modeB = svg('text', { x: 473, y: 2609, 'text-anchor': 'middle', fill: TEXT, 'font-family': FONT, 'font-weight': 500, 'font-size': 78, 'letter-spacing': 1 }, modeG);
      var arrowL = svg('circle', { cx: 176, cy: 2583, r: 46, fill: ORANGE, opacity: 0, filter: blurFilter(D.defs, D.id + 'a', 12) }, Ds);
      var arrowR = svg('circle', { cx: 770, cy: 2583, r: 46, fill: ORANGE, opacity: 0, filter: blurFilter(D.defs, D.id + 'b', 12) }, Ds);
      var DOTS = [403.5, 478.5, 553.5];
      var dots = DOTS.map(function (x) { return svg('circle', { cx: x, cy: 2758.5, r: 13.5, fill: 'rgb(150,150,150)' }, Ds); });
      var MODES = ['SAND', 'NORMAL', 'ROCK'];
      // [시점, 이전 모드, 다음 모드, 방향(+1: 오른쪽 화살표)]
      var CHANGES = [[5200, 1, 2, 1], [8600, 2, 1, -1], [11400, 1, 0, -1], [14800, 0, 1, 1]];

      // 배터리 게이지 + 주행 가능 거리
      var G = at(1357, 2770), Gs = G.svg;
      var GC = [1357.5, 2770.5], GR = 290.5, START = 155, SWEEP = 230;
      var gGray = svg('path', { d: arcPath(GC[0], GC[1], GR, START, START + SWEEP), fill: 'none', stroke: GRAY, 'stroke-opacity': 0.86, 'stroke-width': 28 }, Gs);
      var gOr = svg('path', { fill: 'none', stroke: ORANGE, 'stroke-width': 28 }, Gs);
      var gNum = svg('text', { x: 1358, y: 2818, 'text-anchor': 'middle', fill: TEXT, 'font-family': FONT, 'font-weight': 500, 'font-size': 146, 'letter-spacing': 2 }, Gs);
      var km = svg('text', { x: 1214, y: 3052, fill: TEXT, 'font-family': FONT, 'font-weight': 500, 'font-size': 98 }, Gs);

      return function (t, total) {
        // 처음 들어왔을 때만 0 → 78 %, 0 → 186 km
        var c = keys(total, [[0, 0], [400, 0], [2800, 1]]);
        var pctv = 78 * c;
        gOr.setAttribute('d', arcPath(GC[0], GC[1], GR, START, START + SWEEP * pctv / 100));
        gNum.textContent = Math.round(pctv) + '%';
        km.textContent = Math.round(186 * c) + ' km';

        posWaves.forEach(function (w, i) {
          var p = ((t / 2600) + i / 2) % 1;
          w.setAttribute('r', 82 + 70 * ease(p));
          w.setAttribute('opacity', (0.55 * (1 - p)).toFixed(3));
        });
        pinGlow.setAttribute('opacity', (0.25 + 0.3 * (0.5 - 0.5 * Math.cos(t / 2600 * Math.PI * 2))).toFixed(3));

        var bp = press(t, 2600, 1100);
        btnFlash.setAttribute('opacity', (0.22 * bp).toFixed(3));
        var rp = phase(t, 2600, 1500);
        if (rp >= 0) {
          var grow = 22 * ease(rp);
          btnRing.setAttribute('x', 1155 - grow); btnRing.setAttribute('y', 1995 - grow);
          btnRing.setAttribute('width', 580 + grow * 2); btnRing.setAttribute('height', 190 + grow * 2);
          btnRing.setAttribute('rx', 48 + grow);
          btnRing.setAttribute('opacity', (0.7 * (1 - rp)).toFixed(3));
        } else btnRing.setAttribute('opacity', 0);

        // 모드 전환: 화살표 누름 → 글자가 옆으로 밀리며 바뀜
        var cur = 1, from = 1, to = 1, prog = 1, dir = 1, aL = 0, aR = 0;
        CHANGES.forEach(function (ch) {
          if (t >= ch[0]) { cur = ch[2]; }
          var p = phase(t, ch[0], 1000);
          if (p >= 0) { from = ch[1]; to = ch[2]; prog = ease(p); dir = ch[3]; }
          var k = press(t, ch[0] - 250, 800);
          if (ch[3] > 0) aR = Math.max(aR, k); else aL = Math.max(aL, k);
        });
        if (prog < 1) {
          // 이전 글자가 먼저 빠지고, 이어서 새 글자가 들어옴 (겹치지 않게)
          var dx = 120 * dir, pOut = Math.min(1, prog / 0.5), pIn = Math.max(0, (prog - 0.5) / 0.5);
          modeA.textContent = MODES[from];
          modeA.setAttribute('transform', 'translate(' + (-dx * pOut).toFixed(1) + ' 0)');
          modeA.setAttribute('opacity', (1 - pOut).toFixed(3));
          modeB.textContent = MODES[to];
          modeB.setAttribute('transform', 'translate(' + (dx * (1 - pIn)).toFixed(1) + ' 0)');
          modeB.setAttribute('opacity', pIn.toFixed(3));
        } else {
          modeA.textContent = MODES[cur]; modeA.setAttribute('transform', ''); modeA.setAttribute('opacity', 1);
          modeB.setAttribute('opacity', 0);
        }
        arrowL.setAttribute('opacity', (0.5 * aL).toFixed(3));
        arrowR.setAttribute('opacity', (0.5 * aR).toFixed(3));
        var dotPos = prog < 1 ? from + (to - from) * prog : cur;
        dots.forEach(function (d, i) {
          var k = Math.max(0, 1 - Math.abs(dotPos - i));
          d.setAttribute('fill', 'rgb(' + Math.round(150 + 105 * k) + ',' + Math.round(150 - 2 * k) + ',' + Math.round(150 - 109 * k) + ')');
        });
      };
    }
  };

  /* ── 04 환경 제어 (imgImage1830, 1800×3600) ───────────── */
  var CLIMATE = {
    crops: ['914:7562', '914:7563', '914:7564'],
    CYCLE: 17000,
    fan: [92, 2388, 99, 97],      // 풍량 아이콘 (x, y, w, h)
    clean: function (ctx) {
      var e = eraser(ctx);
      e.arc(900, 1347, 426, 44, 125, 415);            // 온도 링
      e.circle(1036, 928, 38);                        // 노브
      e.rect(700, 1300, 440, 200, 6);                 // 24°C
      e.rect(170, 2550, 1460, 92, 46);                // 풍량 슬라이더
      e.rect(1580, 2390, 130, 90, 6);                 // 3단
      e.rect(this.fan[0] - 6, this.fan[1] - 6, this.fan[2] + 12, this.fan[3] + 12, 6); // 풍량 아이콘 (회전용으로 다시 그림)
      e.done();
    },
    build: function (at, fanURL) {
      var CX = 900, CY = 1347, R = 426, START = 130, SWEEP = 280;
      function ang(v) { return START + SWEEP * (v - 16) / 14; } // 16~30℃
      var T = at(CX, 1100), Ts = T.svg;
      var tGray = svg('path', { fill: 'none', stroke: GRAY, 'stroke-opacity': 0.86, 'stroke-width': 29 }, Ts);
      var tOr = svg('path', { fill: 'none', stroke: ORANGE, 'stroke-width': 29 }, Ts);
      var tKnob = svg('circle', { r: 30, fill: TEXT }, Ts);
      var tNum = svg('text', { x: 1004, y: 1486, 'text-anchor': 'end', fill: TEXT, 'font-family': FONT, 'font-weight': 400, 'font-size': 246 }, Ts);
      var tUnit = svg('text', { x: 1008, y: 1486, fill: TEXT, 'font-family': FONT, 'font-weight': 400, 'font-size': 124 }, Ts);
      tUnit.textContent = '°C';
      var bt = blurFilter(T.defs, T.id + 'b', 16);
      var minus = svg('circle', { cx: 234, cy: 1344, r: 99, fill: '#fff', opacity: 0, filter: bt }, Ts);
      var plus = svg('circle', { cx: 1566, cy: 1344, r: 99, fill: '#fff', opacity: 0, filter: bt }, Ts);
      var minusR = svg('circle', { cx: 234, cy: 1344, r: 99, fill: 'none', stroke: ORANGE, 'stroke-width': 5, opacity: 0 }, Ts);
      var plusR = svg('circle', { cx: 1566, cy: 1344, r: 99, fill: 'none', stroke: ORANGE, 'stroke-width': 5, opacity: 0 }, Ts);

      var F = at(900, 2595), Fs = F.svg;
      svg('rect', { x: 195, y: 2585, width: 1410, height: 20, rx: 10, fill: GRAY, 'fill-opacity': 0.9 }, Fs);
      var fFill = svg('rect', { x: 195, y: 2585, height: 20, rx: 10, fill: ORANGE }, Fs);
      var fKnob = svg('circle', { cy: 2595, r: 33, fill: TEXT }, Fs);
      var fStep = svg('text', { x: 1694, y: 2463, 'text-anchor': 'end', fill: TEXT, 'font-family': FONT, 'font-weight': 400, 'font-size': 76 }, Fs);
      var fb = this.fan, Fi = at(fb[0] + fb[2] / 2, fb[1] + fb[3] / 2);
      var fanImg = svg('image', { href: fanURL, x: fb[0], y: fb[1], width: fb[2], height: fb[3] }, Fi.svg);
      var fcx = fb[0] + fb[2] / 2, fcy = fb[1] + fb[3] / 2, fanAngle = 0, last = 0;

      function tap(c, r, t, at0) {
        var k = press(t, at0, 800);
        c.setAttribute('opacity', (0.16 * k).toFixed(3));
        var p = phase(t, at0, 1200);
        if (p < 0) { r.setAttribute('opacity', 0); return; }
        r.setAttribute('r', 99 * (1 + 0.25 * ease(p)));
        r.setAttribute('opacity', (0.7 * (1 - p)).toFixed(3));
      }

      return function (t) {
        // − 두 번 (24 → 22), + 두 번 (22 → 24): 누른 뒤 천천히 한 칸씩
        var v = keys(t, [[0, 24], [1600, 24], [2400, 23], [3400, 23], [4200, 22], [7000, 22], [7800, 23], [8800, 23], [9600, 24]]);
        var a = ang(v), kp = polar(CX, CY, R, a);
        tOr.setAttribute('d', arcPath(CX, CY, R, START, a));
        tGray.setAttribute('d', arcPath(CX, CY, R, a, START + SWEEP));
        tKnob.setAttribute('cx', kp[0]); tKnob.setAttribute('cy', kp[1]);
        tNum.textContent = Math.round(v);
        tap(minus, minusR, t, t >= 3200 ? 3200 : 1400);
        tap(plus, plusR, t, t >= 8600 ? 8600 : 6800);

        // 풍량 3 → 4 → 3단, 아이콘은 풍량만큼 돌아감
        var lv = keys(t, [[0, 3], [11200, 3], [12400, 4], [14800, 4], [16000, 3]]);
        var fx = 195 + 1410 * (lv - 1) / 4;
        fFill.setAttribute('width', fx - 195);
        fKnob.setAttribute('cx', fx);
        fStep.textContent = Math.round(lv) + '단';
        var dt = last ? Math.min(64, t - last) : 16; if (t < last) dt = 16; last = t;
        fanAngle = (fanAngle + dt * 0.03 * lv) % 360;
        fanImg.setAttribute('transform', 'rotate(' + fanAngle.toFixed(2) + ' ' + fcx + ' ' + fcy + ')');
      };
    }
  };

  /* ── 05 차량 상태 (imgImage1842, 1800×3600) ───────────── */
  var STATUS = {
    crops: ['914:7551', '914:7550'],
    CYCLE: 9000,
    scanMask: [100, 480, 1600, 680],   // 차체 그림 영역 (x, y, w, h)
    clean: function () {},
    build: function (at, _, maskURL) {
      // 차체 위 점검 포인트가 차례로 맥박
      var C = at(900, 700), Cs = C.svg;
      var SPOTS = [[494, 769], [1048, 800], [1373, 648]];
      var soft = blurFilter(C.defs, C.id + 's', 10);
      var spots = SPOTS.map(function (p) {
        return {
          glow: svg('circle', { cx: p[0], cy: p[1], r: 40, fill: '#ffae4d', opacity: 0, filter: soft }, Cs),
          ring: svg('circle', { cx: p[0], cy: p[1], r: 46, fill: 'none', stroke: ORANGE, 'stroke-width': 8, opacity: 0 }, Cs)
        };
      });
      // 차체 외곽선을 따라 훑고 지나가는 스캔 빛 (원본 그림을 마스크로 사용)
      var mask = svg('mask', { id: C.id + 'm', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 1800, height: 3600 }, C.defs);
      var sm = this.scanMask;
      svg('image', { href: maskURL, x: sm[0], y: sm[1], width: sm[2], height: sm[3] }, mask);
      var grad = svg('linearGradient', { id: C.id + 'g', x1: 0, y1: 0, x2: 1, y2: 0 }, C.defs);
      svg('stop', { offset: 0, 'stop-color': '#ffd9a8', 'stop-opacity': 0 }, grad);
      svg('stop', { offset: 0.5, 'stop-color': '#ffe9cc', 'stop-opacity': 0.9 }, grad);
      svg('stop', { offset: 1, 'stop-color': '#ffd9a8', 'stop-opacity': 0 }, grad);
      var scanG = svg('g', { mask: 'url(#' + C.id + 'm)' }, Cs);
      var scan = svg('rect', { x: 0, y: 480, width: 260, height: 700, fill: 'url(#' + C.id + 'g)' }, scanG);
      var check = svg('circle', { cx: 201, cy: 1296, r: 62, fill: ORANGE, opacity: 0, filter: blurFilter(C.defs, C.id + 'c', 16) }, at(201, 1296).svg);

      // 타이어 공기압 점검: 네 바퀴가 차례로 은은하게
      var Tl = at(900, 2500), Tls = Tl.svg;
      var TIRES = [[735, 2391], [1066, 2391], [735, 2660], [1065, 2660]];
      var tSoft = blurFilter(Tl.defs, Tl.id + 't', 12);
      var tires = TIRES.map(function (p) { return svg('rect', { x: p[0] - 30, y: p[1] - 56, width: 60, height: 112, rx: 22, fill: '#ffb04a', opacity: 0, filter: tSoft }, Tls); });

      return function (t) {
        spots.forEach(function (s, i) {
          var p = phase(t, 600 + i * 900, 1800);
          s.glow.setAttribute('opacity', (0.85 * press(t, 600 + i * 900, 1500)).toFixed(3));
          if (p < 0) { s.ring.setAttribute('opacity', 0); return; }
          s.ring.setAttribute('r', 40 + 46 * ease(p));
          s.ring.setAttribute('opacity', (0.9 * (1 - p)).toFixed(3));
        });
        var sp = phase(t, 3600, 3000);
        if (sp >= 0) { scan.setAttribute('x', 80 + 1500 * ease(sp) - 130); scanG.setAttribute('opacity', Math.sin(sp * Math.PI).toFixed(3)); }
        else scanG.setAttribute('opacity', 0);
        check.setAttribute('opacity', (0.35 * press(t, 6300, 1800)).toFixed(3));
        tires.forEach(function (r, i) { r.setAttribute('opacity', (0.85 * press(t, 3800 + i * 550, 1300)).toFixed(3)); });
      };
    }
  };

  /* ── 실행 ─────────────────────────────────────────────── */
  var PHONES = [
    { frame: '914:7523', def: HUD },
    { frame: '914:7503', def: REMOTE },
    { frame: '914:7534', def: CONTROL },
    { frame: '914:7559', def: CLIMATE },
    { frame: '914:7547', def: STATUS }
  ];

  function prepare(ph) {
    if (ph.ready) return ph.ready;
    var def = ph.def;
    var crops = def.crops.map(q).filter(Boolean);
    if (!crops.length) return (ph.ready = Promise.reject());
    var src = crops[0].querySelector('img').getAttribute('src');
    var extra = Promise.resolve(null), mask = Promise.resolve(null);
    if (def.fan) { // 회전할 아이콘을 원본에서 잘라 둠
      extra = loadImage(src).then(function (im) {
        var f = def.fan, c = document.createElement('canvas');
        c.width = f[2]; c.height = f[3];
        c.getContext('2d').drawImage(im, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
        return c.toDataURL('image/png');
      });
    }
    if (def.scanMask) { // 차체 외곽선만 남긴 흰색 마스크 (밝은 선일수록 진하게)
      mask = loadImage(src).then(function (im) {
        var m = def.scanMask, c = document.createElement('canvas');
        c.width = m[2]; c.height = m[3];
        var cx = c.getContext('2d');
        cx.drawImage(im, m[0], m[1], m[2], m[3], 0, 0, m[2], m[3]);
        var data = cx.getImageData(0, 0, m[2], m[3]), d = data.data;
        for (var i = 0; i < d.length; i += 4) {
          var lum = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
          d[i + 3] = Math.min(255, Math.max(0, (lum - 0.12) * 2.6) * d[i + 3]);
          d[i] = d[i + 1] = d[i + 2] = 255;
        }
        cx.putImageData(data, 0, 0);
        return c.toDataURL('image/png');
      });
    }
    ph.ready = Promise.all([extra, mask]).then(function (r) {
      return setupPhone({
        crops: def.crops,
        clean: def.clean.bind(def),
        build: function (at) { return def.build.call(def, at, r[0], r[1]); }
      });
    }).then(function (update) {
      ph.update = update;
      update(0, 0);
      return update;
    });
    return ph.ready;
  }

  var running = [], raf = 0;
  function loop(now) {
    running.forEach(function (ph) {
      if (!ph.t0) ph.t0 = now;
      var total = now - ph.t0;
      ph.update(total % ph.def.CYCLE, total);
    });
    raf = running.length ? requestAnimationFrame(loop) : 0;
  }
  function start(ph) {
    prepare(ph).then(function () {
      if (!entered || !ph.visible || running.indexOf(ph) >= 0) return;   // 등장 모션이 끝난 뒤에만
      ph.t0 = 0;
      running.push(ph);
      if (!raf) raf = requestAnimationFrame(loop);
    }, function () {});
  }
  function stop(ph) {
    var i = running.indexOf(ph);
    if (i >= 0) running.splice(i, 1);
    if (ph.update) ph.update(0, 0);
  }

  var items = PHONES.filter(function (ph) { return q(ph.frame); });
  if (!items.length || !('IntersectionObserver' in window)) return;

  /* ── 등장: 섹션이 화면에 들어오면 폰들이 오른쪽에서 왼쪽으로 「딴」 하고 미끄러져 들어온다 ──
     Figma 그룹은 display: contents라 통째로 옮길 수 없으므로, 그룹 안의 실제 상자들을 같은 거리만큼 함께 옮긴다
     (CSS translate 속성 → 원래 있던 transform과 겹치지 않음). 오른쪽 열부터 차례로, 마지막 폰이 자리 잡으면 화면 안 모션 시작.
     섹션이 화면에서 완전히 벗어나면 다시 숨겨 두었다가 다음에 들어올 때 처음부터. */
  var entered = false;
  var GROUPS = [['914:7531', '914:7546'], ['914:7522', '914:7557'], ['914:7502']];   // 오른쪽 열 → 왼쪽 열
  var SLIDE = 220, DUR = 1000, GAP = 140, EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
  function boxes(g) {
    var out = [];
    (function walk(el) {
      for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
        if (getComputedStyle(c).display === 'contents') walk(c); else out.push(c);
      }
    })(g);
    return out;
  }
  var waves = GROUPS.map(function (ids) {
    var els = [];
    ids.forEach(function (id) { var g = q(id); if (g) els = els.concat(boxes(g)); });
    return els;
  });
  function setHidden(instant) {
    waves.forEach(function (els) {
      els.forEach(function (el) {
        el.style.transition = instant ? 'none' : '';
        el.style.translate = SLIDE + 'px 0';
        el.style.opacity = '0';
      });
    });
  }
  var timers = [];
  function enter() {
    timers.forEach(clearTimeout); timers = [];
    waves.forEach(function (els, i) {
      els.forEach(function (el) {
        el.style.transition = 'translate ' + DUR + 'ms ' + EASE + ' ' + (i * GAP) + 'ms, opacity ' + (DUR * 0.6) + 'ms ease ' + (i * GAP) + 'ms';
        el.style.translate = '0 0';
        el.style.opacity = '';
      });
    });
    timers.push(setTimeout(function () {
      entered = true;
      items.forEach(function (ph) { if (ph.visible) start(ph); });
    }, (waves.length - 1) * GAP + DUR * 0.85));
  }
  function leave() {
    timers.forEach(clearTimeout); timers = [];
    entered = false;
    items.forEach(stop);
    setHidden(true);
  }
  setHidden(true);
  // 폰 5대 중 하나라도 30% 이상 보이면 등장, 5대 모두 화면 밖이면 초기화
  // (폰 프레임 자리는 움직이지 않는 기준 상자로 판단해야 하므로, 옮겨지는 상자 대신 각 폰의 원래 자리를 따로 잰다)
  var shown = false, ratio = {};
  var probes = items.map(function (ph) {
    var f = q(ph.frame), p = document.createElement('div');
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText = 'position:absolute;pointer-events:none;visibility:hidden;left:' + f.style.left + ';top:' + f.style.top +
      ';width:' + f.style.width + ';height:' + f.style.height;
    f.parentNode.insertBefore(p, f);
    p.dataset.phone = ph.frame;
    return p;
  });
  var watch = new IntersectionObserver(function (es) {
    es.forEach(function (e) { ratio[e.target.dataset.phone] = e.isIntersecting ? e.intersectionRatio : 0; });
    var any = false, max = 0;
    for (var k in ratio) { if (ratio[k] > 0) any = true; if (ratio[k] > max) max = ratio[k]; }
    if (!shown && max >= 0.3) { shown = true; requestAnimationFrame(enter); }
    else if (shown && !any) { shown = false; leave(); }
  }, { threshold: [0, 0.3] });
  probes.forEach(function (p) { watch.observe(p); });
  // 가까워지면 미리 준비
  var near = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      items.forEach(function (ph) { if (q(ph.frame) === e.target) prepare(ph).catch(function () {}); });
    });
  }, { rootMargin: '100% 0px' });
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      items.forEach(function (ph) {
        if (q(ph.frame) !== e.target) return;
        ph.visible = e.isIntersecting;
        if (e.isIntersecting) start(ph); else stop(ph);
      });
    });
  }, { rootMargin: '-20% 0px -20% 0px', threshold: 0 }); // 화면 가운데 60% 구간에 들어오면 시작
  items.forEach(function (ph) { near.observe(q(ph.frame)); seen.observe(q(ph.frame)); });
})();
