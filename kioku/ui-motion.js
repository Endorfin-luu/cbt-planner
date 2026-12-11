/* ============================================================
   Kioku — 手ざわりの改善（UIの動き）
   - スピードダイヤル：右下の＋（押すと×に変わり、ボタンの位置から円が広がって小さなボタンが出る）
       学習を始める／苦手を解き直す／症例メモ（実習中だけ）／QBを記録／今週のレポート
   - スワイプで答える（設定でオンにしたときだけ。既定はオフ＝カード内の文字をそのまま選択・コピーできる）：
       答えを出したあと、カードを左へ＝もう一度、右へ＝普通（記述のおすすめがあればそれ）
       カードは持ち上がって傾き、画面の左右の端（置ける場所）に色が付く。途中で離すと元の位置へ戻る
   - 今日タブの並べ替え：「並べ替え」で欄をつかんで動かせる（持ち上げ・点線のプレースホルダー・挿入位置の線・
       画面の端で自動スクロール・離すと吸着）。順番は端末ごとに S.conf.todayOrder に保存
   - おやつをドラッグ：ホームのおやつをペットに重ねて離すとあげられる（ペットが光る。外で離すと戻る）
   - フローティングナビ：下へ送り始めたら上のメニューに影を付けて浮かせる
   いちばん最後に読み込む
   ============================================================ */
"use strict";
(function(){
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- フローティングナビ ---------- */
const bar = document.querySelector(".topbar");
window.addEventListener("scroll", () => bar && bar.classList.toggle("float", window.scrollY > 8), { passive: true });

/* ---------- スピードダイヤル ---------- */
const dial = h("div", { class: "sd" });
const fab = h("button", { class: "sd-fab", "aria-label": "すばやく開く", "aria-expanded": "false" }, h("span", { class: "sd-ico" }));
const ring = h("div", { class: "sd-ring" });
const list = h("div", { class: "sd-list" });
dial.append(ring, list, fab);
document.body.append(dial);
function actions(){
  const out = [];
  try {
    const nd = (window.Flow && Flow.nextDeck()) || (() => { try { const X = plCtx(); const FS = plFocusStat(X); return FS && !FS.over && FS.left && FS.next; } catch(e){ return null; } })() || (typeof plCardDeck === "function" ? plCardDeck() : null);
    if (nd) out.push(["play", "学習を始める", () => { routeParams.did = nd.id; go("study"); }]);
    if (window.Flow){ const n = Flow.weakCards(null).length; if (n) out.push(["repeat", `苦手${n}枚を解き直す`, () => Flow.startWeak(null)]); }
    if (window.Flow && Flow.activeRot()) out.push(["memo", "症例メモ", () => Flow.memo()]);
    out.push(["pen", "QBを記録", () => go("drill")]);
    if (window.Flow) out.push(["mail", "今週のレポート", () => Flow.report()]);
  } catch(e){ console.warn(e); }
  return out;
}
function openDial(on){
  dial.classList.toggle("on", on); fab.setAttribute("aria-expanded", String(on));
  if (on){
    list.innerHTML = "";
    actions().forEach(([ic, label, run], i) => list.append(h("button", { class: "sd-item", style: `--i:${i}`, onclick: () => { openDial(false); run(); } }, h("span", { class: "sd-lb" }, label), h("span", { class: "sd-ic" }, ICO(ic, 20)))));
  }
}
fab.addEventListener("click", () => openDial(!dial.classList.contains("on")));
ring.addEventListener("click", () => openDial(false));
document.addEventListener("keydown", e => { if (e.key === "Escape" && dial.classList.contains("on")) openDial(false); });
const showDial = () => { const v = typeof currentView !== "undefined" ? currentView : ""; dial.style.display = v === "study" || v === "hospital" ? "none" : ""; if (v === "study") openDial(false); };
window.addEventListener("hashchange", () => setTimeout(showDial, 0));
setTimeout(showDial, 0);

/* ---------- スワイプで答える ---------- */
const edgeL = h("div", { class: "sw-edge l" }, h("span", {}, "もう一度")), edgeR = h("div", { class: "sw-edge r" }, h("span", {}, "普通"));
document.body.append(edgeL, edgeR);
const names = { 1: "もう一度", 2: "難しい", 3: "普通", 4: "簡単" };
// 文字のコピペを邪魔しないためのルール
//  ・マウス: 文字や画像の上から押したときはスワイプしない（普通に範囲選択できる）。余白から引けばスワイプ
//  ・タッチ: 長押し（＝文字選択の合図）したらスワイプしない。動き出しのしきい値も大きめ
//  ・どの入力でも、カード内で文字が選択されたら（選択中なら）スワイプしない
const selInCard = cb => { const s = window.getSelection(); return !!(s && !s.isCollapsed && s.rangeCount && cb.contains(s.getRangeAt(0).commonAncestorContainer)); };
// カードの中身は Shadow DOM の中にあるので、その中の文字まで見に行く
const caretAt = (x, y, roots) => {
  if (document.caretPositionFromPoint){
    let c = null; try { c = document.caretPositionFromPoint(x, y, { shadowRoots: roots }); } catch(_){ c = document.caretPositionFromPoint(x, y); }
    return c ? [c.offsetNode, c.offset] : null;
  }
  if (document.caretRangeFromPoint){ const r = document.caretRangeFromPoint(x, y); return r ? [r.startContainer, r.startOffset] : null; }
  return null;
};
const onGlyph = (x, y, roots) => {
  const hit = caretAt(x, y, roots); if (!hit) return null;   // null = 判定できない
  const [node, off] = hit;
  if (!node || node.nodeType !== 3) return roots.length && node && roots.some(r => r.host === node || r.host.contains(node)) ? null : false;
  if (!node.data.trim()) return false;
  const r = document.createRange();
  for (const i of [off - 1, off]){
    if (i < 0 || i >= node.data.length) continue;
    r.setStart(node, i); r.setEnd(node, i + 1);
    for (const b of r.getClientRects()) if (x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 2 && y <= b.bottom + 2) return true;
  }
  return false;
};
document.addEventListener("pointerdown", e => {
  if (!(typeof S !== "undefined" && S.conf && S.conf.swipe)) return;   // 既定はオフ（設定 → 学習 でオンにできる）
  if (typeof currentView === "undefined" || currentView !== "study" || !session.answerShown || !session.current) return;
  const cb = e.target.closest(".cardbox"); if (!cb || e.target.closest("input,textarea,button,a,.kj-ans b,audio,video")) return;
  if (e.button !== 0) return;
  const mouse = e.pointerType === "mouse";
  if (selInCard(cb)) return;                                   // 選択中ならまず選択を優先
  const path = e.composedPath ? e.composedPath() : [e.target];
  const inner = path[0] && path[0].nodeType === 1 ? path[0] : e.target;
  if (inner.closest && inner.closest("input,textarea,button,a,audio,video")) return;
  if (mouse){
    if (inner.closest && inner.closest("img,svg,canvas,table,pre,code")) return;
    const roots = [...cb.querySelectorAll("*")].map(n => n.shadowRoot).filter(Boolean);
    const g = onGlyph(e.clientX, e.clientY, roots);
    // 文字の上、または判定できないとき（古いブラウザで中身の上を押したとき）はスワイプしない
    if (g === true || (g === null && inner !== cb)) return;
  }
  const x0 = e.clientX, y0 = e.clientY, t0 = performance.now(), W = Math.min(window.innerWidth, 900);
  const TH = mouse ? 24 : 28, HOLD = 280;
  const right = session.kj && session.kj.rec ? session.kj.rec : 3;
  edgeR.querySelector("span").textContent = names[right] || "普通";
  let dragging = false, dx = 0, still = true;
  const quit = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up); };
  const move = ev => {
    if (ev.pointerId !== e.pointerId) return;
    dx = ev.clientX - x0; const dy = ev.clientY - y0;
    if (!dragging){
      if (still && Math.abs(dx) + Math.abs(dy) > 8) still = false;
      // タッチで長押ししてから動かした＝文字選択。スワイプはこのタッチでは使わない
      if (!mouse && still && performance.now() - t0 >= HOLD){ quit(); return; }
      if (selInCard(cb)){ quit(); return; }
      if (Math.abs(dx) < TH || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (!mouse && performance.now() - t0 >= 600 && Math.abs(dx) < 60){ quit(); return; }  // ゆっくり動かしているのは選択の可能性が高い
      dragging = true; cb.classList.add("sw-lift"); window.getSelection()?.removeAllRanges(); try { cb.setPointerCapture(e.pointerId); } catch(_){}
    }
    ev.preventDefault();
    const p = Math.max(-1, Math.min(1, dx / (W * .32)));
    cb.style.transform = `translateX(${dx}px) rotate(${p * 6}deg)`;
    edgeL.style.opacity = String(Math.max(0, -p)); edgeR.style.opacity = String(Math.max(0, p));
    edgeL.classList.toggle("go", p <= -1); edgeR.classList.toggle("go", p >= 1);
  };
  const up = ev => {
    if (ev && ev.pointerId !== e.pointerId) return;
    quit();
    edgeL.style.opacity = edgeR.style.opacity = "0"; edgeL.classList.remove("go"); edgeR.classList.remove("go");
    if (!dragging) return;
    const p = dx / (W * .32);
    if (Math.abs(p) >= 1){
      cb.classList.add("sw-out"); cb.style.transform = `translateX(${Math.sign(dx) * window.innerWidth}px) rotate(${Math.sign(dx) * 14}deg)`;
      setTimeout(() => rate(dx < 0 ? 1 : right), reduce ? 0 : 160);
    } else {
      cb.classList.remove("sw-lift"); cb.classList.add("sw-back"); cb.style.transform = "";
      setTimeout(() => cb.classList.remove("sw-back"), 320);
    }
  };
  document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
});

/* ---------- 今日タブの並べ替え ---------- */
const keyOf = panel => {
  if (panel.classList.contains("pl-focus")) return "期限つきの重点";
  const t = (panel.querySelector("h2")?.textContent || "").trim();
  return t.replace(/[0-9０-９\/：:].*$/, "").trim().slice(0, 8) || null;
};
// 今日タブで最初から畳んでおく欄（毎日見なくてよいもの）。見出しの右の ∨ で開け閉めでき、端末ごとに覚える
const FOLD_DEFAULT = ["今週のひとこと目", "がんばりの記録", "全体の進み具合", "次の目標", "今日なにやる？", "連続記録"];
function addFolds(stack){
  const F = S.conf.todayFold || (S.conf.todayFold = Object.fromEntries(FOLD_DEFAULT.map(k => [k, true])));
  for (const p of [...stack.children].filter(el => el.classList.contains("panel") && keyOf(el))){
    const k = keyOf(p), h2 = p.querySelector("h2"); if (!h2) continue;
    const head = [...p.children].find(c => c === h2 || c.contains(h2)); if (!head) continue;
    head.classList.add("fold-hd");
    const btn = h("button", { class: "fold-btn", "aria-label": "開く／畳む", title: "開く／畳む", onclick: e => { e.stopPropagation(); F[k] = !F[k]; p.classList.toggle("folded", !!F[k]); markDirty(); } }, ICO("chevD", 18));
    if (head === h2){ const wrap = h("div", { class: "row fold-hd" }); h2.replaceWith(wrap); wrap.append(h2, h("div", { class: "spacer" }), btn); }
    else head.append(btn);
    p.classList.toggle("folded", !!F[k]);
    h2.style.cursor = "pointer"; h2.addEventListener("click", () => btn.click());
  }
}
let sorting = false;
function applyOrder(main){
  const order = S.conf.todayOrder || [];
  const stack = main.querySelector(".pl-stack") || main;
  const panels = [...stack.children].filter(el => el.classList.contains("panel") && keyOf(el));
  if (order.length && panels.length){
    const rank = k => { const i = order.indexOf(k); return i < 0 ? 999 : i; };
    const first = panels[0], parent = first.parentNode, anchor = document.createComment("order");
    parent.insertBefore(anchor, first);
    panels.slice().sort((a, b) => rank(keyOf(a)) - rank(keyOf(b))).forEach(p => parent.insertBefore(p, anchor));
    anchor.remove();
  }
  return { stack, panels };
}
function enableSort(main){
  const { stack } = applyOrder(main);
  if (!sorting) addFolds(stack);
  const head = main.querySelector(".pl-hero") || main.firstElementChild;
  const btn = h("button", { class: "btn sm sort-btn" + (sorting ? " primary" : ""), onclick: () => { sorting = !sorting; route(true); } }, sorting ? ICO("check", 15) : ICO("grip", 15), sorting ? " 並べ替えを終わる" : " 並べ替え");
  if (head) head.append(btn);
  if (!sorting) return;
  const panels = () => [...stack.children].filter(el => el.classList.contains("panel") && keyOf(el));
  main.classList.add("sorting");
  const line = h("div", { class: "sort-line" });
  for (const p of panels()){
    const grip = h("div", { class: "sort-grip", title: "つかんで動かす" }, ICO("grip", 16), keyOf(p));
    p.prepend(grip);
    grip.addEventListener("pointerdown", e => {
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      const r = p.getBoundingClientRect();
      const ph = h("div", { class: "sort-ph", style: `height:${r.height}px` }); // プレースホルダー
      p.after(ph);
      const dy0 = e.clientY - r.top;
      Object.assign(p.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", zIndex: 60 });
      p.classList.add("sort-lift");
      let target = ph, scrollV = 0, lastY = e.clientY;
      const aim = cy => {
        const others = panels().filter(x => x !== p);
        let before = null;
        for (const o of others){ const b = o.getBoundingClientRect(); if (cy < b.top + b.height / 2){ before = o; break; } }
        target = before;
        // 挿入位置の線
        const ref = before ? before.getBoundingClientRect().top - 7 : (others.length ? others.at(-1).getBoundingClientRect().bottom + 5 : cy);
        const sr = stack.getBoundingClientRect();
        Object.assign(line.style, { display: "block", top: (ref + window.scrollY) + "px", left: sr.left + "px", width: sr.width + "px" });
      };
      const timer = setInterval(() => { if (scrollV){ window.scrollBy(0, scrollV); aim(lastY); } }, 16); // 自動スクロール（送ったぶん入る位置も計算し直す）
      const move = ev => {
        lastY = ev.clientY;
        p.style.top = (ev.clientY - dy0) + "px";
        scrollV = ev.clientY < 70 ? -12 : ev.clientY > window.innerHeight - 70 ? 12 : 0;
        aim(ev.clientY);
      };
      const up = () => {
        grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up);
        clearInterval(timer); line.style.display = "none";
        if (target) stack.insertBefore(ph, target); else { const last = panels().filter(x => x !== p).at(-1); if (last) last.after(ph); }
        // 吸着：プレースホルダーの位置まで滑ってから置く
        const pr = ph.getBoundingClientRect();
        p.classList.add("sort-snap"); p.style.top = pr.top + "px"; p.style.left = pr.left + "px";
        setTimeout(() => {
          ph.replaceWith(p); p.classList.remove("sort-lift", "sort-snap"); Object.assign(p.style, { position: "", left: "", top: "", width: "", zIndex: "" });
          S.conf.todayOrder = panels().map(keyOf); markDirty();
        }, reduce ? 0 : 220);
      };
      grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
    });
  }
  document.body.append(line);
  const reset = h("button", { class: "btn sm", onclick: () => { delete S.conf.todayOrder; markDirty(); route(true); } }, "元の順番に戻す");
  if (head) head.append(reset);
}
if (VIEWS.today){
  const orig = VIEWS.today;
  VIEWS.today = main => { document.querySelectorAll(".sort-line").forEach(x => x.remove()); main.classList.remove("sorting"); orig(main); try { enableSort(main); } catch(e){ console.warn(e); } };
}
window.addEventListener("hashchange", () => { if (location.hash !== "#today") sorting = false; });

/* ---------- おやつをペットにドラッグ ---------- */
if (window.Game){
  const oh = Game.homePanel;
  Game.homePanel = function(){
    const panel = oh();
    try {
      const g = Game.ensure(); if (!panel || !g.started) return panel;
      const scene = panel.querySelector(".gscene, canvas"); const sceneBox = scene;
      const foods = [["cookie", "cookie", "クッキー"], ["cake", "gift", "ケーキ"]].filter(([k]) => g.inv[k]);
      if (!sceneBox || !foods.length || (Game.isAway && Game.isAway())) return panel;
      const tray = h("div", { class: "fd-tray" }, h("span", { class: "muted small" }, "おやつをペットへドラッグ"));
      for (const [k, em, nm] of foods){
        const chip = h("span", { class: "fd-chip", title: `${nm}（タップでもあげられます）` }, ICO(em, 18), h("small", {}, nm), h("b", {}, "×" + g.inv[k]));
        chip.addEventListener("pointerdown", e => {
          e.preventDefault(); chip.setPointerCapture(e.pointerId);
          const r = chip.getBoundingClientRect(), x0 = r.left, y0 = r.top, dx = e.clientX - r.left, dy = e.clientY - r.top;
          let moved = false, over = false;
          const ghost = chip.cloneNode(true); ghost.classList.add("fd-ghost"); Object.assign(ghost.style, { left: x0 + "px", top: y0 + "px" }); document.body.append(ghost);
          chip.classList.add("fd-src");
          const move = ev => {
            if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 6) moved = true;
            ghost.style.left = (ev.clientX - dx) + "px"; ghost.style.top = (ev.clientY - dy) + "px";
            const sr = sceneBox.getBoundingClientRect();
            over = ev.clientX > sr.left && ev.clientX < sr.right && ev.clientY > sr.top && ev.clientY < sr.bottom;
            sceneBox.classList.toggle("fd-over", over);
          };
          const up = () => {
            chip.removeEventListener("pointermove", move); chip.removeEventListener("pointerup", up); chip.removeEventListener("pointercancel", up);
            sceneBox.classList.remove("fd-over"); chip.classList.remove("fd-src");
            if (!moved || over){ ghost.remove(); Game.feed(k); return; }
            ghost.classList.add("fd-back"); Object.assign(ghost.style, { left: x0 + "px", top: y0 + "px" }); // 元の位置へ戻る
            setTimeout(() => ghost.remove(), 300);
          };
          chip.addEventListener("pointermove", move); chip.addEventListener("pointerup", up); chip.addEventListener("pointercancel", up);
        });
        tray.append(chip);
      }
      const col = h("div", { class: "fd-col" }); scene.replaceWith(col); col.append(scene, tray); // ペットの下に並べる
    } catch(e){ console.warn(e); }
    return panel;
  };
}

const css = `
.topbar.float{box-shadow:0 6px 18px rgba(0,0,0,.08)}
#view{padding-bottom:90px}
/* スピードダイヤル */
.sd{position:fixed;right:18px;bottom:18px;z-index:70}
.sd-fab{position:relative;z-index:2;width:56px;height:56px;border-radius:50%;border:0;background:var(--accent);color:var(--accent-ink,#fff);box-shadow:0 8px 20px rgba(0,0,0,.25);cursor:pointer;display:grid;place-items:center;transition:transform .25s cubic-bezier(.3,1.4,.5,1),border-radius .25s}
.sd-fab:hover{transform:scale(1.06)}
.sd-ico{position:relative;width:20px;height:20px}
.sd-ico::before,.sd-ico::after{content:"";position:absolute;left:0;top:9px;width:20px;height:2.5px;border-radius:2px;background:currentColor;transition:transform .25s}
.sd-ico::after{transform:rotate(90deg)}
.sd.on .sd-ico::before{transform:rotate(45deg)}.sd.on .sd-ico::after{transform:rotate(135deg)}
.sd-ring{position:fixed;right:46px;bottom:46px;width:10px;height:10px;border-radius:50%;background:color-mix(in srgb,var(--bg) 82%,transparent);backdrop-filter:blur(2px);transform:translate(50%,50%) scale(0);transition:transform .35s cubic-bezier(.3,1,.4,1);pointer-events:none}
.sd.on .sd-ring{transform:translate(50%,50%) scale(260);pointer-events:auto}
.sd-list{position:absolute;right:4px;bottom:68px;display:flex;flex-direction:column-reverse;align-items:flex-end;gap:10px;pointer-events:none;z-index:2}
.sd.on .sd-list{pointer-events:auto}
.sd-item{display:flex;align-items:center;gap:10px;border:0;background:none;cursor:pointer;opacity:0;transform:translateY(12px) scale(.8);transition:opacity .2s,transform .25s cubic-bezier(.3,1.4,.5,1);transition-delay:calc(var(--i) * 35ms)}
.sd.on .sd-item{opacity:1;transform:none}
.sd-lb{background:var(--surface);color:var(--ink);font-size:.85rem;font-weight:700;padding:5px 10px;border-radius:8px;box-shadow:0 3px 10px rgba(0,0,0,.15);white-space:nowrap}
.sd-ic{width:44px;height:44px;border-radius:50%;background:var(--surface);box-shadow:0 4px 12px rgba(0,0,0,.18);display:grid;place-items:center;font-size:1.1rem}
.sd-item:hover .sd-ic{transform:scale(1.08)}
@media (max-width:640px){.sd{right:14px;bottom:14px}.sd-fab{width:52px;height:52px}}
/* スワイプ */
.cardbox{touch-action:pan-y}
.cardbox.sw-lift{box-shadow:0 18px 40px rgba(0,0,0,.22);cursor:grabbing;transition:none;z-index:5}
.cardbox.sw-back{transition:transform .3s cubic-bezier(.3,1.5,.5,1),box-shadow .3s}
.cardbox.sw-out{transition:transform .18s ease-in,opacity .18s;opacity:.2}
.sw-edge{position:fixed;top:0;bottom:0;width:22vw;max-width:220px;z-index:4;pointer-events:none;opacity:0;display:flex;align-items:center;transition:opacity .08s}
.sw-edge span{font-weight:700;color:#fff;padding:8px 14px;border-radius:999px;font-size:.95rem;transition:transform .15s}
.sw-edge.l{left:0;background:linear-gradient(90deg,color-mix(in srgb,var(--again) 45%,transparent),transparent);justify-content:flex-start;padding-left:16px}
.sw-edge.r{right:0;background:linear-gradient(270deg,color-mix(in srgb,var(--good) 45%,transparent),transparent);justify-content:flex-end;padding-right:16px}
.sw-edge.l span{background:var(--again)}.sw-edge.r span{background:var(--good)}
.sw-edge.go span{transform:scale(1.15)}
/* 並べ替え */
.sort-btn{margin-left:auto}
.pl-hero{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
.sorting .pl-stack>.panel{cursor:default}
.sort-grip{display:flex;align-items:center;gap:6px;margin:-6px -6px 10px;padding:6px 10px;border-radius:8px;background:var(--surface2);color:var(--ink2);font-size:.8rem;cursor:grab;touch-action:none;user-select:none}
.sort-grip:active{cursor:grabbing}
.panel.sort-lift{box-shadow:0 22px 44px rgba(0,0,0,.25);transform:scale(1.015) rotate(-.4deg);opacity:.96;pointer-events:none}
.panel.sort-snap{transition:top .22s cubic-bezier(.3,1.3,.5,1),left .22s,transform .22s}
.sort-ph{border:2px dashed var(--line);border-radius:16px;background:color-mix(in srgb,var(--surface2) 60%,transparent)}
.sort-line{display:none;position:absolute;height:3px;border-radius:2px;background:var(--accent);z-index:59;pointer-events:none;box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 25%,transparent)}
/* 畳む */
.fold-btn{border:0;background:none;cursor:pointer;color:var(--muted);width:30px;height:30px;border-radius:8px;display:grid;place-items:center;margin-left:auto;flex:none}
.fold-btn:hover{background:var(--surface2);color:var(--ink)}
.fold-btn .ico{transition:transform .2s}
.panel.folded .fold-btn .ico{transform:rotate(-90deg)}
.panel.folded{padding-top:12px;padding-bottom:12px}
.panel.folded>:not(.fold-hd):not(.sort-grip){display:none!important}
.panel.folded .fold-hd{margin:0}
.panel.folded h2{font-size:1.02rem;color:var(--ink2)}
/* おやつ */
.fd-col{display:flex;flex-direction:column;min-width:0}
.fd-tray{display:flex;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap}
.fd-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;border:1.5px solid var(--line);background:var(--surface);color:var(--gold);cursor:grab;touch-action:none;user-select:none;transition:transform .12s}
.fd-chip b{font-size:.75rem;font-family:"DotGothic16",sans-serif;color:var(--ink2)}
.fd-chip small{font-size:.75rem;color:var(--ink)}
.fd-chip:hover{transform:translateY(-2px)}
.fd-chip.fd-src{opacity:.35}
.fd-ghost{position:fixed;z-index:80;pointer-events:none;transform:scale(1.15) rotate(-6deg);box-shadow:0 10px 22px rgba(0,0,0,.25);background:var(--surface)}
.fd-ghost.fd-back{transition:left .28s cubic-bezier(.3,1.5,.5,1),top .28s cubic-bezier(.3,1.5,.5,1),transform .28s;transform:none}
.fd-over{outline:3px solid #ffd447;outline-offset:3px;border-radius:12px;filter:brightness(1.08)}
@media (prefers-reduced-motion: reduce){.sd-fab,.sd-item,.sd-ring,.cardbox.sw-back,.panel.sort-snap,.fd-ghost.fd-back{transition:none!important}}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);
try { route(true); } catch(e){}
})();
