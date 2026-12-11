/* 07 Pre-Drive — 센터 디스플레이 · 경로 설정
   「경로 저장」 버튼이 눌리고 → 경로에 빛이 한 번 지나간 뒤 → 「현재 위치」 표시가 경유지 1 · 2를 거쳐
   OASIS까지 천천히 이동한다. 지나온 길은 뒤에서 줄어든다(위 Device 지도와 같은 방식).
   나침반(지도 왼쪽 위 장미 · 오른쪽 N 버튼)은 진행 방향에 맞춰 천천히 돈다.

   원본 레이어(경로 SVG · 표시 · 라벨 · 버튼)는 Figma 그대로 두고 transform / opacity 만 바꾼다.
   경로선만 같은 모양의 SVG로 다시 그려(잘라내기 위해) 원본 경로 이미지는 숨긴다. */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function q(id) { return document.querySelector('[data-node-id="' + id + '"]'); }
  var map = q('914:6775'), routeBox = q('914:6819'), glowBox = q('914:6818');
  var marker = q('914:6820'), label = q('914:6840');
  var btn = q('914:6872'), north = q('914:6854');
  var mapImgBox = q('914:6776'), mapImg = mapImgBox && mapImgBox.querySelector('img');
  if (!map || !routeBox || !glowBox || !marker || !btn) return;

  var NS = 'http://www.w3.org/2000/svg';
  // Figma 경로 (imgSelectedExpeditionRoute.svg) — 674×309 상자 안 (123.0, 40.23) 위치
  var D = 'M0 226.765C21 226.765 26 203.765 49 194.765C68 189.765 75 188.765 84 169.765C96 136.765 103 147.765 122 139.765' +
    'C143 130.765 151 124.765 164 131.765C184 141.765 193 139.765 211 129.765C235 112.765 246 125.765 263 104.765' +
    'C284 86.7649 294 77.7649 302 60.7649C314 35.7649 330 27.7649 348 16.7649L367 0.764912';
  var OX = 674 * 0.1825, OY = 309 * 0.1302;
  var BOX_X = -1.2, BOX_Y = -1.2;            // 경로 상자의 지도 프레임 안 위치
  var WAYPOINTS = ['914:6824', '914:6828', '914:6832'].map(q).filter(Boolean); // 경유지 1, 2, OASIS
  var OTHER_LABELS = ['914:6841', '914:6842', '914:6843', '914:6844'].map(q).filter(Boolean);

  // 지도 이미지(imgImage72.webp 1983×793) 속 나침반 장미
  var ROSE = { cx: 202, cy: 202, R: 158 };
  var IMG_W = 1983, IMG_H = 793;

  var built = false, svg, pGlow, pCore, pSweep, LEN, stops = [], roseFg = null;
  var mx0, my0;   // 표시 원래 중심(경로 상자 좌표)

  function el(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(t) { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function center(n) { // 지도 프레임 기준 중심 → 경로 상자 좌표
    return { x: n.offsetLeft + n.offsetWidth / 2 - BOX_X, y: n.offsetTop + n.offsetHeight / 2 - BOX_Y };
  }

  // ── 나침반 장미 분리 (route-nav.js 와 같은 방식: 바탕은 가장자리 색으로 메우고, 그림만 떼어 돌린다)
  function buildRose() {
    if (!mapImg || !mapImg.naturalWidth) return;
    var R = ROSE.R, S = Math.ceil(R * 2 + 4), x0 = Math.round(ROSE.cx - S / 2), y0 = Math.round(ROSE.cy - S / 2);
    var c = document.createElement('canvas'); c.width = IMG_W; c.height = IMG_H;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(mapImg, 0, 0, IMG_W, IMG_H);
    var img;
    try { img = g.getImageData(x0, y0, S, S); } catch (e) { return; }
    var O = img.data, cx = ROSE.cx - x0, cy = ROSE.cy - y0;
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
    function ringAt(t) {
      var f = ((t + Math.PI) / (2 * Math.PI)) * BINS - 0.5, out = [0, 0, 0], ws = 0;
      for (var o = -4; o <= 4; o++) {
        var j = ((Math.floor(f) + o) % BINS + BINS) % BINS, w = 5 - Math.abs(o);
        out[0] += ring[j][0] * w; out[1] += ring[j][1] * w; out[2] += ring[j][2] * w; ws += w;
      }
      return [out[0] / ws, out[1] / ws, out[2] / ws];
    }
    var base = new Uint8ClampedArray(O), fg = new Uint8ClampedArray(S * S * 4);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var rr = Math.hypot(x - cx, y - cy);
      if (rr >= R) continue;
      i = (y * S + x) * 4;
      var e = ringAt(Math.atan2(y - cy, x - cx)), t2 = Math.pow(rr / R, 2);
      var B = [mean[0] + (e[0] - mean[0]) * t2, mean[1] + (e[1] - mean[1]) * t2, mean[2] + (e[2] - mean[2]) * t2];
      base[i] = B[0]; base[i + 1] = B[1]; base[i + 2] = B[2];
      var diff = Math.max(Math.abs(O[i] - B[0]), Math.abs(O[i + 1] - B[1]), Math.abs(O[i + 2] - B[2]));
      var a = Math.min(1, diff / 22) * Math.min(1, (R - rr) / 8);
      if (a < 0.02) continue;
      for (var ch = 0; ch < 3; ch++) fg[i + ch] = (O[i + ch] - (1 - a) * B[ch]) / a;
      fg[i + 3] = a * 255;
    }
    function url(buf) { var cc = document.createElement('canvas'); cc.width = S; cc.height = S; cc.getContext('2d').putImageData(new ImageData(buf, S, S), 0, 0); return cc.toDataURL('image/png'); }
    // 지도 이미지와 같은 맞춤(object-fit: cover)·투명도로 위에 얹는다
    var s = el('svg', { viewBox: '0 0 ' + IMG_W + ' ' + IMG_H, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
    s.setAttribute('class', 'pd-rose');
    s.style.opacity = getComputedStyle(mapImg).opacity;
    s.appendChild(el('image', { href: url(base), x: x0, y: y0, width: S, height: S }));
    roseFg = el('image', { href: url(fg), x: x0, y: y0, width: S, height: S });
    s.appendChild(roseFg);
    mapImgBox.appendChild(s);
  }

  function build() {
    if (built) return;
    built = true;
    svg = el('svg', { viewBox: '0 0 674 309', 'aria-hidden': 'true' });
    svg.setAttribute('class', 'pd-route');
    svg.innerHTML =
      '<defs><filter id="pdGlow" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="4"/>' +
      '<feColorMatrix values="0 0 0 0 1  0 0 0 0 0.345  0 0 0 0 0  0 0 0 1 0"/>' +
      '<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<filter id="pdSweep" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>' +
      '<g transform="translate(' + OX + ' ' + OY + ')">' +
      '<path class="pd-glow" d="' + D + '"/><path class="pd-core" d="' + D + '"/><path class="pd-sweep" d="' + D + '"/></g>';
    routeBox.appendChild(svg);
    pGlow = svg.querySelector('.pd-glow'); pCore = svg.querySelector('.pd-core'); pSweep = svg.querySelector('.pd-sweep');
    LEN = pCore.getTotalLength();
    glowBox.style.visibility = 'hidden';
    routeBox.firstElementChild.style.visibility = 'hidden';

    var c0 = center(marker); mx0 = c0.x; my0 = c0.y;
    // 경유지마다 경로 위 가장 가까운 지점(길이)을 찾아 정차 위치로
    stops = WAYPOINTS.map(function (w) {
      var c = center(w), best = 0, bd = 1e9;
      for (var l = 0; l <= LEN; l += 0.5) {
        var p = pCore.getPointAtLength(l), dd = Math.hypot(p.x + OX - c.x, p.y + OY - c.y);
        if (dd < bd) { bd = dd; best = l; }
      }
      return { el: w, at: best };
    });
    stops[stops.length - 1].at = LEN;   // 마지막은 OASIS(경로 끝)
    [marker, label].concat(WAYPOINTS).forEach(function (n) { n.style.willChange = 'transform, opacity'; });
    WAYPOINTS.forEach(function (w) { w.style.transformOrigin = '50% 50%'; });
    btn.style.transformOrigin = '50% 50%';
    if (north) north.style.transformOrigin = '6.5px 11.5px';   // N 링(39px) 중심
    buildRose();
    // 버튼 눌림 효과 레이어
    flash = document.createElement('div'); flash.className = 'pd-flash'; btn.appendChild(flash);
    ripple = document.createElement('div'); ripple.className = 'pd-ripple'; btn.appendChild(ripple);
  }
  var flash, ripple, btnOff, btnText, btnGlow;
  // 누르기 전: 옆 버튼(귀환 경로 설정)과 같은 어두운 바탕 → 눌리면 원래 주황으로 (페이지 로드 때 바로 적용)
  btnText = q('914:6873');
  btnOff = document.createElement('div'); btnOff.className = 'pd-btn-off';
  btn.insertBefore(btnOff, btnText);
  btnGlow = btnText && btnText.nextElementSibling;
  function setBtn(on) {
    btnOff.style.opacity = (1 - on).toFixed(3);
    btn.style.borderColor = mix([100, 61, 33], [255, 174, 100], on);
    if (btnText) { btnText.style.color = mix([246, 240, 231], [22, 13, 5], on); btnText.style.fontWeight = on > 0.5 ? 700 : 500; }
    if (btnGlow) btnGlow.style.opacity = on.toFixed(3);
  }
  function mix(a, b, t) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }).join(',') + ')'; }

  // ── 타임라인
  var IDLE = 1200, PRESS = 520, SWEEP = 1500, GAP = 500, WAIT = 900;
  var SPEED = 0.034;                 // 경로 길이/ms (약 16초에 끝까지)
  var ARRIVE = 2600, BACK = 900;
  var plan = null, CYCLE = 0;
  function makePlan() {
    var t = IDLE + PRESS + SWEEP + GAP, segs = [], from = 0;
    stops.forEach(function (s, n) {
      var dur = (s.at - from) / SPEED;
      segs.push({ t0: t, t1: t + dur, from: from, to: s.at, stop: s });
      t += dur + (n < stops.length - 1 ? WAIT : 0);
      from = s.at;
    });
    plan = { driveStart: IDLE + PRESS + SWEEP + GAP, segs: segs, arrive: t };
    CYCLE = t + ARRIVE + BACK;
  }
  function headAt(t) { // 지나온 길이
    if (t < plan.driveStart) return 0;
    for (var i = 0; i < plan.segs.length; i++) {
      var s = plan.segs[i];
      if (t < s.t0) return s.from;
      if (t <= s.t1) return s.from + (s.to - s.from) * ease((t - s.t0) / (s.t1 - s.t0));
    }
    return LEN;
  }

  var HEAD0 = null, rot = 0;
  function heading(h) {
    var a = pCore.getPointAtLength(Math.max(0, h - 10)), b = pCore.getPointAtLength(Math.min(LEN, h + 10));
    return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  }

  function render(t, instant) {
    var head = headAt(t), fadeOut = 0, back = 0;
    var tA = t - plan.arrive;
    if (tA > 0) fadeOut = clamp((tA - 500) / 700);          // 도착 후 표시 사라짐
    if (t > CYCLE - BACK) back = clamp((t - (CYCLE - BACK)) / BACK);

    // 경로: 지나온 부분 잘라내기 → 마지막에 처음 상태로 다시 나타남
    var lineHead = back > 0 ? 0 : head, lineVis = back > 0 ? ease(back) : 1;
    var rest = Math.max(0, LEN - lineHead);
    [pGlow, pCore].forEach(function (p) {
      p.style.strokeDasharray = rest.toFixed(2) + ' ' + (LEN + 10).toFixed(2);
      p.style.strokeDashoffset = (-lineHead).toFixed(2);
      p.style.opacity = lineVis;
    });
    // 저장 피드백: 짧은 빛이 경로를 따라 한 번 지나감
    var ts = (t - IDLE - PRESS) / SWEEP;
    if (ts > 0 && ts < 1) {
      var e = ease(ts), sl = 46, pos = -sl + (LEN + sl) * e;
      pSweep.style.strokeDasharray = sl + ' ' + (LEN * 2);
      pSweep.style.strokeDashoffset = (-pos).toFixed(2);
      pSweep.style.opacity = Math.sin(Math.PI * ts);
    } else pSweep.style.opacity = 0;

    // 현재 위치 표시 + 라벨
    var pHead = back > 0 ? 0 : head;
    var pt = pCore.getPointAtLength(pHead);
    var dx = pt.x + OX - mx0, dy = pt.y + OY - my0;
    var vis = back > 0 ? ease(back) : 1 - fadeOut;
    marker.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)';
    marker.style.opacity = vis;
    if (label) {
      label.style.transform = marker.style.transform;
      // 다른 라벨과 겹치지 않게: 가까워지면 잠시 숨김
      var lx = label.offsetLeft + dx + label.offsetWidth / 2, ly = label.offsetTop + dy + label.offsetHeight / 2, near = 1;
      OTHER_LABELS.concat(WAYPOINTS).forEach(function (o) {
        var ox = o.offsetLeft + o.offsetWidth / 2, oy = o.offsetTop + o.offsetHeight / 2;
        var gx = Math.abs(lx - ox) - (label.offsetWidth + o.offsetWidth) / 2, gy = Math.abs(ly - oy) - (label.offsetHeight + o.offsetHeight) / 2;
        near = Math.min(near, clamp((Math.max(gx, gy) - 10) / 28));
      });
      var moving = pHead > 0.5 ? 1 : 0;
      label.style.opacity = vis * (moving ? near : 1);
    }

    // 경유지 도착 펄스
    stops.forEach(function (s, n) {
      var seg = plan.segs[n], k = t - seg.t1, sc = 1, glow = 0;
      if (k > 0) {
        var dur = n === stops.length - 1 ? 2200 : 900;
        if (k < dur) { var p = k / dur; sc = 1 + 0.22 * Math.sin(Math.PI * Math.min(1, p * (n === stops.length - 1 ? 2 : 1))); glow = Math.sin(Math.PI * p); }
      }
      if (back > 0) { sc = 1; glow = 0; }
      s.el.style.transform = sc === 1 ? '' : 'scale(' + sc.toFixed(3) + ')';
      s.el.style.filter = glow > 0.01 ? 'brightness(' + (1 + 0.5 * glow).toFixed(2) + ')' : '';
    });

    // 버튼 눌림
    var tp = t - IDLE, bs = 1, fl = 0, rp = -1;
    if (tp > 0 && tp < PRESS + 700) {
      bs = tp < 160 ? 1 - 0.045 * ease(tp / 160) : 1 - 0.045 * (1 - ease((tp - 160) / 360));
      fl = tp < 160 ? ease(tp / 160) : 1 - ease((tp - 160) / 500);
      rp = clamp((tp - 120) / 900);
    }
    btn.style.transform = bs === 1 ? '' : 'scale(' + bs.toFixed(4) + ')';
    flash.style.opacity = (0.32 * fl).toFixed(3);
    ripple.style.opacity = rp < 0 || rp >= 1 ? 0 : (0.55 * (1 - rp)).toFixed(3);
    ripple.style.transform = 'translate(-50%,-50%) scale(' + (0.2 + 1.3 * ease(rp < 0 ? 0 : rp)).toFixed(3) + ')';
    // 색: 눌리는 순간 켜지고, 처음 상태로 돌아갈 때 다시 꺼짐
    var on = back > 0 ? 1 - ease(back) : ease((tp - 90) / 420);
    setBtn(on);

    // 나침반: 진행 방향 따라 천천히
    var hd = heading(pHead);
    if (HEAD0 == null) HEAD0 = heading(0);
    var target = back > 0 || pHead === 0 ? 0 : -(hd - HEAD0);
    var diff = ((target - rot + 540) % 360) - 180;
    rot += diff * (instant ? 1 : 0.035);
    if (roseFg) roseFg.setAttribute('transform', 'rotate(' + rot.toFixed(2) + ' ' + ROSE.cx + ' ' + ROSE.cy + ')');
    if (north) north.style.transform = Math.abs(rot) < 0.01 ? '' : 'rotate(' + rot.toFixed(2) + 'deg)';
  }

  setBtn(0);
  var raf = 0, t0 = 0, running = false;
  function frame(now) {
    if (!t0) t0 = now;
    render((now - t0) % CYCLE);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running) return;
    build(); if (!plan) makePlan();
    running = true; t0 = 0; raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false; cancelAnimationFrame(raf);
    if (built && plan) render(0, true);
  }
  function whenImg(fn) { if (!mapImg || (mapImg.complete && mapImg.naturalWidth)) fn(); else mapImg.addEventListener('load', fn, { once: true }); }

  if (!('IntersectionObserver' in window)) { whenImg(start); return; }
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting && mapImg) mapImg.loading = 'eager'; });
  }, { rootMargin: '100% 0px' }).observe(map);
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.isIntersecting ? whenImg(start) : stop(); });
  }, { rootMargin: '-20% 0px -20% 0px', threshold: 0 }).observe(map);
})();
