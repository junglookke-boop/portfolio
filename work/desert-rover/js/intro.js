/* 01 인트로 영상 (../../desert-rover/assets/videos/intro.mp4)
   - 한 번만 재생하고 마지막 장면에 머문다 (video-slots.json: once). 맨 위로 돌아오면 처음부터 다시 (restart).
   - 끝나기 전 DIM_LEAD초부터 화면이 서서히 어두워지고, 이어서 가운데에 DESERT ROVER 로고가
     왼쪽에서 오른쪽으로 부드럽게 드러난다. 모두 영상의 currentTime 기준이라 다시 재생하면 자동으로 초기화. */
(function () {
  var slot = document.querySelector('[data-node-id="914:6640"]');
  var v = slot && slot.querySelector('video.vslot');
  if (!v) return;

  var DIM_LEAD = 3.4, DIM_DUR = 1.8, DIM_MAX = 0.5;   // 어두워짐: 끝나기 3.4초 전부터 1.8초 동안, 최대 50%
  var LOGO_LEAD = 2.7, LOGO_DUR = 2.0;                  // 로고: 끝나기 2.7초 전부터 2초 동안 왼→오
  var LOGO_W = 1036;                                     // 1920 프레임 기준 로고 폭 (화면 폭의 약 54%)

  var dim = document.createElement('div');
  dim.className = 'intro-dim';
  var logo = document.createElement('div');
  logo.className = 'intro-logo';
  logo.textContent = 'DESERT ROVER';
  slot.appendChild(dim);
  slot.appendChild(logo);

  // 로고 폭을 LOGO_W에 맞춤 (글꼴이 준비된 뒤 실제 폭을 재서 크기 결정)
  function fit() {
    logo.style.fontSize = '100px';
    var w = logo.scrollWidth;
    if (w) logo.style.fontSize = (100 * LOGO_W / w).toFixed(2) + 'px';
  }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  var raf = 0;
  function render() {
    raf = 0;
    var D = v.duration;
    if (!D || !isFinite(D) || !slot.classList.contains('is-video-ready')) { dim.style.opacity = 0; logo.style.opacity = 0; return; }
    var t = v.ended ? D : v.currentTime;
    dim.style.opacity = (DIM_MAX * ease((t - (D - DIM_LEAD)) / DIM_DUR)).toFixed(3);
    var p = ease((t - (D - LOGO_LEAD)) / LOGO_DUR);
    logo.style.opacity = p > 0 ? 1 : 0;
    // 부드러운 가장자리를 가진 마스크가 왼쪽에서 오른쪽으로 지나감 (100% = 숨김, 0% = 전부 보임)
    var pos = (100 - p * 100).toFixed(2) + '% 0';
    logo.style.webkitMaskPosition = pos;
    logo.style.maskPosition = pos;
    if (!v.paused && !v.ended) raf = requestAnimationFrame(render);
  }
  function kick() { if (raf) { cancelAnimationFrame(raf); raf = 0; } render(); }   // 이벤트마다 바로 그리고, 재생 중이면 rAF로 이어감
  // 소리: 브라우저는 사용자가 페이지를 클릭·터치·키 입력하기 전엔 소리 있는 자동재생을 막는다.
  // 그래서 처음엔 무음으로 재생하고, 첫 클릭/터치/키 입력 순간 소리를 켠다 (재생 중이면 그 자리에서 이어서).
  // 한 번 켜지면 맨 위로 돌아와 다시 재생될 때도 소리와 함께 나온다.
  // 먼저 소리를 켠 채 재생을 시도한다. 브라우저가 허용하면 처음부터 소리가 나고,
  // 막으면 video-slots.js가 무음으로 바꿔 재생 → 아래 unlock이 첫 클릭 때 소리를 켠다.
  // 포트폴리오 안: 인트로 영상은 늘 무음으로 시작하고, 영상 오른쪽 위 소리 아이콘으로만 켜고 끈다
  var vs = false;
  var st = document.createElement('style');
  st.textContent = '.intro-snd{position:absolute;top:40px;right:40px;z-index:5;display:flex;align-items:center;gap:14px;padding:16px 26px 16px 20px;border-radius:999px;'
    + 'background:rgba(0,0,0,.38);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#fff;border:1px solid rgba(255,255,255,.35);cursor:pointer;'
    + 'font:500 22px/1 "Inter Tight",Pretendard,sans-serif;letter-spacing:.04em;text-transform:uppercase;transition:background .3s,transform .3s}'
    + '.intro-snd:hover{background:rgba(0,0,0,.6);transform:scale(1.04)}.intro-snd svg{width:34px;height:34px;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'
    + '.intro-snd .w{transition:opacity .3s}.intro-snd:not(.on) .w{opacity:0}.intro-snd .x{transition:opacity .3s}.intro-snd.on .x{opacity:0}';
  document.head.appendChild(st);
  var sb = document.createElement('button');
  sb.className = 'intro-snd'; sb.type = 'button'; sb.setAttribute('aria-label', '인트로 영상 소리 켜기');
  sb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="#fff"/><path class="w" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg><span>Sound off</span>';
  slot.appendChild(sb);
  function apply(){ v.muted = !vs; v.defaultMuted = !vs; if (vs){ v.removeAttribute('muted'); v.volume = 1; } else v.setAttribute('muted', '');
    sb.classList.toggle('on', vs); sb.querySelector('span').textContent = vs ? 'Sound on' : 'Sound off';
    sb.setAttribute('aria-pressed', vs); sb.setAttribute('aria-label', vs ? '인트로 영상 소리 끄기' : '인트로 영상 소리 켜기'); }
  apply();
  // 다른 스크립트(자동재생 대비)가 소리를 바꿔도 이 버튼의 상태로 되돌린다
  v.addEventListener('volumechange', function(){ if (v.muted === vs) apply(); });
  sb.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); vs = !vs; apply();
    if (vs && (v.ended || v.paused)){ if (v.ended) v.currentTime = 0; var p2 = v.play(); if (p2 && p2.catch) p2.catch(function(){}); } });

  ['play', 'playing', 'seeked', 'timeupdate', 'ended', 'pause', 'loadeddata'].forEach(function (ev) { v.addEventListener(ev, kick); });
  render();
})();
