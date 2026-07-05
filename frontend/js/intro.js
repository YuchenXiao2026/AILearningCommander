// ============================================================
// intro.js · 开场过场页控制
// 行为：显示纯图片过场页；自动停留 AUTO_MS 后进入，
//       期间点击任意处也可提前进入；进入=淡出并移除。
// 每次打开都显示（不写 sessionStorage，符合用户设定）。
// ============================================================

const AUTO_MS = 3200;      // 自动停留时长（毫秒）
const FADE_MS = 560;       // 与 intro.css 的淡出动画时长对齐

export function initIntro() {
  const intro = document.querySelector("#intro-screen");
  if (!intro) {
    return;
  }

  let dismissed = false;
  let autoTimer = null;

  function dismiss() {
    if (dismissed) {
      return;
    }
    dismissed = true;
    window.clearTimeout(autoTimer);
    intro.removeEventListener("click", dismiss);

    intro.classList.add("is-leaving");
    window.setTimeout(() => {
      intro.classList.add("is-hidden");
    }, FADE_MS);
  }

  // 点击任意处提前进入
  intro.addEventListener("click", dismiss);

  // 自动停留后进入
  autoTimer = window.setTimeout(dismiss, AUTO_MS);
}
