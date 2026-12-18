/* ============================================================
   Kioku — 統計タブの追加（index.html の viewStats の下に足す）
   - 記録（合計時間・勉強した日・最高の日・最長連続・1回あたりの時間・新規ペース）
   - 完走の見込み（選んだデッキ。全デッキのときは計画の「カードの対象デッキ」）
   - 新規カードの推移・学習時間・1回あたりの時間（30日）、はじめたカードの累計（60日）
   - 科ごとの成績（もう一度率・時間・保持率）→ 苦手な科がひと目でわかる
   - 時間帯別・曜日別（いつ解くとよく覚えているか）
   - 苦手カード TOP10（もう一度の回数）
   ============================================================ */
"use strict";
(function(){
if (typeof viewStats !== "function") return;
const origStats = viewStats;
const DAY = 86400000;

function targetDeck(){
  const id = routeParams.statsDeck && S.decks[routeParams.statsDeck] ? routeParams.statsDeck : "";
  if (id) return S.decks[id];
  try { const n = pl().settings.cardDeck; return n ? deckByName(n) : null; } catch(e){ return null; }
}
const sec = (title, note) => [h("h3", { style: "margin-top:26px" }, title), note ? h("p", { class: "muted small", style: "margin:-4px 0 8px" }, note) : null].filter(Boolean);
const tile = (v, k, sub) => h("div", { class: "tile" }, h("div", { class: "v" }, String(v)), h("div", { class: "k" }, k), sub ? h("div", { class: "muted small", style: "margin-top:2px" }, sub) : null);
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "-";
const sec1 = ms => (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + "秒";

const statsPlus = function(main){
  origStats(main);
  try { extra(main); } catch(e){ console.warn(e); main.append(h("p", { class: "muted small" }, "追加の統計を表示できませんでした")); }
};
VIEWS.stats = statsPlus;
try { if (currentView === "stats") route(true); } catch(e){}

function extra(main){
  const selId = routeParams.statsDeck && S.decks[routeParams.statsDeck] ? routeParams.statsDeck : "";
  const visible = new Set(); for (const d of (typeof visibleRootDecks === "function" ? visibleRootDecks() : rootDecks())) for (const id of subtreeIds(d.id)) visible.add(id);
  const sub = selId ? subtreeIds(selId) : visible;               // 全デッキのときは非表示のデッキを数えない
  const cards = Object.values(S.cards).filter(c => sub.has(c.did));
  const cset = new Set(cards.map(c => c.id));
  const logs = S.revlog.filter(r => cset.has(r.cid));
  const t = today();
  const first = new Map(); for (const r of logs) if (!first.has(r.cid)) first.set(r.cid, r.id);

  /* ---------- 記録 ---------- */
  const byDay = new Map(); // day -> {n, time, nw}
  for (const r of logs){ const d = dayOf(r.id), o = byDay.get(d) || { n: 0, time: 0, nw: 0 }; o.n++; o.time += r.time || 0; byDay.set(d, o); }
  for (const ts of first.values()){ const o = byDay.get(dayOf(ts)); if (o) o.nw++; }
  const days = [...byDay.keys()].sort((a, b) => a - b);
  let best = null; for (const [d, o] of byDay) if (!best || o.n > best.o.n) best = { d, o };
  let longest = 0, run = 0, prev = null; for (const d of days){ run = prev != null && d === prev + 1 ? run + 1 : 1; longest = Math.max(longest, run); prev = d; }
  const totalT = logs.reduce((a, r) => a + (r.time || 0), 0);
  const l30 = logs.filter(r => dayOf(r.id) > t - 30);
  const avg30 = l30.length ? l30.reduce((a, r) => a + (r.time || 0), 0) / l30.length : 0;
  const newIn = k => { let n = 0; for (const ts of first.values()) if (dayOf(ts) > t - k) n++; return n; };
  const n7 = newIn(7), n30 = newIn(30);
  main.append(...sec("記録"), h("div", { class: "tiles" },
    tile(fmtDur(totalT), "合計の学習時間"),
    tile(days.length + "日", "勉強した日"),
    tile(best ? `${best.o.n}回` : "-", "いちばん解いた日", best ? fmtDate(dayStartTs(best.d)) : ""),
    tile(longest + "日", "最長の連続"),
    tile(avg30 ? sec1(avg30) : "-", "1回あたりの時間（30日）"),
    tile((n7 / 7).toFixed(1) + "枚", "新規ペース（7日平均）", `30日平均 ${(n30 / 30).toFixed(1)}枚`)));

  /* ---------- 時間の内訳 ---------- */
  if (typeof timeCosts === "function"){
    const tc = timeCosts(logs, 30);
    if (tc.nFirst || tc.nOther){
      const dur = ms => ms ? (ms < 60000 ? sec1(ms) : fmtDur(ms)) : "-";
      main.append(...sec("時間の内訳（30日）", "初めて見るカードはどうしても時間がかかります。初見は思い出そうとするより、答えを見て理解するのに時間を使うのがおすすめ。2026/12/16 より前の記録は、60秒で切れていた分を次の回答までの間隔から推定しています。"),
        h("div", { class: "tiles" },
          tile(dur(tc.first), "初めて見るカード 1回", `${tc.nFirst}回の平均`),
          tile(dur(tc.other), "2回目以降 1回", `${tc.nOther}回の平均`),
          tile(dur(tc.newCard), "新規1枚にかかる時間", "はじめた日の合計（学び直し込み）"),
          tile(dur(tc.revCard), "復習1枚にかかる時間", "その日の合計（忘れた分の学び直し込み）")));
    }
  }

  /* ---------- 完走の見込み ---------- */
  const td = targetDeck();
  if (td){
    const pid = (() => { try { return plCardDeck()?.id === td.id ? plCardIds() : null; } catch(e){ return null; } })(); // 計画から外したデッキ（基礎医学など）は数えない
    const ids = pid || subtreeIds(td.id); let tot = 0, left = 0;
    for (const c of Object.values(S.cards)) if (ids.has(c.did) && c.queue !== -1){ tot++; if (c.type === 0) left++; }
    const tset = new Set(Object.values(S.cards).filter(c => ids.has(c.did)).map(c => c.id));
    const f2 = new Map(); for (const r of S.revlog) if (tset.has(r.cid) && !f2.has(r.cid)) f2.set(r.cid, r.id);
    let p7 = 0, p30 = 0; for (const ts of f2.values()){ const d = dayOf(ts); if (d > t - 7) p7++; if (d > t - 30) p30++; }
    const quota = (() => { try { return pl().settings.cardNewDaily || 0; } catch(e){ return 0; } })();
    const rest = (() => { try { return pl().settings.restPerWeek || 0; } catch(e){ return 0; } })();
    const finish = perDay => { if (!left) return "完了"; if (perDay <= 0) return "—"; const studyPerWeek = 7 - rest; const cal = Math.ceil(left / perDay / studyPerWeek * 7); return fmtDate(dayStartTs(t + cal)); };
    main.append(...sec(`完走の見込み：${td.name}`, "休み券の日（週" + rest + "日）は勉強しない計算。"), h("div", { class: "tiles" },
      tile(`${tot - left} / ${tot}`, "はじめたカード", pct(tot - left, tot)),
      tile(left + "枚", "残りの新規"),
      tile(finish(p7 / 7), "いまのペースだと", `7日平均 ${(p7 / 7).toFixed(1)}枚/日`),
      (() => { try { if (pid && plQPlan()){ const d = plFinishByPlan(left, plToday()); return tile(d ? fmtDate(plParse(d).getTime()) : "—", "計画のノルマどおりなら", "時期で変わる新規ノルマ"); } } catch(e){} return quota ? tile(finish(quota), `毎日${quota}枚なら`) : null; })(),
      tile(finish(30), "毎日30枚なら")));
  }

  /* ---------- 30日のグラフ ---------- */
  const nw = Array(30).fill(0), tm = Array(30).fill(0), cnt = Array(30).fill(0);
  for (const ts of first.values()){ const d = t - dayOf(ts); if (d >= 0 && d < 30) nw[29 - d]++; }
  for (const r of l30){ const d = t - dayOf(r.id); if (d >= 0 && d < 30){ tm[29 - d] += r.time || 0; cnt[29 - d]++; } }
  const lab = i => { const d = 29 - i; return d === 0 ? "今日" : d === 1 ? "昨日" : fmtDate(dayStartTs(t - d)); };
  const tick = i => { const d = 29 - i; return d % 5 === 0 ? (d === 0 ? "今日" : `-${d}`) : ""; };
  main.append(...sec("新しくはじめたカード（30日）"), h("div", { class: "panel" }, barChart(nw, nw.map((_, i) => lab(i)), v => `${v} 枚`, tick)));
  main.append(...sec("学習時間（30日・分）"), h("div", { class: "panel" }, barChart(tm.map(x => Math.round(x / 60000)), tm.map((_, i) => lab(i)), (v, i) => `${fmtDur(tm[i])}・${cnt[i]}回`, tick)));
  const per = tm.map((x, i) => cnt[i] ? Math.round(x / cnt[i] / 1000) : 0);
  main.append(...sec("1回あたりの時間（30日・秒）", "記述は慣れると短くなっていきます。急に長くなった日は疲れているサインかも。"), h("div", { class: "panel" }, barChart(per, per.map((_, i) => lab(i)), v => `${v} 秒`, tick)));
  // 累計
  const cum = Array(60).fill(0); const before = [...first.values()].filter(ts => dayOf(ts) <= t - 60).length;
  for (const ts of first.values()){ const d = t - dayOf(ts); if (d >= 0 && d < 60) cum[59 - d]++; }
  for (let i = 0, s = before; i < 60; i++){ s += cum[i]; cum[i] = s; }
  main.append(...sec("はじめたカードの累計（60日）"), h("div", { class: "panel" }, barChart(cum, cum.map((_, i) => { const d = 59 - i; return d === 0 ? "今日" : fmtDate(dayStartTs(t - d)); }), v => `${v} 枚`, i => { const d = 59 - i; return d % 10 === 0 ? (d === 0 ? "今日" : `-${d}`) : ""; })));

  /* ---------- 科ごとの成績 ---------- */
  const leafOf = {}; for (const c of cards) leafOf[c.id] = leafName(S.decks[c.did]?.name || "");
  const G = {};
  for (const c of cards){ const k = leafOf[c.id], o = G[k] ||= { tot: 0, seen: 0, n30: 0, again30: 0, time30: 0, R: [], deck: S.decks[c.did]?.name }; o.tot++; if (c.type !== 0) o.seen++; const r = c.type === 2 || c.type === 3 ? retrievability(c) : null; if (r != null) o.R.push(r); }
  for (const r of l30){ const o = G[leafOf[r.cid]]; if (!o) continue; o.n30++; o.time30 += r.time || 0; if (r.ease === 1) o.again30++; }
  const rows = Object.entries(G).filter(([, o]) => o.seen > 0).sort((a, b) => (b[1].n30 ? b[1].again30 / b[1].n30 : -1) - (a[1].n30 ? a[1].again30 / a[1].n30 : -1));
  if (rows.length){
    const maxAg = Math.max(...rows.map(([, o]) => o.n30 ? o.again30 / o.n30 : 0), .01);
    const tbl = h("table", { class: "decks", style: "font-size:.88rem" },
      h("tr", {}, ...["科", "はじめた", "30日の回答", "もう一度率", "1回の時間", "推定保持率", ""].map(x => h("th", { style: "text-align:left;font-weight:600" }, x))));
    for (const [k, o] of rows){
      const ag = o.n30 ? o.again30 / o.n30 : null, R = o.R.length ? o.R.reduce((a, b) => a + b, 0) / o.R.length : null;
      tbl.append(h("tr", {},
        h("td", { style: "font-weight:700" }, k),
        h("td", {}, `${o.seen}/${o.tot}`),
        h("td", {}, String(o.n30)),
        h("td", {}, ag == null ? "-" : h("div", { style: "display:flex;align-items:center;gap:6px" },
          h("div", { style: "width:70px;height:7px;border-radius:4px;background:var(--line);overflow:hidden" }, h("div", { style: `height:100%;width:${ag / maxAg * 100}%;background:var(--again)` })),
          Math.round(ag * 100) + "%")),
        h("td", {}, o.n30 ? sec1(o.time30 / o.n30) : "-"),
        h("td", {}, R == null ? "-" : Math.round(R * 100) + "%"),
        h("td", {}, window.Flow && o.n30 && o.again30 ? h("button", { class: "btn sm", onclick: () => Flow.startWeak([k]) }, "解き直す") : null)));
    }
    main.append(...sec("科ごとの成績", "もう一度率が高い順。「推定保持率」は復習に入ったカードを今テストしたら思い出せる割合（FSRS）。"), h("div", { class: "panel", style: "overflow:auto" }, tbl));
  }

  /* ---------- 時間帯・曜日 ---------- */
  const hr = Array(24).fill(0), hrA = Array(24).fill(0), wd = Array(7).fill(0), wdA = Array(7).fill(0);
  for (const r of logs){ const d = new Date(r.id), H = d.getHours(), W = (d.getDay() + 6) % 7; hr[H]++; wd[W]++; if (r.ease === 1){ hrA[H]++; wdA[W]++; } }
  if (logs.length){
    main.append(...sec("時間帯別", "棒は回答の回数。カーソルを合わせると、その時間帯の「もう一度」の割合が出ます。"), h("div", { class: "panel" },
      barChart(hr, hr.map((_, i) => `${i}時台`), (v, i) => `${v}回・もう一度 ${pct(hrA[i], v)}`, i => i % 3 === 0 ? `${i}時` : "")));
    const W = ["月", "火", "水", "木", "金", "土", "日"];
    main.append(...sec("曜日別"), h("div", { class: "panel" }, barChart(wd, W.map(w => w + "曜"), (v, i) => `${v}回・もう一度 ${pct(wdA[i], v)}`, i => W[i])));
  }

  /* ---------- 苦手カード ---------- */
  const ag = new Map(); for (const r of logs) if (r.ease === 1) ag.set(r.cid, (ag.get(r.cid) || 0) + 1);
  const worst = [...ag.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).filter(([, n]) => n >= 2);
  if (worst.length){
    const list = h("div", { style: "display:flex;flex-direction:column;gap:4px" });
    for (const [cid, n] of worst){
      const c = S.cards[cid], note = c && S.notes[c.nid]; if (!note) continue;
      const txt = sortField(note).slice(0, 60), dk = leafName(S.decks[c.did]?.name || "");
      list.append(h("div", { class: "row small", style: "gap:8px;cursor:pointer;padding:6px 8px;border-radius:8px;background:var(--surface2)", title: "閲覧で開く",
        onclick: () => { routeParams.search = txt.slice(0, 14); go("browse"); } },
        h("span", { style: "color:var(--again);font-weight:700;width:58px" }, `✕ ${n}回`),
        h("span", { class: "muted", style: "width:84px" }, dk),
        h("span", { style: "flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, txt)));
    }
    const ids = worst.map(([cid]) => cid).filter(id => S.cards[id] && S.cards[id].queue !== -1);
    main.append(...sec("苦手カード TOP10", "「もう一度」を押した回数が多いカード。タップで閲覧に飛びます。"), h("div", { class: "panel" }, list,
      window.Flow ? h("div", { class: "row", style: "margin-top:10px" }, h("div", { class: "spacer" }), h("button", { class: "btn primary sm", onclick: () => Flow.startOnly(ids, "苦手TOP10") }, ICO("repeat", 15), ` この${ids.length}枚を解き直す`)) : null));
  }
}
})();
