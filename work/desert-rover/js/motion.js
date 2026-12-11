/* DESERT ROVER — 섹션별 모션 진입점
   01 인트로: 첫 화면 이미지(또는 영상)가 준비되면 검정에서 서서히 페이드인 */
(function () {
  var body = document.body;
  var intro = document.querySelector('[data-node-id="914:6640"] img');
  var done = false;
  function reveal() {
    if (done) return;
    done = true;
    requestAnimationFrame(function () { body.classList.add('is-loaded'); });
  }
  if (!intro || intro.complete) reveal();
  else {
    intro.addEventListener('load', reveal);
    intro.addEventListener('error', reveal);
  }
  setTimeout(reveal, 2500); // 안전장치
})();

/* 04 Icon: 큰 박스 두 개(914:6718 흰색 / 914:6719 주황)에 아래 8개 아이콘을 2초 간격으로 순환.
   아이콘 섹션이 화면에 들어오면 시작하고, 벗어나면 멈춘다.
   크기·위치·선 굵기는 Figma의 큰 「차량」 아이콘과 동일 (아래 작은 아이콘과 같은 비율로 431px 프레임에 배치). */
(function () {
  var FRAME = 431;                        // 큰 아이콘 프레임
  var TOOL = FRAME * (90.294 / 95.047);   // Tool glyph 계열 (지도·차량·위치·기록·설정) = 409.45
  var METRIC = FRAME * (92.886 / 95.047); // Metric icon 계열 (귀환·주행 가능·도착 시간)
  var ICONS = [
    { key: 'map', size: TOOL }, { key: 'car', size: TOOL }, { key: 'pin', size: TOOL }, { key: 'log', size: TOOL },
    { key: 'settings', size: TOOL }, { key: 'return', size: METRIC }, { key: 'fuel', size: METRIC }, { key: 'clock', size: METRIC }
  ];
  var INTERVAL = 2000;

  var targets = [
    { glyph: document.querySelector('[data-node-id="I914:6718;555:312"]'), tone: 'light' },
    { glyph: document.querySelector('[data-node-id="I914:6719;555:312"]'), tone: 'orange' }
  ].filter(function (t) { return t.glyph; });
  var section = document.querySelector('[data-node-id="914:6716"]');
  if (!targets.length || !section) return;

  // 미리 불러오기
  ICONS.forEach(function (ic) {
    ['light', 'orange'].forEach(function (tone) { new Image().src = '../../desert-rover/assets/icons/' + ic.key + '-' + tone + '.svg'; });
  });
  targets.forEach(function (t) { t.img = t.glyph.querySelector('img'); });

  var index = -1, timer = null;

  function show(i) {
    var ic = ICONS[i];
    // 페이드 없이 즉시 교체
    targets.forEach(function (t) {
      t.glyph.style.width = t.glyph.style.height = ic.size + 'px';
      t.img.src = '../../desert-rover/assets/icons/' + ic.key + '-' + t.tone + '.svg';
    });
  }
  function tick() {
    index = (index + 1) % ICONS.length;
    show(index);
  }
  function start() {
    if (timer) return;
    tick();                       // 들어오는 순간 첫 아이콘(지도)부터
    timer = setInterval(tick, INTERVAL);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
  }

  if (!('IntersectionObserver' in window)) { start(); return; }
  new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { e.isIntersecting ? start() : stop(); });
  }, { threshold: 0.5 }).observe(section);
})();

/* 03 문제 정의 텍스트 (비포장 도로 · 급변화 하는 지형 · 다양한 위험요소 · 일반 디스플레이의 정보 부족)
   처음엔 어둡게 있다가, 항목이 화면에 들어오면 제목·설명이 함께 천천히 밝아지고 계속 밝게 유지된다.
   위로 다시 올라가 항목이 화면 아래로 사라지면 어둡게 돌아가, 다시 내려올 때 새로 밝아진다.
   [제목, 화살표 2개, 설명] — 위치·크기는 건드리지 않고 opacity만 바꾼다. */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var GROUPS = [
    ['914:6727', '914:6728', '914:6729', '914:6730'],
    ['914:6734', '914:6735', '914:6736', '914:6737'],
    ['914:6751', '914:6746', '914:6749', '914:6752'],
    ['914:6741', '914:6742', '914:6743', '914:6744']
  ];
  var LIT_AT = 0.72;   // 제목이 화면 위에서 72% 지점보다 위로 올라오면 밝아짐
  function q(id) { return document.querySelector('[data-node-id="' + id + '"]'); }
  var groups = GROUPS.map(function (ids) { return ids.map(q).filter(Boolean); }).filter(function (g) { return g.length; });
  groups.forEach(function (g) { g.forEach(function (el) { el.classList.add('tx-reveal'); }); });

  function check() {
    ticking = false;
    var vh = window.innerHeight;
    groups.forEach(function (g) {
      var top = g[0].getBoundingClientRect().top, lit = g[0].classList.contains('is-lit');
      if (!lit && top < vh * LIT_AT) g.forEach(function (el) { el.classList.add('is-lit'); });          // 들어옴(지나쳐 내려간 경우 포함)
      else if (lit && top > vh) g.forEach(function (el) { el.classList.remove('is-lit'); });            // 다시 화면 아래로 → 초기화
    });
  }
  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(check); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  check();
})();

/* 푸터 TOP 버튼: 오른쪽 아래 반투명 동그라미. 누르면 맨 위로 부드럽게 올라간다.
   아트보드 좌표(1920 기준) 안에 두어 화면 폭에 맞춰 함께 스케일된다.
   올라가는 중 사용자가 휠·터치·키로 스크롤하면 바로 멈추고 사용자에게 맡긴다. */
(function () {
  var board = document.querySelector('.artboard');
  if (!board) return;
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.textContent = 'TOP';
  btn.setAttribute('aria-label', '맨 위로');
  board.appendChild(btn);

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = 0;
  function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }   // easeInOutCubic
  function cancel() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.removeEventListener(ev, cancel); });
  }
  btn.addEventListener('click', function () {
    var from = window.pageYOffset || document.documentElement.scrollTop;
    if (reduce || from <= 0) { window.scrollTo(0, 0); return; }
    cancel();
    var dur = Math.min(2200, Math.max(900, from / window.innerHeight * 90));   // 긴 페이지도 너무 길지 않게
    var t0 = 0;
    function step(now) {
      if (!t0) t0 = now;
      var p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, Math.round(from * (1 - ease(p))));
      if (p < 1) raf = requestAnimationFrame(step); else cancel();
    }
    ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, cancel, { passive: true }); });
    raf = requestAnimationFrame(step);
  });
})();

/* 03 Design Concept: 손전등 등장 (지도 914:6660 · 제목 914:6662 · 설명 914:6663)
   처음엔 지도와 글자가 어둠에 잠겨 있다가, 프레임이 화면에 들어오면 손전등이 「딸깍」 깜빡이며 켜지고
   빛이 지도 위를 왼쪽 나침반 → 오른쪽 지도 → 가운데 글자 순으로 훑은 뒤, 넓게 퍼지며 원래 디자인이 드러난다.
   어둠 레이어는 설명 문단 바로 뒤에 넣어 아래 주황 빛줄기(914:6673)는 덮지 않는다.
   프레임이 화면에서 완전히 벗어나면 다시 어두워지고, 다음에 들어올 때 처음부터. */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var map = document.querySelector('[data-node-id="914:6660"]');
  var desc = document.querySelector('[data-node-id="914:6663"]');
  if (!map || !desc) return;

  var dark = document.createElement('div'), warm = document.createElement('div');
  var box = 'position:absolute;pointer-events:none;left:0;width:1920px;top:' + map.style.top + ';height:' + map.style.height + ';';
  dark.style.cssText = box + 'background:#050403;';
  warm.style.cssText = box + 'mix-blend-mode:screen;opacity:0;';
  dark.setAttribute('aria-hidden', 'true'); warm.setAttribute('aria-hidden', 'true');
  desc.parentNode.insertBefore(warm, desc.nextSibling);
  desc.parentNode.insertBefore(dark, desc.nextSibling);

  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function keys(t, k) {   // [[ms, 값], ...] 부드럽게 보간
    if (t <= k[0][0]) return k[0][1];
    for (var i = 1; i < k.length; i++) if (t < k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
    return k[k.length - 1][1];
  }
  // 손전등 켜짐 깜빡임 (밝기 0~1)
  var FLICK = [[0, 0], [160, 0], [200, 0.55], [260, 0.08], [320, 0.75], [370, 0.25], [430, 0.9], [620, 1]];
  // 빛의 위치(% 단위)와 크기(px): 왼쪽 나침반 → 오른쪽 지도 → 가운데 → 넓게 퍼짐
  var X = [[0, 14], [500, 14], [1500, 80], [2350, 50]];
  var Y = [[0, 30], [500, 30], [1100, 58], [1500, 42], [2350, 46]];
  var RAD = [[0, 230], [1500, 300], [2350, 380], [3400, 1500]];
  var END = 3400;
  // 아래 주황 빛줄기: 어둠 속에선 희미하게 남아 있다가, 손전등이 켜질 때 살짝 반응하고 빛이 퍼질 때 함께 원래 밝기로
  var line = document.querySelector('[data-node-id="914:6673"]');
  var LINE = [[0, 0.12], [200, 0.12], [430, 0.2], [1900, 0.28], [3300, 1]];

  function paint(t) {
    if (line) line.style.opacity = t >= END ? '' : keys(t, LINE).toFixed(3);
    var b = keys(t, FLICK), x = keys(t, X), y = keys(t, Y), r = keys(t, RAD);
    var inner = (1 - b).toFixed(3), mid = (1 - b * 0.8).toFixed(3);
    var g = 'radial-gradient(ellipse ' + r.toFixed(0) + 'px ' + (r * 0.78).toFixed(0) + 'px at ' + x.toFixed(2) + '% ' + y.toFixed(2) + '%, ' +
      'rgba(0,0,0,' + inner + ') 0%, rgba(0,0,0,' + inner + ') 30%, rgba(0,0,0,' + mid + ') 62%, #000 100%)';
    dark.style.webkitMaskImage = g; dark.style.maskImage = g;
    dark.style.opacity = t >= END ? 0 : (0.93 * (1 - ease((t - (END - 500)) / 500))).toFixed(3);
    warm.style.background = 'radial-gradient(circle ' + (r * 0.9).toFixed(0) + 'px at ' + x.toFixed(2) + '% ' + y.toFixed(2) + '%, rgba(255,170,90,0.16), rgba(255,140,60,0) 70%)';
    warm.style.opacity = (b * (1 - ease((t - 2300) / 1100))).toFixed(3);
  }

  var raf = 0, t0 = 0;
  function frame(now) {
    if (!t0) t0 = now;
    var t = now - t0;
    paint(t);
    raf = t < END ? requestAnimationFrame(frame) : 0;
  }
  function play() { if (raf) cancelAnimationFrame(raf); t0 = 0; raf = requestAnimationFrame(frame); }
  function reset() { if (raf) cancelAnimationFrame(raf); raf = 0; paint(0); }
  reset();

  if (!('IntersectionObserver' in window)) { paint(END); return; }
  var shown = false;
  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!shown && e.intersectionRatio >= 0.5) { shown = true; play(); }
      else if (shown && !e.isIntersecting) { shown = false; reset(); }
    });
  }, { threshold: [0, 0.5] }).observe(dark);
})();

/* 큰 타이틀: 프레임이 화면에 들어오면 작은 라벨과 큰 「DESERT ROVER」가 함께 아래에서 위로 부드럽게 떠오름.
   - 05 Device: 914:6722 「Device」 + 914:6721
   - 09 HUD & MOBAIL: 914:7593 「HUD & MOBAIL」 + 914:7592
   원래 transform(가운데 정렬 translate)과 겹치지 않도록 CSS translate 속성을 쓴다. 화면에서 완전히 벗어나면 다시 내려가 대기. */
[['914:6722', '914:6721'], ['914:7593', '914:7592']].forEach(function (ids) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var els = ids.map(function (id) { return document.querySelector('[data-node-id="' + id + '"]'); }).filter(Boolean);
  if (els.length < 2 || !('IntersectionObserver' in window)) return;
  var RISE = 90, DUR = 1100, GAP = 0, EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  function hide() {
    els.forEach(function (el) { el.style.transition = 'none'; el.style.translate = '0 ' + RISE + 'px'; el.style.opacity = '0'; });
  }
  function show() {
    els.forEach(function (el, i) {
      el.style.transition = 'translate ' + DUR + 'ms ' + EASE + ' ' + (i * GAP) + 'ms, opacity ' + (DUR * 0.7) + 'ms ease ' + (i * GAP) + 'ms';
      el.style.translate = '0 0';
      el.style.opacity = '';
    });
  }
  hide();
  var shown = false, title = els[1];
  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!shown && e.intersectionRatio >= 0.4) { shown = true; requestAnimationFrame(show); }
      else if (shown && !e.isIntersecting) { shown = false; hide(); }
    });
  }, { threshold: [0, 0.4] }).observe(title);
});

/* 공통 페이드업 (2026-12-09): 큰 모션이 없는 설명 글·정적 섹션을 아주 은은하게 아래에서 떠오르게.
   그룹마다 첫 요소가 화면 아래쪽 88% 선을 넘으면 그룹 안 요소들이 80ms 간격으로 28px 올라오며 나타남.
   이미 다른 모션이 있는 요소(문제 정의 카드, Design Concept, 큰 타이틀, 모바일 화면, HUD 영상 등)는 제외.
   화면 아래로 다시 내려가 사라졌을 때만 숨김 상태로 되돌려, 위로 스크롤해 지나칠 때는 다시 깜빡이지 않음.
   원래 transform과 겹치지 않도록 CSS translate 속성을 쓴다. */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;
  var GROUPS = [
    ['914:6643', '914:6644'],                                   // 개요 DESERT ROVER
    ['914:6645', '914:6646'],                                   // Background
    ['914:6702', '914:6703', '914:6653'],                       // Solution
    ['914:6647', '914:6648'],                                   // Experiencing the real desert
    ['914:6671', '914:6704', '914:6707', '914:6705', '914:6708', '914:6706', '914:6709'], // Color
    ['914:6672', '914:6665', '914:6666', '914:6710', '914:6711'],                         // Typography
    ['914:6674', '914:6651'],                                   // Logo
    ['914:6675'],                                               // Icon 제목
    ['914:6690', '914:6693', '914:6696', '914:6699'],           // 아이콘 이름 윗줄
    ['914:6678', '914:6681', '914:6684', '914:6687'],           // 아이콘 이름 아랫줄
    ['914:6649', '914:6650'],                                   // Main Device
    ['914:6754', '914:6756'],                                   // Pre-Drive
    ['914:6757', '914:6758'],                                   // Hazard Alert
    ['914:6759', '914:6760'],                                   // Waypoint Exploration
    ['914:7513', '914:7514'],                                   // Main HUD
    ['914:7515', '914:7516'],                                   // Adaptive HUD
    ['914:7517', '914:7518'],                                   // Safety Assist
    ['914:7500', '914:7501'],                                   // Beyond the Vehicle — Mobile
    ['914:7598', '914:7599'],                                   // 푸터 DESERT ROVER
    ['914:7601', '914:7602', '914:7604', '914:7605', '914:7607', '914:7608', '914:7610', '914:7611'] // 크레딧
  ];
  var RISE = 28, DUR = 800, GAP = 80, EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  function q(id) { return document.querySelector('[data-node-id="' + id + '"]'); }
  function hide(els) {
    els.forEach(function (el) { el.style.transition = 'none'; el.style.translate = '0 ' + RISE + 'px'; el.style.opacity = '0'; });
  }
  function show(els) {
    els.forEach(function (el, i) {
      var d = (i * GAP) + 'ms';
      el.style.transition = 'translate ' + DUR + 'ms ' + EASE + ' ' + d + ', opacity ' + Math.round(DUR * 0.8) + 'ms ease ' + d;
      el.style.translate = '0 0';
      el.style.opacity = '';
    });
  }
  var byTarget = new Map();
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var g = byTarget.get(e.target);
      if (!g) return;
      if (e.isIntersecting) {
        if (!g.shown) { g.shown = true; requestAnimationFrame(function () { show(g.els); }); }
      } else if (g.shown && e.boundingClientRect.top > 0) {   // 화면 아래쪽으로 벗어났을 때만 되돌림
        g.shown = false; hide(g.els);
      }
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0 });
  GROUPS.forEach(function (ids) {
    var els = ids.map(q).filter(Boolean);
    if (!els.length) return;
    hide(els);
    byTarget.set(els[0], { els: els, shown: false });
    io.observe(els[0]);
  });
  // 안전장치: 아주 빠르게 지나쳐 한 번도 화면에 걸리지 않은 채 위로 올라가 버린 글은 바로 보이게(숨은 채 남지 않도록)
  var pending = false;
  window.addEventListener('scroll', function () {
    if (pending) return;
    pending = true;
    setTimeout(function () {
      pending = false;
      byTarget.forEach(function (g, el) {
        if (!g.shown && el.getBoundingClientRect().bottom < 0) {
          g.shown = true;
          g.els.forEach(function (x) { x.style.transition = 'none'; x.style.translate = '0 0'; x.style.opacity = ''; });
        }
      });
    }, 200);
  }, { passive: true });
})();
