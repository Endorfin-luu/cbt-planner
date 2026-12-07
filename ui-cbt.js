/* ============================================================
   QB Planner（CBT 用）— 見た目とまとめ方の見直し（Kioku に合わせる）
   - 配色：和紙の地＋藍（ライト）／墨色の地（ダーク）。ネオンの光彩をやめて落ち着いた色に
   - 文字：BIZ UDPゴシック（本文）＋BIZ UDP明朝（見出し）
   - 絵文字 → 自作の線画アイコン（kioku/icons.js）。画面に出た絵文字をその場で置きかえる
   - タブ：ホーム／記録（ダッシュボード・IRT・模試・バッジ…）／科目／設定（データ・ホームの表示）。
     「対策」に入っていたバッジは記録へ、データ管理とホームの表示設定は「設定」へ
   - 広い画面：下のタブを左のサイドバーにして本文を広げる。狭い画面：下のタブのまま、選択中の印が滑る（マジックライン）
   - CBT は終わったので、上のカウントダウンは「CBT 終了」に。国試の記録は Kioku へ案内
   index.html の最後に読み込む（kioku/icons.js が先）
   ============================================================ */
"use strict";
(function(){
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (const k of kids.flat()) if (k != null && k !== false) e.append(k); return e; };

/* ---------- 文字と配色 ---------- */
const fonts = document.createElement("link");
fonts.rel = "stylesheet"; fonts.href = "https://fonts.googleapis.com/css2?family=BIZ+UDPGothic:wght@400;700&family=BIZ+UDPMincho:wght@400;700&display=swap";
document.head.append(fonts);
const DARK = "--bg:#121418;--s1:#1b1e24;--s2:#22262d;--s3:#2a2f37;--border:#323843;--text:#e9ecf1;--dim:#9aa2ae;--blue:#86a9e6;--green:#63c08f;--orange:#e9a05a;--red:#f07b72;--yellow:#e2b457;--purple:#a99be0;--teal:#6cc5b8;--green-ink:#63c08f;--red-ink:#f07b72;--accent-soft:#1e2a3d;--gold-soft:#2e2717;";
const LIGHT = "--bg:#f3f0e9;--s1:#ffffff;--s2:#f8f6f1;--s3:#efebe3;--border:#e2ddd2;--text:#1f2329;--dim:#5d6470;--blue:#2d5a98;--green:#2c8459;--orange:#cf6a2c;--red:#c73c3c;--yellow:#bf8a1f;--purple:#6a55b0;--teal:#1f8a80;--green-ink:#23704a;--red-ink:#a83030;--accent-soft:#e8eef8;--gold-soft:#fbf1dc;";

const css = `
:root{${DARK}}
@media (prefers-color-scheme: light){:root:not([data-theme='dark']){${LIGHT}}}
[data-theme='light']{${LIGHT}}
[data-theme='dark']{${DARK}}
:root{--f-body:"BIZ UDPGothic","Hiragino Sans","Yu Gothic",system-ui,sans-serif;--f-head:"BIZ UDPMincho","Hiragino Mincho ProN","Yu Mincho",serif;--side-w:208px}
html body,html body *{font-family:var(--f-body)!important}
html body .ct,html body .hdr h1,html body .modal h2,html body .modal h3{font-family:var(--f-head)!important}
body{font-variant-numeric:tabular-nums}
body::before{display:none!important}
.hdr,.nav{background:color-mix(in srgb,var(--s1) 94%,transparent)!important;box-shadow:none}
.hdr h1 em{color:var(--blue)!important}
html[data-theme] .today-card,html .today-card{background:var(--accent-soft)!important;border-color:color-mix(in srgb,var(--blue) 25%,var(--border))!important}
.card{border-color:var(--border)!important;box-shadow:0 1px 2px rgba(31,35,41,.04),0 6px 18px rgba(31,35,41,.05)}
.cbt-pill{animation:none!important;display:inline-flex;align-items:center;gap:4px}
.cbt-pill.done{background:var(--s2)!important;border-color:var(--border)!important;color:var(--dim)!important}
.ico{display:inline-flex;align-items:center;justify-content:center;line-height:0;vertical-align:-.2em;flex:none}
.ico svg{display:block}
.ct .ico{color:var(--blue);margin-right:2px}
.ico.c-green{color:var(--green)}.ico.c-red{color:var(--red)}.ico.c-yellow{color:var(--yellow)}.ico.c-orange{color:var(--orange)}
.ico.c-gold{color:#c9962e}.ico.c-silver{color:#8e98a6}.ico.c-bronze{color:#b0703f}
/* ネオンの光彩とグラデーションをやめて、落ち着いた単色に */
.bank-seg-btn.active,.round-seg-btn.active,.round-seg-mini.done{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--c) 55%,transparent)!important;background:color-mix(in srgb,var(--c) 11%,var(--s1))!important;color:var(--c)!important}
.bank-seg-btn[data-bank="qb"]{--c:var(--red)}.bank-seg-btn[data-bank="orig"]{--c:var(--teal)}.bank-seg-btn[data-bank="monte"]{--c:var(--purple)}
.round-seg-btn[data-round="1"],.round-seg-mini.r1{--c:var(--blue)}.round-seg-btn[data-round="2"],.round-seg-mini.r2{--c:var(--purple)}.round-seg-btn[data-round="3"],.round-seg-mini.r3{--c:var(--orange)}.round-seg-btn[data-round="4"],.round-seg-mini.r4{--c:var(--teal)}
.save-btn,.timer-btn.start{background:var(--green)!important;color:#fff!important}
.timer-btn.start.paused{background:var(--yellow)!important;color:#fff!important}
.modal-btn,.add-btn,.cd-btn.primary,.level-badge,.reco-btn{background:var(--blue)!important;color:#fff!important;box-shadow:none!important}
.review-done-btn,.sp-btn{background:var(--orange)!important;color:#fff!important}
.sprint-card{background:color-mix(in srgb,var(--red) 7%,var(--s1))!important}
.badge-cell.earned{background:var(--gold-soft)!important;border-color:color-mix(in srgb,var(--yellow) 45%,transparent)!important}
.level-card,.reco-card{background:var(--accent-soft)!important}
.level-bar-fill{background:var(--blue)!important}
.sprint-bar .pb-fill{background:var(--orange)!important}
.tips-fold summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:4px;margin:0!important}
.tips-fold summary::-webkit-details-marker{display:none}
.tips-fold summary::after{content:"";margin-left:auto;width:7px;height:7px;border-right:1.5px solid var(--dim);border-bottom:1.5px solid var(--dim);transform:rotate(45deg);transition:transform .2s}
.tips-fold[open] summary::after{transform:rotate(-135deg)}
.tips-fold[open] summary{margin-bottom:10px!important}
/* 下のタブ：マジックライン */
.nb::after{display:none!important}
.nb .ic{font-size:0;line-height:0}
.nav .mline{position:absolute;top:0;left:0;height:2.5px;border-radius:0 0 2px 2px;background:var(--blue);transition:transform .3s cubic-bezier(.3,1.3,.5,1),width .3s}
.nav-brand{display:none}
.cbt-done{margin:0 0 12px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--yellow) 35%,var(--border));background:var(--gold-soft);font-size:12.5px;line-height:1.6;display:flex;gap:10px;align-items:flex-start}
.cbt-done a{color:var(--blue);font-weight:700}
.cbt-done button{margin-left:auto;border:0;background:none;color:var(--dim);cursor:pointer;padding:2px}
/* 広い画面：左のサイドバー */
@media (min-width:900px){
  body{max-width:none!important;padding-left:var(--side-w)}
  .hdr>*,#main-content,#skeleton{max-width:720px;margin-left:auto!important;margin-right:auto!important}
  .scroll{padding-bottom:40px!important}
  .nav{left:0!important;top:0;bottom:0;transform:none!important;width:var(--side-w)!important;max-width:none!important;flex-direction:column;justify-content:flex-start;gap:2px;padding:16px 10px!important;border-top:0!important;border-right:1px solid var(--border)}
  .nav-brand{display:flex;align-items:center;gap:8px;padding:4px 10px 18px;font-family:var(--f-head)!important;font-weight:700;font-size:17px;color:var(--text)}
  .nav-brand .logo{width:24px;height:24px;border-radius:6px;background:var(--blue);color:#fff;display:grid;place-items:center;font-size:13px}
  .nb{flex:none!important;flex-direction:row!important;justify-content:flex-start!important;gap:10px!important;padding:10px 12px!important;font-size:14px!important;border-radius:10px;position:relative;z-index:1}
  .nb:hover{background:var(--s2)}
  .nb.active{color:var(--blue);font-weight:700}
  .nav .mline{left:10px;right:10px;width:auto!important;top:0;height:auto;border-radius:10px;background:var(--accent-soft);z-index:0}
  .nav .mline::before{content:"";position:absolute;left:0;top:9px;bottom:9px;width:3px;border-radius:2px;background:var(--blue)}
}
@media (prefers-reduced-motion: reduce){.nav .mline{transition:none}}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);

/* ---------- 絵文字 → 自作アイコン ---------- */
const MAP = {
  "🏠": "home", "📝": "pen", "📚": "book", "🧠": "brain", "🎯": "target", "✅": ["checkCircle", "c-green"], "⚠️": ["alert", "c-orange"], "⚠": ["alert", "c-orange"],
  "🧊": "ice", "🔥": ["flame", "c-orange"], "🎉": "party", "🟢": ["dot", "c-green"], "🔴": ["dot", "c-red"], "🟡": ["dot", "c-yellow"], "📅": "calendar", "🗓️": "calendar", "🗓": "calendar",
  "🔒": "lock", "📈": "trendUp", "📉": "trendDown", "🚨": ["alert", "c-red"], "🔔": "bell", "☀️": "sun", "🌤": "sun", "🌤️": "sun", "🌙": "moon", "🛡": "shield", "🛡️": "shield",
  "📌": "pin", "💪": "bolt", "💡": "bulb", "🏆": "trophy", "🍅": "clock", "⏱": "clock", "⏱️": "clock", "🧭": "compass", "🧩": "puzzle", "🚀": "rocket", "📊": "chart",
  "🏅": "medal", "🥇": ["medal", "c-gold"], "🥈": ["medal", "c-silver"], "🥉": ["medal", "c-bronze"], "⬇️": "download", "⬆️": "upload", "⚔️": "swords", "☕": "coffee",
  "🧮": "list", "🛠": "gear", "🛠️": "gear", "🛟": "shield", "🗂": "board", "🗂️": "board", "🔬": "search", "🔍": "search", "🔄": "repeat", "🔁": "repeat", "📴": "wifiOff",
  "📘": "book", "📗": "book", "💾": "save", "💼": "bag", "💯": "star", "⚙️": "gear", "⚙": "gear", "🌡️": "thermo", "🌡": "thermo", "🎲": "dice", "📋": "list", "✨": "sparkle",
  "📖": "book", "🗒": "memo", "🗒️": "memo", "⭐": "star", "🌟": "star", "👍": "check", "🙌": "party", "😊": "sparkle", "🏁": "flag", "⏰": "clock", "🧪": "search", "🩺": "steth", "▶️": "play"
};
const keys = Object.keys(MAP).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const RE = new RegExp("(" + keys.join("|") + ")\\uFE0F?", "gu");
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT", "OPTION", "TITLE", "NOSCRIPT"]);
function iconFor(e, ctx){
  const m = MAP[e]; const [name, cls] = Array.isArray(m) ? m : [m, ""];
  const size = ctx && ctx.closest && ctx.closest(".nb") ? 21 : ctx && ctx.closest && ctx.closest(".ct") ? 17 : 15;
  return ICO(name, size, cls);
}
function fixText(node){
  const t = node.nodeValue; if (!t || !RE.test(t)) return; RE.lastIndex = 0;
  const p = node.parentNode; if (!p || SKIP.has(p.nodeName) || p.closest?.(".ico")) return;
  const frag = document.createDocumentFragment(); let last = 0;
  t.replace(RE, (m, e, off) => { if (off > last) frag.append(t.slice(last, off)); frag.append(iconFor(e, p)); last = off + m.length; return m; });
  if (last < t.length) frag.append(t.slice(last));
  p.replaceChild(frag, node);
}
function sweep(root){
  if (!root) return;
  if (root.nodeType === 3){ fixText(root); return; }
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const list = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (RE.test(n.nodeValue)){ RE.lastIndex = 0; list.push(n); }
  list.forEach(fixText);
}
let queued = new Set(), pending = false;
new MutationObserver(ms => {
  for (const m of ms){ if (m.type === "characterData") queued.add(m.target); else m.addedNodes.forEach(n => queued.add(n)); }
  if (pending) return; pending = true;
  queueMicrotask(() => { pending = false; const q = [...queued]; queued = new Set(); q.forEach(n => n.isConnected && sweep(n)); });
}).observe(document.body, { childList: true, subtree: true, characterData: true });
sweep(document.body);
// ボタンの title に入った絵文字も取る
$$("[title]").forEach(e => e.title = e.title.replace(RE, "").trim());

/* ---------- タブの整理 ---------- */
const nav = $(".nav");
const tabBtn = id => $$(".nb").find(b => (b.getAttribute("onclick") || "").includes(`'${id}'`));
const setTab = (id, ic, label) => { const b = tabBtn(id); if (!b) return; b.innerHTML = ""; b.append(el("span", { class: "ic" }, ICO(ic, 21)), label); };
setTab("home", "home", "ホーム");
setTab("log", "chart", "記録");
setTab("subj", "book", "科目");
setTab("meta", "gear", "設定");
// 「対策」→「設定」：バッジは記録へ、ホームの表示設定は設定へ
const meta = $("#p-meta"), log = $("#p-log");
const badgeCard = $$("#p-meta .card").find(c => /バッジ/.test(c.textContent));
if (badgeCard && log) log.append(badgeCard);
const prefs = $("#homePrefsCard"); if (prefs && meta) meta.prepend(prefs);
// CBT の対策メモ（今すぐやること・周回戦略）は終わったので畳む
if (meta){
  const tips = [...meta.children].filter(c => c.classList.contains("sec") || c.classList.contains("tip-item"));
  if (tips.length){
    const det = el("details", { class: "card tips-fold" }, el("summary", { class: "ct" }, ICO("memo", 17), "CBT の対策メモ（周回戦略など）"));
    tips[0].before(det); tips.forEach(t => det.append(t));
  }
}
// 設定タブは、モードに関係なく出す（データ管理があるので）
tabBtn("meta")?.classList.remove("qb-only");
// 広い画面のサイドバーの見出し
if (nav){ nav.prepend(el("div", { class: "nav-brand" }, el("span", { class: "logo" }, "Q"), "QB Planner")); nav.append(el("span", { class: "mline" })); }

/* マジックライン（下のタブでは横、サイドバーでは縦に滑る） */
function place(){
  const on = $(".nb.active"), ln = $(".nav .mline"); if (!on || !ln) return;
  if (window.innerWidth >= 900){ ln.style.transform = `translateY(${on.offsetTop}px)`; ln.style.height = on.offsetHeight + "px"; ln.style.width = ""; }
  else { ln.style.height = ""; ln.style.width = (on.offsetWidth * .5) + "px"; ln.style.transform = `translateX(${on.offsetLeft + on.offsetWidth * .25}px)`; }
}
const origShow = window.showPanel;
if (typeof origShow === "function") window.showPanel = function(id, btn){ const r = origShow.apply(this, arguments); requestAnimationFrame(place); return r; };
window.addEventListener("resize", place);
new MutationObserver(() => requestAnimationFrame(place)).observe(nav || document.body, { subtree: true, attributes: true, attributeFilter: ["class", "style"] });
setTimeout(place, 50);

/* ---------- CBT が終わったあと ---------- */
const origCount = window.updateCountdown;
function afterCount(){
  const d = parseInt($("#dLeft")?.textContent || "", 10), pill = $(".cbt-pill");
  if (!pill || !(d <= 0)) return;
  if (pill.classList.contains("done")) return;
  const keep = $("#dLeft"); keep.hidden = true;   // 日付が変わったときの updateCountdown が使うので残す
  pill.classList.add("done"); pill.innerHTML = ""; pill.append(ICO("checkCircle", 14), "CBT 終了", keep);
}
if (typeof origCount === "function") window.updateCountdown = function(){ const r = origCount.apply(this, arguments); afterCount(); return r; };
setTimeout(afterCount, 300); setTimeout(afterCount, 2500);
// 国試の記録は Kioku で：ホームのいちばん上に案内（閉じたら出さない）
let hide = false; try { hide = localStorage.getItem("cbt_done_note") === "1"; } catch(e){}
const home = $("#p-home");
if (home && !hide && new Date() > new Date("2026-11-07")){
  const close = el("button", { "aria-label": "閉じる", title: "閉じる", onclick: () => { note.remove(); try { localStorage.setItem("cbt_done_note", "1"); } catch(e){} } }, ICO("close", 16));
  const note = el("div", { class: "cbt-done" }, ICO("flag", 18), el("div", {}, "CBT は 11/6 に終わりました。ここは CBT の記録として残しています。国試の勉強は ", el("a", { href: "kioku/" }, "Kioku"), " で記録しています。"), close);
  home.prepend(note);
}
})();
