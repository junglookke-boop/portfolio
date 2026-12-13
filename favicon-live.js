/* FLEXIBLE 움직이는 파비콘 (흑백 비눗방울)
   가장자리가 부드럽게 번진 맑은 방울. 안에서는 얇은 막이 소용돌이치며 흐르고,
   모양은 말랑하게 흔들린다. 흑백이라 무지갯빛 대신 회색 결이 돈다.
   크롬·파이어폭스·엣지에서 움직이고, 사파리는 img/favicon-64.png(같은 방울의 멈춘 그림)가 보인다. */
(function () {
  function ss(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  // t: 시간(ms), ctx: 그릴 캔버스, N: 한 변 픽셀
  function draw(t, ctx, N, R, dk) {   // dk: 어두운 탭용 (흰 외곽선)
    var img = ctx.createImageData(N, N), d = img.data, T = t * 0.001;
    var cx = 0.5, cy = 0.5 + 0.015 * Math.sin(T * 1.05);              // 아주 천천히 떠올랐다 내려옴
    // 숨 쉬듯 말랑하게: 가로로 눌렸다가 세로로 늘어난다 (약 3초 한 번)
    var sq = 0.075 * Math.sin(T * 2.1), sa = 0.6;
    var ca = Math.cos(sa), sn = Math.sin(sa);
    R = R || 0.41;                                       // 방울 반지름 (칸 대비)
    var px1 = 1 / N;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var u0 = (x + 0.5) / N - cx, v0 = (y + 0.5) / N - cy, i = (y * N + x) * 4;
      var a1 = u0 * ca + v0 * sn, a2 = -u0 * sn + v0 * ca;          // 살짝 기운 축을 따라 눌림
      a1 /= 1 + sq; a2 /= 1 - sq * 0.9;
      var u = a1 * ca - a2 * sn, v = a1 * sn + a2 * ca;
      var th = Math.atan2(v, u), dist = Math.hypot(u, v);
      // 말랑하게 흔들리는 테두리
      var r = R * (1 + 0.012 * Math.sin(3 * th + T * 0.7));
      var q = dist / r;                                    // 0 가운데 ~ 1 테두리
      var soft = 0.075 + px1 * 1.5 / R;                     // 번짐 폭
      // 테두리 띠: 짙고 부드럽게, 왼쪽 아래가 더 짙다
      var side = 0.62 + 0.38 * Math.cos(th - 2.3);
      var rim = Math.exp(-Math.pow((q - 0.95) / soft, 2)) * side;
      // 안쪽 그늘 (가장자리로 갈수록 살짝 어두움)
      var inner = q < 1 ? ss(0.5, 1.0, q) * 0.22 : 0;
      // 얇은 막의 소용돌이 결 (가장자리 근처에서 더 보인다)
      var sw = Math.sin(9 * (u * Math.cos(T * 0.35) + v * Math.sin(T * 0.35)) / R + 2.2 * Math.sin(3 * th + T * 0.5) + T * 0.6);   // 안의 결은 천천히 돈다
      var film = q < 1 ? (0.5 + 0.5 * sw) * ss(0.2, 0.92, q) * 0.2 : 0;
      // 바깥 번짐 (빛 번짐)
      var halo = q > 1 ? Math.exp(-Math.pow((q - 1) / 0.22, 2)) * 0.5 : 0;
      var dark = Math.min(1, rim * 0.62 + inner + film);
      // 하이라이트: 왼쪽 위 부드러운 창 + 오른쪽 아래 가는 반사
      var hx = u / r + 0.42, hy = v / r + 0.46;
      var hl = Math.exp(-(hx * hx / 0.02 + hy * hy / 0.006) ) * ss(-0.2, 0.2, -(hx * 0.6 - hy));
      var hl2 = Math.exp(-Math.pow((q - 0.84) / 0.035, 2)) * ss(0.2, 0.75, Math.cos(th - 0.75)) * 0.9;
      var bright = Math.min(1, hl * 1.1 + hl2);
      var val = (1 - dark) * (1 - bright) + bright;      // 0 검정 ~ 1 흰색
      var alpha = q < 1 ? 1 : Math.max(ss(1.1, 0.97, q), halo);
      if (dk) {
        // 어두운 바탕: 테두리 바깥에 또렷한 흰 링 + 은은한 흰 번짐
        var ring = Math.exp(-Math.pow((q - 1.0) / (0.045 + px1 * 0.8 / R), 2));
        var glow = q > 1 ? Math.exp(-Math.pow((q - 1) / 0.12, 2)) * 0.35 : 0;
        if (q >= 0.97) { var wa = Math.max(ring, glow); val = val * (1 - ring) + ring; alpha = Math.max(q < 1 ? 1 : 0, wa); }
      } else if (q >= 1) val = Math.min(val, 0.55 + 0.4 * (1 - rim));   // 바깥 번짐은 회색 빛
      if (alpha <= 0.003) { d[i + 3] = 0; continue; }
      d[i] = d[i + 1] = d[i + 2] = Math.round(255 * Math.max(0.05, Math.min(1, val)));
      d[i + 3] = Math.round(255 * alpha);
    }
    ctx.putImageData(img, 0, 0);
  }
  window.__favLive = { draw: draw };

  if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) return;   // 사파리는 멈춘 그림
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var N = 64, cv = document.createElement('canvas'); cv.width = cv.height = N;
  var ctx = cv.getContext('2d'); if (!ctx) return;
  var link = document.createElement('link'); link.rel = 'icon'; link.type = 'image/png';
  var dq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function frame() { draw(performance.now(), ctx, N, 0, dq && dq.matches); link.href = cv.toDataURL('image/png'); }
  // 초당 약 11장. 탭이 뒤로 가면 브라우저가 알아서 1초에 한 번으로 줄인다
  function start() {
    document.querySelectorAll('link[rel="icon"]').forEach(function (l) { l.remove(); });
    document.head.appendChild(link);
    frame(); setInterval(frame, 90);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
