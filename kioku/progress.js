"use strict";
/* ============================================================
   進捗 — 覚えたカードの数とデッキごとの進捗ゲージ
   カードの段階:
     未学習 = type 0
     学習中 = type 1（学習中）/ type 3（再学習中）
     覚えた = type 2（学習ステップを卒業して復習に入った）
       └ うち 定着 = 間隔21日以上（Anki の「成熟」）
   停止中（queue -1）は分母から外す。
   ============================================================ */
(function(){
const css = `
.pg-hero{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.pg-big{font-size:2.6rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.pg-big small{font-size:1rem;color:var(--ink2);font-weight:400;margin-left:4px}
.pg-gauge{display:flex;height:20px;border-radius:6px;overflow:hidden;background:var(--pb-0);gap:2px;box-shadow:inset 0 0 0 1px var(--pb-edge)}
.pg-gauge.thin{height:12px;border-radius:4px;gap:1px}
.pg-gauge>i{display:block;height:100%}
.pg-gauge>i:last-child{border-radius:0 4px 4px 0}
.pg-gauge.thin>i:last-child{border-radius:0 4px 4px 0}
.pg-gauge>i:first-child{border-radius:6px 0 0 6px}
.pg-gauge.thin>i:first-child{border-radius:4px 0 0 4px}
.pg-gauge>i:only-child{border-radius:6px}
.pg-tree{display:flex;flex-direction:column}
.pg-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.pg-row:last-child{border-bottom:0}
.pg-row .nm{display:flex;align-items:center;min-width:0;font-weight:700}
.pg-row .nm span.t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.pg-row .nm span.t:hover{color:var(--accent)}
.pg-row .pc{text-align:right;font-weight:700;font-variant-numeric:tabular-nums;font-size:1.25rem;display:flex;align-items:center;gap:8px}
.pg-row .sub{grid-column:1 / -1;display:flex;flex-direction:column;gap:5px}
.pg-row .cnt{font-size:.85rem;color:var(--ink2);font-variant-numeric:tabular-nums}
.pg-row .cnt b{font-size:1rem;color:var(--ink)}
.pg-badge{display:inline-block;font-size:.72rem;font-weight:700;padding:2px 8px;border-radius:5px;border:1.5px solid var(--pb-done);color:var(--pb-done);line-height:1.4;white-space:nowrap}
.pg-heat{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,13px);grid-auto-columns:13px;justify-content:start;gap:3px;overflow-x:auto;padding-bottom:2px}
.pg-heat i{display:block;width:13px;height:13px;border-radius:3px;background:var(--pg-0)}
.pg-heat i.l1{background:var(--pg-1)} .pg-heat i.l2{background:var(--pg-2)} .pg-heat i.l3{background:var(--pg-3)} .pg-heat i.l4{background:var(--pg-4)}
.pg-heat i.fut{background:transparent}
.pg-heat i.tdy{outline:2px solid var(--accent);outline-offset:1px}
.pg-ms{display:flex;flex-direction:column;gap:6px}
.dprog{margin:6px 0 2px 18px;max-width:440px;display:flex;align-items:center;gap:8px}
.dprog .pg-gauge{flex:1;min-width:80px}
.dprog .dn{font-size:.78rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--ink2)}
.dprog .dn b{color:var(--ink)}
/* スマホ：進み具合の行が表を押し広げて、新規・学習中・復習の数字が画面の外に出ていた（12/8） */
@media(max-width:640px){.dprog{flex-wrap:wrap;gap:2px 6px;margin-left:12px}.dprog .pg-gauge{min-width:40px;flex-basis:100%}.dprog .dn{font-size:.72rem}.decks th,.decks td{padding-left:5px;padding-right:5px}.decks th{white-space:nowrap;font-size:.68rem}}
.pg-legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.78rem;color:var(--ink2);margin:0 0 8px}
.pg-legend .sw{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
:root{--pb-m:#1f5fd6;--pb-y:#4f9bf2;--pb-l:#f2a33a;--pb-0:#e6e3db;--pb-edge:rgba(0,0,0,.08);--pb-done:#1f8a5b;--pg-0:#ebe9e3;--pg-1:#c4e5d0;--pg-2:#7cc49a;--pg-3:#1d7f47;--pg-4:#0f5730}
[data-theme="dark"]{--pb-m:#4d8dff;--pb-y:#86baff;--pb-l:#f5b553;--pb-0:#3a3c45;--pb-edge:rgba(255,255,255,.14);--pb-done:#5cc489;--pg-0:#2c2d33;--pg-1:#24553a;--pg-2:#2f8a57;--pg-3:#5cc489;--pg-4:#9be3b7}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);

// 段階ごとの色: 未学習=下地, 学習中=淡, 覚えた=中, 定着=濃（1色相の濃淡）
const STAGES = [["定着（21日以上）", "m", "var(--pb-m)"], ["覚えた", "y", "var(--pb-y)"], ["学習中", "l", "var(--pb-l)"]];
const MILESTONES = [10, 50, 100, 250, 500, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000, 15000, 20000];

function stageOf(c){
  if (c.queue === -1) return null;
  if (c.type === 0) return "n";
  if (c.type === 1 || c.type === 3) return "l";
  return c.ivl >= 21 ? "m" : "y";
}
const zero = () => ({ n: 0, l: 0, y: 0, m: 0, t: 0 });
// デッキごと（サブデッキ込み）の内訳
function deckTotals(){
  const own = {};
  for (const id in S.decks) own[id] = zero();
  for (const c of Object.values(S.cards)){ const s = stageOf(c), x = own[c.did]; if (!s || !x) continue; x[s]++; x.t++; }
  const memo = {};
  const sum = id => {
    if (memo[id]) return memo[id];
    const r = { ...own[id] };
    for (const k of childrenOf(id)){ const kk = sum(k.id); for (const f in r) r[f] += kk[f]; }
    return memo[id] = r;
  };
  for (const id in S.decks) sum(id);
  return memo;
}
const known = x => x.y + x.m;
const pct = x => x.t ? known(x) / x.t * 100 : 0;
const fmtPct = p => p > 0 && p < 1 ? "<1%" : Math.floor(p) + "%";

function gauge(x, thin){
  const g = h("div", { class: "pg-gauge" + (thin ? " thin" : ""), role: "img",
    "aria-label": `覚えた ${known(x)} / ${x.t} 枚（定着 ${x.m}・学習中 ${x.l}・未学習 ${x.n}）`,
    title: `定着 ${x.m}・覚えた ${x.y}・学習中 ${x.l}・未学習 ${x.n}` });
  if (x.t) for (const [, k, col] of STAGES) if (x[k]) g.append(h("i", { style: `width:${x[k] / x.t * 100}%;background:${col}` }));
  return g;
}

// カードが初めて「覚えた」（復習に入った）日。revlog の ivl > 0 が卒業
function firstKnownDays(){
  const m = new Map();
  for (const r of S.revlog){ if (r.ivl > 0 && !m.has(r.cid) && S.cards[r.cid]) m.set(r.cid, dayOf(r.id)); }
  return m;
}
function cardStreak(){
  if (typeof plStreak === "function" && typeof plCtx === "function"){
    try { const s = plStreak(plCtx()); return { cur: s.cur, best: s.best, note: "計画の連続記録（休み券込み）" }; } catch(e){ console.warn(e); }
  }
  const days = new Set(S.revlog.map(r => dayOf(r.id))), t = today();
  let cur = 0; for (let d = days.has(t) ? t : t - 1; days.has(d); d--) cur++;
  const sorted = [...days].sort((a, b) => a - b); let best = 0, run = 0;
  sorted.forEach((d, i) => { run = i && sorted[i-1] === d - 1 ? run + 1 : 1; best = Math.max(best, run); });
  return { cur, best, note: "カードを学習した日" };
}

function heatmap(){
  const t = today(), weeks = Math.max(12, Math.min(40, Math.floor((Math.min(window.innerWidth, 1000) - 90) / 16)));
  const per = {}; for (const r of S.revlog){ const d = dayOf(r.id); per[d] = (per[d] || 0) + 1; }
  // 列 = 週（日曜はじまり）。最後の列に今日を含める
  const wd = new Date(dayStartTs(t)).getDay();
  const start = t - wd - (weeks - 1) * 7;
  const vals = Object.entries(per).filter(([d]) => +d >= start).map(([, v]) => v).sort((a, b) => a - b);
  const q = p => vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * p))] : 1;
  const th = [q(.25), q(.5), q(.75)];
  const grid = h("div", { class: "pg-heat", role: "img", "aria-label": `過去${weeks}週の学習量` });
  let active = 0, total = 0;
  for (let d = start; d < start + weeks * 7; d++){
    const v = per[d] || 0;
    if (d > t){ grid.append(h("i", { class: "fut" })); continue; }
    if (v){ active++; total += v; }
    const lv = !v ? "" : v <= th[0] ? "l1" : v <= th[1] ? "l2" : v <= th[2] ? "l3" : "l4";
    grid.append(h("i", { class: lv + (d === t ? " tdy" : ""), title: `${fmtDate(dayStartTs(d))}：${v} 枚` }));
  }
  const legend = h("div", { class: "row small muted", style: "gap:4px;margin-top:8px;align-items:center" },
    `過去${weeks}週で ${active} 日・${total} 枚`, h("div", { class: "spacer" }), "少",
    ...["", "l1", "l2", "l3", "l4"].map(c => h("span", { class: "pg-heat", style: "display:inline-grid;grid-template-rows:1fr" }, h("i", { class: c }))), "多");
  return h("div", {}, grid, legend);
}

function viewProgress(main){
  const T = deckTotals(), t = today();
  const all = zero(); for (const d of visibleRootDecks()){ const x = T[d.id]; for (const f in all) all[f] += x[f]; }
  const fk = firstKnownDays();
  let week = 0, todayN = 0; const hist = Array(30).fill(0);
  for (const d of fk.values()){ if (d > t - 7) week++; if (d === t) todayN++; const i = 29 - (t - d); if (i >= 0 && i < 30) hist[i]++; }
  const sk = cardStreak();
  const reviews = S.revlog.length, time = S.revlog.reduce((a, r) => a + (r.time || 0), 0);

  main.append(h("div", { class: "row", style: "margin-bottom:14px" }, h("h1", { style: "margin:0" }, "進捗"), h("div", { class: "spacer" }),
    h("button", { class: "btn sm", onclick: () => go("stats") }, "詳しい統計 →")));

  // ヒーロー：覚えたカード
  const kn = known(all), next = MILESTONES.find(m => m > kn), prev = [...MILESTONES].reverse().find(m => m <= kn) || 0;
  const hero = h("div", { class: "panel" },
    h("div", { class: "pg-hero" },
      h("div", {}, h("div", { class: "muted small" }, "これまでに覚えたカード"),
        h("div", { class: "pg-big" }, kn.toLocaleString(), h("small", {}, `/ ${all.t.toLocaleString()} 枚`))),
      h("div", { style: "flex:1;min-width:200px" },
        h("div", { class: "row", style: "justify-content:space-between;margin-bottom:6px" },
          h("b", {}, `全体の ${fmtPct(pct(all))}`),
          h("span", { class: "muted small" }, week ? `この7日で +${week} 枚` : "この7日はまだ増えていません")),
        gauge(all),
        h("div", { class: "legendrow small", style: "margin-top:8px" },
          ...STAGES.map(([k, f, col]) => h("span", {}, h("span", { class: "sw", style: `background:${col}` }), `${k} ${all[f].toLocaleString()}`)),
          h("span", {}, h("span", { class: "sw", style: "background:var(--pg-0);outline:1px solid var(--line)" }), `未学習 ${all.n.toLocaleString()}`)))));
  if (next){
    const span = next - prev, p = (kn - prev) / span * 100;
    hero.append(h("div", { class: "pg-ms", style: "margin-top:16px" },
      h("div", { class: "row small", style: "justify-content:space-between" }, h("span", {}, `次の目標 ${next.toLocaleString()} 枚`), h("span", { class: "muted" }, `あと ${(next - kn).toLocaleString()} 枚`)),
      h("div", { class: "pg-gauge thin" }, p > 0 ? h("i", { style: `width:${p}%;background:var(--accent)` }) : null)));
  }
  main.append(hero);

  const tile = (v, k) => h("div", { class: "tile" }, h("div", { class: "v" }, String(v)), h("div", { class: "k" }, k));
  main.append(h("div", { class: "tiles", style: "margin-top:14px" },
    tile(`+${todayN}`, "今日覚えた"),
    tile(all.m.toLocaleString(), "定着（間隔21日以上）"),
    tile(`${sk.cur}日`, `連続学習（最長 ${sk.best}日）`),
    tile(reviews.toLocaleString(), "累計の回答回数"),
    tile(reviews ? fmtDur(time) : "0秒", "累計の学習時間")));

  // デッキごとの進捗ゲージ
  const open = viewProgress.open || (viewProgress.open = new Set());
  const tree = h("div", { class: "pg-tree" });
  const addRow = (d, depth) => {
    const x = T[d.id]; if (!x || !x.t) return;
    const kids = childrenOf(d.id).filter(k => T[k.id]?.t);
    const isOpen = open.has(d.id);
    const tog = kids.length ? h("span", { class: "tog", onclick: () => { isOpen ? open.delete(d.id) : open.add(d.id); route(true); } }, isOpen ? "▾" : "▸") : h("span", { class: "tog" }, "");
    const p = pct(x);
    tree.append(h("div", { class: "pg-row" + (x.t && known(x) === x.t ? " done" : ""), style: `padding-left:${depth * 16}px` },
      h("div", { class: "nm" }, tog, h("span", { class: "t", title: d.name, onclick: () => openDeck(d.id) }, leafName(d.name))),
      h("div", { class: "pc" }, known(x) === x.t ? h("span", { class: "pg-badge" }, "完了") : null, fmtPct(p)),
      h("div", { class: "sub", style: "padding-left:18px" }, gauge(x, depth > 0),
        h("div", { class: "cnt" }, "覚えた ", h("b", {}, known(x).toLocaleString()), ` / ${x.t.toLocaleString()} 枚` + `・残り ${(x.t - known(x)).toLocaleString()} 枚` + (x.m ? `・定着 ${x.m.toLocaleString()}` : "") + (x.l ? `・学習中 ${x.l.toLocaleString()}` : "")))));
    if (isOpen) for (const k of kids) addRow(k, depth + 1);
  };
  for (const d of visibleRootDecks()) addRow(d, 0);
  main.append(h("h3", { style: "margin-top:22px" }, "デッキごとの進捗"),
    h("div", { class: "panel" }, legend(), tree.children.length ? tree : h("p", { class: "muted", style: "margin:0" }, "カードがまだありません")),
    h("p", { class: "muted small" }, "％は「覚えた」（学習ステップを終えて復習に入った）カードの割合です。▸ でサブデッキを開けます。停止中のカードは数えません。"));

  // 毎日覚えた枚数
  const hLabels = hist.map((_, i) => { const d = 29 - i; return d === 0 ? "今日" : d === 1 ? "昨日" : fmtDate(dayStartTs(t - d)); });
  main.append(h("h3", { style: "margin-top:22px" }, "毎日新しく覚えた枚数（過去30日）"),
    h("div", { class: "panel" }, barChart(hist, hLabels, v => `${v} 枚`, i => { const d = 29 - i; return d % 5 === 0 ? (d === 0 ? "今日" : `-${d}`) : ""; })));

  // 学習カレンダー
  main.append(h("h3", { style: "margin-top:22px" }, "学習カレンダー"), h("div", { class: "panel" }, heatmap()));
}

function legend(){
  return h("div", { class: "pg-legend" },
    ...STAGES.map(([k, , col]) => h("span", {}, h("span", { class: "sw", style: `background:${col}` }), k)),
    h("span", {}, h("span", { class: "sw", style: "background:var(--pb-0);outline:1px solid var(--line)" }), "未学習"));
}

// デッキ一覧に添えるゲージ（覚えた枚数 / 全体 と ％ つき）
function deckProgressMini(did, T){
  const x = T && T[did]; if (!x || !x.t) return null;
  const k = known(x), done = k === x.t;
  return h("div", { class: "dprog", title: `定着 ${x.m}・覚えた ${x.y}・学習中 ${x.l}・未学習 ${x.n}` }, gauge(x, true),
    done ? h("span", { class: "pg-badge" }, "完了") : h("span", { class: "dn" }, h("b", {}, k.toLocaleString()), ` / ${x.t.toLocaleString()}（${fmtPct(pct(x))}）`));
}

window.Progress = { deckTotals, deckProgressMini, gauge, known, pct };
VIEWS.progress = viewProgress;
{ const v = location.hash.slice(1); if (v === "progress") route(true); }
})();
