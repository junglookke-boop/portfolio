/* 영상 슬롯
   - 모든 <video class="vslot">: muted · autoplay · loop · playsInline, 사운드 없음
   - 화면 근처에 오면 data-src(../../desert-rover/assets/videos/파일명)를 불러오고, 벗어나면 일시정지
   - 파일이 없거나 재생 실패 → 원본 이미지(fallback)를 그대로 유지
*/
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var videos = Array.prototype.slice.call(document.querySelectorAll('video.vslot'));

  function slotOf(v) { return v.closest('[data-video-slot]'); }

  videos.forEach(function (v) {
    v.muted = true;
    v.defaultMuted = true;
    v.loop = !v.hasAttribute('data-once');   // data-once: 한 번만 재생하고 마지막 장면에서 멈춤
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.disablePictureInPicture = true;
    var rate = parseFloat(v.getAttribute('data-rate'));   // data-rate: 재생 속도 (예: 0.7 = 살짝 슬로우)
    if (rate > 0) {
      var setRate = function () { v.defaultPlaybackRate = rate; v.playbackRate = rate; };
      ['loadedmetadata', 'play'].forEach(function (ev) { v.addEventListener(ev, setRate); });
    }

    v.addEventListener('loadeddata', function () {
      slotOf(v).classList.add('is-video-ready');
    });
    v.addEventListener('error', function () {
      slotOf(v).classList.add('is-video-missing');
      v.removeAttribute('src');
    });
  });

  if (reduce) return; // 동작 줄이기 설정 시 원본 이미지만 표시

  function load(v) {
    if (v.dataset.loaded) return;
    v.dataset.loaded = '1';
    v.preload = 'auto';
    v.src = v.dataset.src;
  }
  function play(v) {
    if (v.dataset.follow === 'canvas') return;   // 다른 스크립트가 캔버스로 대신 그리는 영상(예: Adaptive HUD 반사)
    var p = v.play();
    if (p && p.catch) p.catch(function (err) {
      // 소리 있는 자동재생이 막히면(NotAllowedError) 무음으로 바꿔 바로 다시 재생
      if (err && err.name === 'NotAllowedError' && !v.muted) {
        v.muted = true;
        var p2 = v.play();
        if (p2 && p2.catch) p2.catch(function () {});
      }
    });
  }

  if (!('IntersectionObserver' in window)) {
    videos.forEach(function (v) { load(v); play(v); });
    return;
  }
  function isRestart(v) { return v.hasAttribute('data-restart-on-enter'); }

  // 일반 슬롯: 화면 근처에 오면 미리 불러와 재생, 멀어지면 일시정지
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) {
        if (isRestart(v)) { v.autoplay = false; load(v); return; } // 미리 불러오기만, 첫 장면에서 대기
        load(v); play(v);
      } else if (!v.paused) v.pause();
    });
  }, { rootMargin: '50% 0px' });
  videos.forEach(function (v) { io.observe(v); });

  // data-restart-on-enter (로고 설계 모션): 프레임이 화면에 들어오는 순간 처음부터 재생,
  // 화면에서 벗어나면 멈추고 첫 장면으로 되돌려 다음 진입 때 다시 처음부터
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) {
        load(v);
        try { v.currentTime = 0; } catch (err) {}
        play(v);
      } else {
        v.pause();
        try { v.currentTime = 0; } catch (err) {}
      }
    });
  }, { threshold: 0.6 });
  videos.filter(isRestart).forEach(function (v) { v.autoplay = false; seen.observe(v); });

  // 반사(거울) 영상 맞춤: 같은 파일을 쓰는 영상끼리 묶어, 먼저 나오는 원본(leader)의 재생 위치에
  // 나머지(반사)를 맞춘다. 따로 불러와 시작 시점이 달라 1~2초씩 어긋나던 문제 수정.
  var groups = {};
  videos.forEach(function (v) { (groups[v.dataset.src] = groups[v.dataset.src] || []).push(v); });
  Object.keys(groups).forEach(function (src) {
    var g = groups[src];
    if (g.length < 2) return;
    var lead = g[0], rest = g.slice(1);
    function sync() {
      var d = lead.duration;
      // 반복 재생 경계 바로 앞뒤에서는 맞추지 않음: 두 영상이 각자 처음으로 돌아가는 순간 불필요한 탐색(멈칫)을 막음
      if (d > 0 && (lead.currentTime < 0.25 || lead.currentTime > d - 0.25)) return;
      // 고해상도 영상은 탐색(seek)이 느려서, 조금만 어긋나도 매번 탐색하면 반사 영상이 계속 탐색만 하다 멈춰 버린다.
      // → 작은 차이는 재생 속도를 ±12% 안에서 살짝 조절해 따라잡고, 0.6초 넘게 벌어졌을 때만 2초에 한 번 탐색.
      var now = performance.now();
      rest.forEach(function (f) {
        if (f.dataset.follow === 'canvas') { if (!f.paused) f.pause(); return; }
        if (f.readyState < 2 || f.seeking) return;
        if (!lead.paused && f.paused) play(f);
        var base = parseFloat(f.getAttribute('data-rate')) || 1;
        var diff = f.currentTime - lead.currentTime;
        if (d > 0) diff = ((diff % d) + d * 1.5) % d - d / 2; // 반복 재생 경계(끝→처음)를 넘는 차이 보정
        if (Math.abs(diff) > 0.6) {
          if (!f._lastSeek || now - f._lastSeek > 2000) {
            f._lastSeek = now;
            try { f.currentTime = Math.min(lead.currentTime + 0.15 * base, d - 0.3); } catch (err) {} // 탐색하는 동안 앞서갈 만큼 살짝 앞으로
          }
          f.playbackRate = base;
        } else if (Math.abs(diff) > 0.03) {
          f.playbackRate = base * Math.max(0.88, Math.min(1.12, 1 - diff * 0.6));
        } else if (f.playbackRate !== base) {
          f.playbackRate = base;
        }
      });
    }
    if (lead.requestVideoFrameCallback) {
      var tick = function () { sync(); lead.requestVideoFrameCallback(tick); };
      lead.requestVideoFrameCallback(tick);
    } else {
      lead.addEventListener('timeupdate', sync);
    }
    ['seeked', 'play'].forEach(function (ev) { lead.addEventListener(ev, sync); });
    lead.addEventListener('pause', function () { rest.forEach(function (f) { if (!f.paused) f.pause(); }); }); // 원본이 멈추면 반사도 멈춤
  });
})();
