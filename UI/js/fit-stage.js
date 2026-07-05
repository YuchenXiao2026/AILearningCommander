// 舞台自适应缩放：让 1600x900 基准画布始终完整可见并居中。
(function () {
  function fit() {
    var stage = document.querySelector(".stage");
    if (!stage) return;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var scale = Math.min(vw / 1600, vh / 900);
    stage.style.setProperty("--stage-scale", scale);
    stage.style.transform = "scale(" + scale + ")";
  }
  window.addEventListener("resize", fit);
  window.addEventListener("DOMContentLoaded", fit);
  fit();
})();
