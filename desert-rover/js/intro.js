/* 01 인트로 영상 (assets/videos/intro.mp4)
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
  v.muted = false; v.defaultMuted = false; v.removeAttribute('muted');
  var unlocked = false;
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    v.muted = false; v.defaultMuted = false; v.removeAttribute('muted'); v.volume = 1;
    if (!v.paused) { var p2 = v.play(); if (p2 && p2.catch) p2.catch(function () { v.muted = true; }); }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { window.removeEventListener(ev, unlock, true); });
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, unlock, true); });
  // 이미 사용자 동작이 있었던 상태(예: 같은 탭에서 이동)라면 바로 소리 켜기
  if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlock();

  ['play', 'playing', 'seeked', 'timeupdate', 'ended', 'pause', 'loadeddata'].forEach(function (ev) { v.addEventListener(ev, kick); });
  render();
})();
