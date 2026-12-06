/* ============================================================
   Kioku — 上のメニューの動き
   - マジックライン：選んでいるタブの下線が、タブの間を滑って移動する
   - 狭い画面：タブを1行の横スクロールにして（はじくと慣性で滑る）、選んだタブを見える所まで送る
   - 隠れるヘッダー（狭い画面だけ）：下に送ると隠れ、上に戻すと出る。学習中・ダイアログ表示中は隠さない
   ============================================================ */
"use strict";
(function(){
const nav = document.getElementById("nav"), bar = document.querySelector(".topbar");
if (!nav || !bar) return;
const line = document.createElement("span"); line.className = "magic"; nav.append(line);
let first = true;
function place(){
  const on = nav.querySelector("button.on");
  if (!on){ line.style.opacity = "0"; return; }
  line.style.opacity = "1";
  if (first){ line.style.transition = "none"; requestAnimationFrame(() => { line.style.transition = ""; }); first = false; }
  line.style.width = on.offsetWidth + "px";
  line.style.transform = `translateX(${on.offsetLeft}px)`;
  line.style.top = (on.offsetTop + on.offsetHeight - 3) + "px";
  if (nav.scrollWidth > nav.clientWidth + 4){ // 横スクロールのとき、選んだタブを見える所へ
    const l = on.offsetLeft - nav.scrollLeft, r = l + on.offsetWidth;
    if (l < 8 || r > nav.clientWidth - 8) nav.scrollTo({ left: on.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2, behavior: "smooth" });
  }
}
new MutationObserver(place).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
window.addEventListener("resize", place);
setTimeout(place, 50);

// 隠れるヘッダー
let lastY = window.scrollY, hidden = false;
window.addEventListener("scroll", () => {
  const y = window.scrollY, narrow = window.matchMedia("(max-width:720px)").matches;
  const busy = (typeof currentView !== "undefined" && currentView === "study") || document.querySelector(".modal");
  let hide = hidden;
  if (!narrow || busy || y < 60) hide = false;
  else if (y > lastY + 6) hide = true;
  else if (y < lastY - 6) hide = false;
  if (hide !== hidden){ hidden = hide; bar.classList.toggle("hide", hide); }
  lastY = y;
}, { passive: true });

const css = `
.nav{position:relative}
.nav button.on{background:none}
.nav .magic{position:absolute;left:0;height:3px;border-radius:2px;background:var(--accent);pointer-events:none;transition:transform .32s cubic-bezier(.3,1.25,.5,1),width .32s cubic-bezier(.3,1.25,.5,1),top .2s}
.topbar{transition:transform .25s ease}
.topbar.hide{transform:translateY(-100%)}
@media (max-width:720px){
  .topbar{flex-wrap:nowrap}
  .brand{margin-right:4px}
  .nav{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;flex:1;min-width:0}
  .nav::-webkit-scrollbar{display:none}
  .nav button{flex:none;scroll-snap-align:center;padding:7px 10px}
  .sync .txt{display:none}
}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);
})();
