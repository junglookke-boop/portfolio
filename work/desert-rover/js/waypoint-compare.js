/* 09 Waypoint Exploration — 주행 중 조작 제한 → 확인 → 경유지 비교
   「주행 중에는 상세 탐색을 이용할 수 없습니다」 창이 약 2초 보인 뒤 「확인」이 눌리고,
   Figma의 「센터 디스플레이 · 경유지 비교」(884:6335) 화면으로 자연스럽게 넘어간다.
   비교 화면에서는 경유지 1 → 경유지 2 → 경유지 1 탭을 차례로 눌러 정보를 비교하고,
   「이 경로로 설정」 버튼이 누르라는 듯 깜빡인 뒤 눌린다. 그리고 처음 화면으로 돌아가 반복.

   상단 상태바 · 왼쪽 도구 · 아래 요약/탭은 두 화면이 같으므로 원본을 그대로 두고,
   가운데(지도 · 확대/축소 · 방위 · 비교 패널)만 Figma 값(584.758 × 367 기준)으로 다시 그려 겹친다.
   아래 반사(거울) 디스플레이도 같은 시간에 함께 바뀐다. */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var screens = Array.prototype.slice.call(document.querySelectorAll('[data-name="센터 디스플레이 · 주행 중 조작 제한"]'));
  if (!screens.length) return;
  var FW = 584.758;          // Figma 비교 화면 너비
  var IMG = '../../desert-rover/assets/images/';

  // 경유지 1 = Figma 그대로, 경유지 2 = Pre-Drive 의 「경유지 2 · 54 km · 1 hr 6 min」 정보로 구성
  var WP = [
    { name: 'CANYON VIEW', dist: '28 km · 42 min', desc: ['협곡 전망, 경관 체험', '사진 촬영 가능'], bg: 'url(' + IMG + 'wpc/canyon.png) center / cover no-repeat' },
    { name: 'SAND DUNES', dist: '54 km · 1 hr 6 min', desc: ['모래 언덕 지대, 일몰 감상', '사구 주행 체험 가능'], bg: 'url(' + IMG + 'img.webp) 95.16% 61.23% / 973.2% 1527.6% no-repeat' }  // 위험 감지 화면의 모래 지형 사진 부분
  ];
  var GRAD = 'linear-gradient(180deg, rgb(48,35,25) 0%, rgb(16,14,11) 42%, rgb(23,19,14) 80%, rgb(57,41,28) 100%)';
  var BTN_GRAD = 'linear-gradient(180deg, rgb(87,48,21) 0%, rgb(23,17,11) 23%, rgb(16,13,8) 80%, rgb(80,36,11) 100%)';
  var KR = "'Noto Sans KR','Pretendard',sans-serif";

  function markup() {
    function a(l, t, w, h, extra) { return 'position:absolute;left:' + l + 'px;top:' + t + 'px;' + (w != null ? 'width:' + w + 'px;' : '') + (h != null ? 'height:' + h + 'px;' : '') + (extra || ''); }
    function im(src, inset) { return '<div style="position:absolute;inset:' + inset + '"><img alt="" src="' + src + '" style="display:block;width:100%;height:100%;max-width:none"></div>'; }
    var txt = 'font-family:' + KR + ';color:#f0e7dc;white-space:nowrap;line-height:normal;margin:0;';
    return '' +
      '<div class="wpc-bd" style="' + a(54, 39.5, 524, 220, 'background:#030403') + '"></div>' +
      '<div class="wpc-c" style="position:absolute;inset:0;opacity:0">' +
      // 지도 (884:6358)
      '<div class="wpc-map" style="' + a(57.53, 42.6, 303.233, 213.688, 'background:#301505;border:.475px solid #5b3215;border-radius:4.749px;overflow:hidden') + '">' +
        '<div style="' + a(-0.48, -0.48, 303.233, 213.688, 'background:#210b00;opacity:.32') + '"></div>' +
        '<div style="' + a(-0.48, -0.48, 303.233, 213.688) + '"><div style="position:absolute;inset:0;opacity:.64;overflow:hidden">' +
          '<img alt="" src="' + IMG + 'imgImage72.webp" style="position:absolute;height:100.17%;left:0;top:-0.08%;width:176.51%;max-width:none"></div></div>' +
        '<div class="wpc-glow" style="' + a(-0.48, -0.48, 303.233, 213.688) + '">' + im(IMG + 'wpc/route-glow.svg', '-3.65% -2.57%') + '</div>' +
        '<div style="' + a(-0.48, -0.48, 303.233, 213.688) + '">' + im(IMG + 'wpc/route.png', '-0.37% -0.26%') + '</div>' +
        '<div style="' + a(38.87, 163.01, 46.129, 39.346) + '">' +
          '<div style="' + a(3.51, 6.78, 12.738, 12.738) + '">' + im(IMG + 'wpc/pt-glow.svg', '-38.46%') + '</div>' +
          '<div style="' + a(6.93, 10.21, 5.879, 5.879) + '">' + im(IMG + 'wpc/pt-core.svg', '0') + '</div>' +
          '<p style="' + a(-6.78, 21.97, 42.135, null, txt + 'font-size:9.309px') + '">현재 위치</p></div>' +
        '<div style="' + a(253.91, 142.66, 46.129, 39.346) + '">' +
          '<div style="' + a(-1.13, 2.04, 13.718, 13.718) + '">' + im(IMG + 'wpc/home-glow.svg', '-38.46%') + '</div>' +
          '<div style="' + a(2.56, 5.73, 6.331, 6.331) + '">' + im(IMG + 'wpc/home-core.svg', '0') + '</div>' +
          '<p style="' + a(-8.14, 18.39, 45.376, null, txt + 'font-size:10.025px') + '">귀환점</p></div>' +
        '<div class="wpc-wp" style="' + a(92.46, 81.61, 31.205, 39.346, 'transform-origin:15.6px 15.6px') + '">' + im(IMG + 'wpc/waypoint.svg', '-12.07% 0 0 -15.22%') + '</div>' +
        '<p style="' + a(91.78, 72.11, null, null, txt + 'font-size:8.14px;color:#e2cfba') + '">경유지</p>' +
        '<div style="' + a(189.47, 25.3, 46.129, 39.346) + '">' + im(IMG + 'wpc/dest.svg', '-12.07% 0 0 -10.29%') + '</div>' +
        '<div style="' + a(218.64, 15.81, null, null, 'display:flex;flex-direction:column') + '">' +
          '<p style="' + txt + "font-family:'Inter',sans-serif;font-weight:500;font-size:14.924px;color:#fff4e9\">CANYON</p>" +
          '<p style="' + txt + 'font-size:12.211px">24km · 예상</p></div>' +
      '</div>' +
      // 확대/축소 (884:6382)
      '<div style="' + a(369.19, 42.19, 36, 159, 'display:flex;flex-direction:column;gap:29px;align-items:center;justify-content:center;padding-top:13.567px;border-radius:4.749px;overflow:hidden;background-image:' + GRAD + ';box-shadow:inset 0 0 8.819px rgba(181,103,42,.4)') + '">' +
        '<img alt="" src="' + IMG + 'imgPlus1.svg" style="width:17.638px;height:17.638px;display:block">' +
        '<div style="width:23.743px;height:.678px;background:#573315"></div>' +
        '<img alt="" src="' + IMG + 'imgMinus1.svg" style="width:17.638px;height:17.638px;display:block"></div>' +
      // 방향 고정 (884:6388)
      '<div style="' + a(368.9, 206.19, 36.632, 50.2, 'border-radius:4.749px;overflow:hidden;background-image:' + GRAD) + "\">" +
        '<p style="' + a(16.32, 2.71, null, null, "margin:0;line-height:normal;font-family:'Inter',sans-serif;font-size:6.784px;color:#ff7900") + '">⌄</p>' +
        '<div style="' + a(6.78, 12.07, 23.065, 23.065, 'border:1.018px solid #ff7900;border-radius:11.532px;display:flex;align-items:center;justify-content:center') + "\"><p style=\"margin:0;line-height:normal;font-family:'Inter',sans-serif;font-size:14.246px;color:#ff7900\">N</p></div>" +
        '<p style="' + a(14.82, 36.49, null, null, "margin:0;line-height:normal;font-family:'Inter',sans-serif;font-size:6.954px;color:#e8c48d") + '">♦</p></div>' +
      // 경유지 비교 패널 (884:6421)
      '<div style="' + a(417.74, 42.6, 154.669, 213.688, 'border:.75px solid #684321;border-radius:3.749px;overflow:hidden;background-image:linear-gradient(180deg, rgb(48,32,19) 0%, rgb(23,17,11) 23%, rgb(16,13,8) 80%, rgb(37,27,16) 100%);box-shadow:inset 0 0 6.248px rgba(166,117,53,.2)') + '">' +
        '<div class="wpc-tab-hl" style="' + a(9.25, 5.5, 63.731, 19.994, 'border:1.25px solid #ff6a00;border-radius:3.749px;background-image:' + BTN_GRAD + ';box-shadow:inset 0 0 6.248px rgba(255,106,0,.33)') + '"></div>' +
        '<p class="wpc-tab" style="' + a(9.25, 8, 63.731, null, txt + 'font-size:9.997px;line-height:1.3;text-align:center') + '">경유지 1</p>' +
        '<p class="wpc-tab" style="' + a(72.98, 8, 63.731, null, txt + 'font-size:9.997px;line-height:1.3;text-align:center') + '">경유지 2</p>' +
        '<div class="wpc-tap" style="' + a(0, 0, 26, 26, 'margin:-13px 0 0 -13px;border-radius:50%;background:radial-gradient(circle, rgba(255,220,180,.55) 0%, rgba(255,140,40,.25) 45%, rgba(255,106,0,0) 70%);opacity:0;pointer-events:none') + '"></div>' +
        '<div class="wpc-body">' +
          '<div style="' + a(10.1, 34.24, 132.461, 47.486, 'border-radius:2.499px;overflow:hidden') + '"><div class="wpc-img" style="width:100%;height:100%;background:' + WP[0].bg + '"></div></div>' +
          '<p class="wpc-name" style="' + a(10.1, 90.47, null, null, txt + 'font-size:12.496px;line-height:1.3') + '">' + WP[0].name + '</p>' +
          '<p class="wpc-dist" style="' + a(10.1, 111.72, null, null, txt + 'font-size:12.496px;line-height:1.3') + '">' + WP[0].dist + '</p>' +
          '<div class="wpc-desc" style="' + a(10.1, 132.96, null, null, txt + 'font-size:9.997px;line-height:1.3') + '">' + WP[0].desc.join('<br>') + '</div>' +
        '</div>' +
        '<div class="wpc-cta" style="' + a(10.1, 174.2, 132.461, 31.241, 'border:1.25px solid #ff6a00;border-radius:3.749px;overflow:hidden;background-image:' + BTN_GRAD + ';box-shadow:inset 0 0 6.248px rgba(255,106,0,.33);transform-origin:50% 50%') + '">' +
          '<div class="wpc-cta-fill" style="position:absolute;inset:0;background:#ff8b41;opacity:0"></div>' +
          '<p class="wpc-cta-t" style="' + a(0, 7.5, 132.461 - 2.5, null, txt + 'font-size:11.247px;line-height:1.3;text-align:center;color:#ff6a00') + '">이 경로로 설정</p></div>' +
      '</div>' +
      '</div>';
  }

  function setup(scr) {
    var modal = scr.querySelector('[data-name="주행 중 조작 제한 안내"]');
    var ok = scr.querySelector('[data-name="확인 버튼"]');
    var k = scr.offsetWidth / FW;
    var ov = document.createElement('div');
    ov.className = 'wpc';
    ov.setAttribute('aria-hidden', 'true');
    ov.style.cssText = 'position:absolute;left:0;top:0;width:' + FW + 'px;height:367px;transform-origin:0 0;transform:scale(' + k + ');pointer-events:none;z-index:2';
    ov.innerHTML = markup();
    scr.appendChild(ov);
    var black = document.createElement('div');           // 화면 전체를 덮는 검정 막
    black.style.cssText = 'position:absolute;inset:0;background:#030403;opacity:0;pointer-events:none;z-index:6;border-radius:inherit';
    scr.appendChild(black);
    if (modal) modal.style.zIndex = 3;
    if (ok) ok.style.transformOrigin = '50% 50%';
    function q(c) { return ov.querySelector(c); }
    return { scr: scr, modal: modal, ok: ok, ov: ov, hl: q('.wpc-tab-hl'), tap: q('.wpc-tap'), body: q('.wpc-body'),
      img: q('.wpc-img'), name: q('.wpc-name'), dist: q('.wpc-dist'), desc: q('.wpc-desc'),
      cta: q('.wpc-cta'), ctaFill: q('.wpc-cta-fill'), ctaT: q('.wpc-cta-t'), glow: q('.wpc-glow'), wp: q('.wpc-wp'), bd: q('.wpc-bd'), c: q('.wpc-c'), black: black, shown: 0 };
  }

  // ── 타임라인 (ms)
  var HOLD = 2000;                          // 제한 안내 창 머무름
  var FADE = 700, DARK = 1000, APPEAR = 1100;   // 화면 전환: 검정으로 페이드아웃 → 약 1초 유지 → 천천히 나타남
  var PRESS = HOLD, MODAL_OUT = PRESS + 330, OV_IN = MODAL_OUT + FADE + DARK;
  var TAB2 = OV_IN + APPEAR + 2600, TAB1 = TAB2 + 2800;   // 경유지 2 → 다시 경유지 1
  var BLINK = TAB1 + 1600, CTA_PRESS = BLINK + 1700, BACK = CTA_PRESS + 2200;
  var MODAL_IN = BACK + FADE + DARK, CYCLE = MODAL_IN + APPEAR + 300;
  var TABX = [9.25, 72.98], TAPX = [41.1, 104.8];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(t) { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function bump(t) { t = clamp(t); return Math.sin(Math.PI * t); }

  function render(S, t) {
    // 확인 버튼 눌림
    var p = (t - PRESS) / 320;
    if (S.ok) {
      S.ok.style.transform = p > 0 && p < 1 ? 'scale(' + (1 - 0.05 * bump(p)).toFixed(4) + ')' : '';
      S.ok.style.filter = p > 0 && p < 1 ? 'brightness(' + (1 + 0.6 * bump(p)).toFixed(3) + ')' : '';
    }
    // 화면 전환: 화면 안 UI 전체가 검정으로 페이드아웃 → 약 1초 검정 유지 → 새 화면이 천천히 나타남
    var black = Math.max(
      Math.min(ease((t - MODAL_OUT) / FADE), 1 - ease((t - OV_IN) / APPEAR)),
      Math.min(ease((t - BACK) / FADE), 1 - ease((t - MODAL_IN) / APPEAR)));
    S.black.style.opacity = black.toFixed(3);
    var cmp = t >= OV_IN && t < MODAL_IN ? 1 : 0;      // 검정일 때 화면 교체
    if (S.modal) S.modal.style.opacity = 1 - cmp;
    S.bd.style.opacity = cmp; S.c.style.opacity = cmp;

    // 탭: 하이라이트 이동 + 내용 교체(흐려졌다 다시 선명)
    var sel = 0, mv = 0, fade = 1, tapAt = -1, tapIdx = 0;
    [[TAB2, 1], [TAB1, 0]].forEach(function (s) {
      var d = t - s[0];
      if (d >= 0) {
        var from = 1 - s[1];
        mv = from + (s[1] - from) * ease(d / 380);
        sel = d < 200 ? from : s[1];
        if (d < 500) { fade = d < 200 ? 1 - d / 200 : (d - 200) / 300; tapAt = d; tapIdx = s[1]; }
      }
    });
    if (t < TAB2) mv = 0;
    S.hl.style.left = (TABX[0] + (TABX[1] - TABX[0]) * mv).toFixed(2) + 'px';
    if (S.shown !== sel) {
      var w = WP[sel];
      S.img.style.background = w.bg; S.name.textContent = w.name; S.dist.textContent = w.dist; S.desc.innerHTML = w.desc.join('<br>');
      S.shown = sel;
    }
    S.body.style.opacity = clamp(fade).toFixed(3);
    S.body.style.transform = fade < 1 ? 'translateY(' + ((1 - fade) * 3).toFixed(2) + 'px)' : '';
    // 탭 누른 자리 빛
    if (tapAt >= 0 && tapAt < 500) {
      var tp = tapAt / 500;
      S.tap.style.left = TAPX[tapIdx] + 'px'; S.tap.style.top = '15.5px';
      S.tap.style.opacity = (1 - tp).toFixed(3);
      S.tap.style.transform = 'scale(' + (0.6 + 1.2 * tp).toFixed(3) + ')';
    } else S.tap.style.opacity = 0;

    // 지도: 선택 경로 빛이 은은하게 숨쉼 + 경유지 표시 펄스
    S.glow.style.opacity = (0.75 + 0.25 * Math.sin(t / 700)).toFixed(3);
    var wpS = 1 + 0.12 * Math.max(0, Math.sin(t / 420));
    S.wp.style.transform = 'scale(' + wpS.toFixed(3) + ')';

    // 「이 경로로 설정」: 깜빡임 → 눌림 → 채워짐
    var g = 0, bs = 1, on = 0;
    if (t > BLINK && t < CTA_PRESS) g = Math.pow(Math.sin(Math.PI * ((t - BLINK) / 850)), 2);
    var cp = (t - CTA_PRESS) / 300;
    if (cp > 0 && cp < 1) bs = 1 - 0.045 * bump(cp);
    if (t > CTA_PRESS + 120) on = t < BACK ? ease((t - CTA_PRESS - 120) / 350) : 1;
    S.cta.style.transform = bs === 1 ? '' : 'scale(' + bs.toFixed(4) + ')';
    S.cta.style.boxShadow = 'inset 0 0 6.248px rgba(255,106,0,.33), 0 0 ' + (10 * g + 8 * on).toFixed(1) + 'px rgba(255,106,0,' + (0.7 * g + 0.45 * on).toFixed(3) + ')';
    S.cta.style.filter = g > 0.01 ? 'brightness(' + (1 + 0.45 * g).toFixed(3) + ')' : '';
    S.ctaFill.style.opacity = on.toFixed(3);
    S.ctaT.style.color = on > 0.5 ? '#160d05' : '#ff6a00';
    S.ctaT.style.fontWeight = on > 0.5 ? 700 : 400;
  }

  var states = null, raf = 0, t0 = 0, running = false;
  function frame(now) {
    if (!t0) t0 = now;
    var t = (now - t0) % CYCLE;
    states.forEach(function (S) { render(S, t); });
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running) return;
    if (!states) states = screens.map(setup);
    running = true; t0 = 0; raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false; cancelAnimationFrame(raf);
    if (states) states.forEach(function (S) { render(S, 0); });
  }

  if (!('IntersectionObserver' in window)) { start(); return; }
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.isIntersecting ? start() : stop(); });
  }, { rootMargin: '-20% 0px -20% 0px', threshold: 0 }).observe(screens[0]);
})();
