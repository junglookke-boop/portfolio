/* 아트보드 비율 유지 스케일: 화면 폭 / 1920 */
(function () {
  var root = document.documentElement;
  function fit() {
    var w = root.clientWidth || window.innerWidth;
    root.style.setProperty('--s', (w / 1920).toFixed(5));
  }
  fit();
  window.addEventListener('resize', fit, { passive: true });
})();
