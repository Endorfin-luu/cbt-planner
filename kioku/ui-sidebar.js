/* ============================================================
   Kioku — 左のサイドバー（上のタブの置きかえ）
   - 優先度順に3つのまとまり：勉強（今日・学習・記録・計画）／ごほうび（ペット・ゲーム）／管理（カード管理）、下に設定
   - 統合：記録＝問題演習（QB の記録）・進捗・統計・実力、カード管理＝閲覧・追加。中では上にサブタブ（下線が滑るマジックライン）
   - アイコンは icons.js の自作の線画（絵文字は使わない）
   - 非表示・並べ替え：「✎ 編集」で目のボタンで隠す／つかんで同じまとまりの中で並べ替え（持ち上げ・挿入位置の線）。
     初期状態では「実力」（QB の記録から出す実力。QB を Kioku に記録していないあいだは空）を隠す。S.conf.nav に保存（端末間で同期）
   - 13 折りたたみサイドバー：広い画面では「«」でアイコンだけに畳む（端末ごとに保存）
   - 09 プッシュメニュー：狭い画面では左上の☰（×に変わる）でサイドバーが横から出て、本文を右へ押し出す
   - 06 マジックライン：選んでいる項目の印がサイドバーの中を上下に滑る
   - 「学習」には今日の残り（新規＋学習中＋復習）のバッジ
   ui-motion.js の後、ui-more.js の前に読み込む
   ============================================================ */
"use strict";
(function(){
const ITEMS = {
  today:    { ic: "home", name: "今日", views: ["today"] },
  decks:    { ic: "cards", name: "学習", views: ["decks", "overview", "study"], hint: "デッキのカードを解く" },
  records:  { ic: "chart", name: "記録", views: ["drill", "progress", "stats", "power"], sub: [["drill", "問題演習"], ["progress", "進捗"], ["stats", "統計"], ["power", "実力"]], hint: "QB の記録と、進み具合・統計" },
  plan:     { ic: "calendar", name: "計画", views: ["plan"], hint: "国試までのロードマップ" },
  pet:      { ic: "paw", name: "ペット", views: ["pet"], hint: "ミッション・おでかけ・図鑑" },
  hospital: { ic: "game", name: "ゲーム", views: ["hospital"], hint: "プレイ券で遊ぶ" },
  cards:    { ic: "pen", name: "カード管理", views: ["browse", "add"], sub: [["browse", "閲覧"], ["add", "追加"]] },
  settings: { ic: "gear", name: "設定", views: ["settings"] }
};
// 優先度順：毎日の勉強 → ごほうび → 管理。問題演習は「記録」の中（QB を解いた記録をつける場所なので）
const SECTIONS = [["study", "勉強", ["today", "decks", "records", "plan"]], ["fun", "ごほうび", ["pet", "hospital"]], ["admin", "管理", ["cards"]]];
const FIXED = ["today", "settings"]; // 隠せない
function conf(){
  const c = (S.conf.nav ||= {});
  if (!c.hidden) c.hidden = ["power"];
  c.order ||= {};
  return c;
}
const isHidden = id => conf().hidden.includes(id);
const subsOf = id => (ITEMS[id].sub || []).filter(([v]) => !isHidden(v));
const ordered = (sec, ids) => { const o = conf().order[sec] || []; return ids.slice().sort((a, b) => (o.indexOf(a) + 1 || 99) - (o.indexOf(b) + 1 || 99)); };
const itemOfView = v => Object.keys(ITEMS).find(k => ITEMS[k].views.includes(v)) || null;
const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch(e){} } };

/* ---------- 骨組み ---------- */
const side = h("aside", { class: "side", "aria-label": "メニュー" });
const shade = h("div", { class: "side-shade" });
const burger = h("button", { class: "sburger", "aria-label": "メニュー", "aria-expanded": "false" }, h("i"), h("i"), h("i"));
document.body.prepend(side); document.body.append(shade);
document.querySelector(".topbar")?.prepend(burger);
document.body.classList.add("has-side");
if (store.get("kioku.sideMini") === "1") document.body.classList.add("side-mini");
let editing = false;
const syncEl = document.getElementById("sync");
// スマホ：サイドバーは閉じているので、同期の状態を上のバーにも点で出す（タップで今すぐ同期）
const msync = h("button", { class: "msync", "aria-label": "同期の状態", onclick: () => { toast(syncEl?.title || "同期"); if (typeof syncNow === "function") syncNow(); } }, h("span", { class: "dot" }));
document.querySelector(".topbar")?.append(msync);
if (syncEl){ const mirror = () => { msync.className = "msync " + syncEl.className.replace(/\bsync\b/, "").trim(); msync.title = syncEl.title; }; mirror(); new MutationObserver(mirror).observe(syncEl, { attributes: true, attributeFilter: ["class", "title"] }); }

function badgeDecks(){
  try { const idx = buildIndex(); let n = 0; for (const d of visibleRootDecks()){ const c = deckCounts(d.id, idx); n += c.n + c.l + c.r; } return n; } catch(e){ return 0; }
}
function badgeOf(id){
  if (id === "decks") return badgeDecks();
  if (id === "pet") try { return window.Game && Game.claimable ? Game.claimable() : 0; } catch(e){ return 0; }
  return 0;
}
function render(){
  const cur = itemOfView(typeof currentView !== "undefined" ? currentView : "");
  side.innerHTML = "";
  side.append(h("div", { class: "side-hd" },
    h("div", { class: "brand", "data-go": "today" }, h("span", { class: "logo" }, "記"), h("span", { class: "side-txt" }, "Kioku")),
    h("button", { class: "side-mini-btn", "aria-label": "畳む／広げる", title: "畳む／広げる", onclick: () => { const on = !document.body.classList.contains("side-mini"); document.body.classList.toggle("side-mini", on); store.set("kioku.sideMini", on ? "1" : "0"); setTimeout(place, 260); } }, ICO("chevL", 18))));
  const nav = h("nav", { class: "side-nav" });
  const marker = h("span", { class: "side-mark" }); nav.append(marker);
  const itemBtn = id => {
    const it = ITEMS[id], hid = isHidden(id);
    if (hid && !editing) return null;
    const subs = subsOf(id);
    const b = h("button", { class: "side-it" + (cur === id ? " on" : "") + (hid ? " hid" : ""), "data-id": id, title: it.name + (it.hint ? `（${it.hint}）` : ""),
      onclick: e => { if (editing) return; closePush(); go(it.sub ? (subs[0] || it.sub[0])[0] : id); } },
      h("span", { class: "side-ic" }, ICO(it.ic, 20)), h("span", { class: "side-txt" }, it.name),
      !editing ? (n => n ? h("span", { class: "side-badge" + (id === "pet" ? " gold" : "") }, n > 999 ? "999+" : String(n)) : null)(badgeOf(id)) : null,
      editing && !FIXED.includes(id) ? h("span", { class: "side-eye", title: hid ? "表示する" : "隠す", onclick: e => { e.stopPropagation(); toggleHide(id); } }, ICO(hid ? "eyeOff" : "eye", 16)) : null,
      editing ? h("span", { class: "side-grip", title: "つかんで並べ替え" }, ICO("grip", 16)) : null);
    if (cur === id) b._on = true;
    const wrap = [b];
    // 統合した中身（記録・カード）：編集中はサブ項目の表示／非表示も
    if (editing && it.sub) for (const [v, nm] of it.sub) wrap.push(h("div", { class: "side-sub" + (isHidden(v) ? " hid" : "") }, h("span", { class: "side-txt" }, "└ " + nm),
      h("span", { class: "side-eye", onclick: () => toggleHide(v) }, ICO(isHidden(v) ? "eyeOff" : "eye", 15))));
    return wrap;
  };
  for (const [sec, title, ids] of SECTIONS){
    const list = ordered(sec, ids).map(itemBtn).filter(Boolean).flat();
    if (!list.length) continue;
    const box = h("div", { class: "side-sec", "data-sec": sec }, h("div", { class: "side-st" }, h("span", { class: "side-txt" }, title)), ...list);
    nav.append(box);
  }
  side.append(nav);
  side.append(h("div", { class: "side-ft" },
    ...[itemBtn("settings")].flat().filter(Boolean),
    h("button", { class: "side-it side-edit" + (editing ? " on" : ""), title: "並べ替え・非表示", onclick: () => { editing = !editing; render(); } }, h("span", { class: "side-ic" }, ICO(editing ? "check" : "list", 18)), h("span", { class: "side-txt" }, editing ? "編集を終わる" : "並べ替え・非表示")),
    h("div", { class: "side-sync" })));
  if (editing) enableSort(nav);
  // 同期の表示（#sync そのもの）をサイドバーの下へ移す
  const ss = side.querySelector(".side-sync"); if (syncEl && ss) ss.append(syncEl);
  requestAnimationFrame(place);
}
function place(){
  const nav = side.querySelector(".side-nav"), mk = side.querySelector(".side-mark"), on = side.querySelector(".side-nav .side-it.on");
  if (!nav || !mk) return;
  if (!on){ mk.style.opacity = "0"; return; }
  const top = on.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop;
  mk.style.opacity = "1"; mk.style.transform = `translateY(${top}px)`; mk.style.height = on.offsetHeight + "px";
}
function toggleHide(id){
  const c = conf(); const i = c.hidden.indexOf(id);
  if (i >= 0) c.hidden.splice(i, 1); else c.hidden.push(id);
  markDirty(); render(); subtabs();
}

/* ---------- 並べ替え（同じまとまりの中） ---------- */
function enableSort(nav){
  nav.querySelectorAll(".side-sec").forEach(sec => {
    sec.querySelectorAll(".side-it .side-grip").forEach(grip => {
      const it = grip.closest(".side-it");
      grip.addEventListener("pointerdown", e => {
        e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId);
        const line = h("div", { class: "side-line" }); sec.append(line);
        it.classList.add("lift");
        let before = null;
        const move = ev => {
          const others = [...sec.querySelectorAll(":scope > .side-it")].filter(x => x !== it);
          before = others.find(o => { const r = o.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; }) || null;
          const sr = sec.getBoundingClientRect(), y = before ? before.getBoundingClientRect().top - sr.top - 2 : (others.length ? others.at(-1).getBoundingClientRect().bottom - sr.top + 1 : 30);
          line.style.top = y + "px"; line.style.display = "block";
          it.style.transform = `translateY(${ev.clientY - e.clientY}px) scale(1.03)`;
        };
        const up = () => {
          grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", up);
          line.remove(); it.classList.remove("lift"); it.style.transform = "";
          const ids = [...sec.querySelectorAll(":scope > .side-it")].map(x => x.dataset.id).filter(x => x !== it.dataset.id);
          const at = before ? ids.indexOf(before.dataset.id) : ids.length; ids.splice(at, 0, it.dataset.id);
          conf().order[sec.dataset.sec] = ids; markDirty(); render();
        };
        grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up);
      });
    });
  });
}

/* ---------- サブタブ（記録・カード） ---------- */
function subtabs(){
  document.querySelectorAll(".subtabs").forEach(x => x.remove());
  const v = typeof currentView !== "undefined" ? currentView : "", id = itemOfView(v);
  if (!id || !ITEMS[id].sub) return;
  const subs = subsOf(id); if (subs.length < 2 && !(subs.length === 1 && subs[0][0] !== v)) return;
  const main = document.getElementById("view");
  const bar = h("div", { class: "subtabs" }, ...subs.map(([sv, nm]) => h("button", { class: sv === v ? "on" : "", onclick: () => go(sv) }, nm)), h("span", { class: "subtabs-line" }));
  main.prepend(bar);
  requestAnimationFrame(() => { const on = bar.querySelector("button.on"), ln = bar.querySelector(".subtabs-line"); if (on && ln){ ln.style.width = on.offsetWidth + "px"; ln.style.transform = `translateX(${on.offsetLeft}px)`; } });
}

/* ---------- プッシュメニュー（狭い画面） ---------- */
function openPush(){ document.body.classList.add("side-open"); burger.classList.add("x"); burger.setAttribute("aria-expanded", "true"); render(); }
function closePush(){ document.body.classList.remove("side-open"); burger.classList.remove("x"); burger.setAttribute("aria-expanded", "false"); }
burger.addEventListener("click", () => document.body.classList.contains("side-open") ? closePush() : openPush());
shade.addEventListener("click", closePush);
document.addEventListener("keydown", e => { if (e.key === "Escape") closePush(); });
// 画面の左端から右へなぞると開く／サイドバーを左へなぞると閉じる
let sx = null;
document.addEventListener("touchstart", e => { const t = e.touches[0]; sx = (t.clientX < 18 || document.body.classList.contains("side-open")) ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
document.addEventListener("touchend", e => { if (!sx) return; const t = e.changedTouches[0], dx = t.clientX - sx.x, dy = Math.abs(t.clientY - sx.y); if (dy < 60){ if (dx > 60 && sx.x < 18) openPush(); if (dx < -60) closePush(); } sx = null; }, { passive: true });

/* ---------- 画面が変わったら ---------- */
const after = () => { render(); subtabs(); };
window.addEventListener("hashchange", () => setTimeout(after, 0));
// route(true) で同じ画面を描き直したときにもサブタブを付け直す
let rq = 0;
new MutationObserver(() => { if (!document.querySelector("#view > .subtabs")) subtabs(); cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { if (!editing) render(); }); }).observe(document.getElementById("view"), { childList: true }); // 画面を描くたびに、選択中の印と「学習」のバッジも更新
window.addEventListener("resize", place);
setInterval(() => { if (!editing && !document.hidden) { const b = side.querySelector(".side-badge"), n = badgeDecks(); if ((b ? b.textContent : "") !== (n ? String(n) : "")) render(); } }, 20000);
setTimeout(after, 0);

const css = `
:root{--side-w:216px;--side-mini:64px}
body.has-side .nav{display:none}
body.has-side .topbar .brand{display:none}
body.has-side{padding-left:var(--side-w);transition:padding-left .25s cubic-bezier(.3,1,.4,1)}
body.has-side.side-mini{padding-left:var(--side-mini)}
body.has-side main,body.has-side .topbar{transition:transform .3s cubic-bezier(.3,1,.4,1)}
body.has-side .topbar{min-height:44px}
.side{position:fixed;left:0;top:0;bottom:0;width:var(--side-w);z-index:25;background:var(--surface);border-right:1px solid var(--line);display:flex;flex-direction:column;transition:width .25s cubic-bezier(.3,1,.4,1),transform .3s cubic-bezier(.3,1,.4,1);overflow:hidden}
body.side-mini .side{width:var(--side-mini)}
.side-hd{display:flex;align-items:center;gap:4px;padding:10px 10px 6px 14px;min-height:50px}
.side-hd .brand{margin:0;flex:1;min-width:0}
.side-mini-btn{border:0;background:none;cursor:pointer;width:28px;height:28px;border-radius:7px;color:var(--ink2);font-size:1rem;flex:none}
.side-mini-btn:hover{background:var(--surface2)}
.side-mini-btn .ico{transition:transform .25s}
body.side-mini .side-mini-btn .ico{transform:rotate(180deg)}
body.side-mini .side-hd{flex-direction:column;padding:10px 6px}
.side-nav{position:relative;flex:1;overflow-y:auto;overflow-x:hidden;padding:4px 8px}
.side-sec{position:relative;margin-bottom:10px}
.side-st{font-size:.68rem;color:var(--muted);font-weight:700;letter-spacing:.04em;padding:6px 10px 4px;white-space:nowrap;height:24px}
body.side-mini .side-st{visibility:hidden;height:8px;padding:0}
.side-it{position:relative;z-index:1;display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;cursor:pointer;padding:9px 10px;border-radius:10px;color:var(--ink2);font-size:.92rem;text-align:left;white-space:nowrap;transition:background .12s,color .12s}
.side-it:hover{background:var(--surface2)}
.side-it.on{color:var(--accent);font-weight:700}
.side-it.hid{opacity:.45}
.side-it.lift{z-index:3;background:var(--surface);box-shadow:0 8px 20px rgba(0,0,0,.18);transition:none}
.side-ic{width:24px;display:flex;justify-content:center;flex:none}
.side-txt{overflow:hidden;text-overflow:ellipsis;transition:opacity .15s}
body.side-mini .side-txt{opacity:0;width:0}
.side-badge{margin-left:auto;font-size:.7rem;font-weight:700;color:#fff;background:var(--accent);border-radius:999px;padding:1px 7px}
.side-badge.gold{background:var(--gold)}
.side-sec[data-sec=fun] .side-it.on{color:var(--gold)}
.side-sec[data-sec=admin] .side-it.on{color:var(--slate)}
body.side-mini .side-badge{position:absolute;top:3px;right:3px;padding:0 5px;font-size:.6rem}
.side-mark{position:absolute;left:8px;right:8px;top:0;border-radius:10px;background:var(--accent-soft);transition:transform .3s cubic-bezier(.3,1.3,.5,1),height .3s,opacity .2s;pointer-events:none;z-index:0}
.side-mark::before{content:"";position:absolute;left:0;top:8px;bottom:8px;width:3px;border-radius:2px;background:var(--accent)}
.side-eye{margin-left:auto;cursor:pointer;font-size:.9rem}
.side-grip{cursor:grab;color:var(--muted);touch-action:none;padding:0 2px}
.side-sub{display:flex;align-items:center;gap:6px;padding:3px 10px 3px 40px;font-size:.8rem;color:var(--ink2)}
.side-sub.hid{opacity:.45}
.side-line{display:none;position:absolute;left:10px;right:10px;height:3px;border-radius:2px;background:var(--accent);z-index:4}
.side-ft{border-top:1px solid var(--line);padding:6px 8px 10px}
.side-edit{font-size:.82rem}
.side-sync{padding:4px 12px 0}
.side-sync .sync{margin:0;font-size:.72rem;white-space:nowrap}
body.side-mini .side-sync .sync .txt{display:none}
@media (min-width:721px){body.has-side .topbar{display:none}}
.subtabs{position:relative;display:flex;gap:4px;margin:-6px 0 16px;border-bottom:1px solid var(--line)}
.subtabs button{border:0;background:none;padding:8px 14px;cursor:pointer;color:var(--ink2);font-size:.92rem}
.subtabs button.on{color:var(--accent);font-weight:700}
.subtabs-line{position:absolute;left:0;bottom:-1px;height:3px;border-radius:2px;background:var(--accent);transition:transform .3s cubic-bezier(.3,1.3,.5,1),width .3s}
.msync{display:none;margin-left:auto;border:0;background:none;cursor:pointer;padding:8px;line-height:0}
.msync .dot{display:block;width:9px;height:9px;border-radius:50%;background:var(--muted)}
.msync.ok .dot{background:var(--rev)}.msync.err .dot{background:var(--learn);box-shadow:0 0 0 3px color-mix(in srgb,var(--learn) 25%,transparent)}.msync.busy .dot{background:#d89a1d}
.sburger{display:none;position:relative;width:34px;height:34px;border:0;background:none;cursor:pointer;flex:none}
.sburger i{position:absolute;left:8px;width:18px;height:2px;border-radius:1px;background:var(--ink);transition:transform .25s,opacity .2s,top .25s}
.sburger i:nth-child(1){top:11px}.sburger i:nth-child(2){top:16px}.sburger i:nth-child(3){top:21px}
.sburger.x i:nth-child(1){top:16px;transform:rotate(45deg)}.sburger.x i:nth-child(2){opacity:0}.sburger.x i:nth-child(3){top:16px;transform:rotate(-45deg)}
.side-shade{display:none}
@media (max-width:720px){
  body.has-side,body.has-side.side-mini{padding-left:0}
  body.has-side .topbar .brand{display:flex}
  .sburger{display:block}
  .msync{display:block}
  .side,body.side-mini .side{width:var(--side-w);transform:translateX(-100%)}
  body.side-mini .side-txt{opacity:1;width:auto}
  body.side-mini .side-st{visibility:visible;height:24px;padding:6px 10px 4px}
  .side-mini-btn{display:none}
  body.side-open .side{transform:none;box-shadow:8px 0 30px rgba(0,0,0,.2)}
  body.side-open main,body.side-open .topbar{transform:translateX(var(--side-w))}   /* 本文を押し出す */
  body.side-open{overflow:hidden}
  .side-shade{display:block;position:fixed;inset:0;z-index:24;background:rgba(0,0,0,.25);opacity:0;pointer-events:none;transition:opacity .25s}
  body.side-open .side-shade{opacity:1;pointer-events:auto}
  .topbar.hide{transform:translateY(-100%)}
}
/* 共通の見た目の調整：見出しのアイコン、ノルマのアイコン、パネル */
.h-ic{color:var(--accent)}
.pl-q-ic{color:var(--accent);display:flex;align-items:center;justify-content:center}
.pl-q-ic.ok{color:var(--good)}
.panel{border-color:color-mix(in srgb,var(--line) 85%,transparent)}
.panel h2{letter-spacing:.01em}
.pl-hero h1{font-size:1.65rem}
.btn{transition:background .12s,border-color .12s,transform .12s}
.btn:not(:disabled):active{transform:translateY(1px)}
.btn.sm{display:inline-flex;align-items:center;gap:4px}
@media (prefers-reduced-motion: reduce){.side,.side-mark,.subtabs-line,body.has-side main,body.has-side .topbar{transition:none!important}}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);
})();
