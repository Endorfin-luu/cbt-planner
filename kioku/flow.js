/* ============================================================
   Kioku — 科ごとの流れ・実習モード・ゴースト・週間レポート
   - 科ごとの流れ：対象デッキ（さとし記述デッキ）の科ごとに「記述 → QB分野別」の進み具合を並べる。
     記述を全部はじめた科は、同じ科の QB 分野別へ進めるようにする
   - 実習モード：計画の設定に実習の予定（名前・科・期間）を入れると、その期間は「今日」に実習の欄が出て、
     「学習 →」がその科の記述から始まる。実習で見た症例を一言メモ → 「実習メモ」デッキのカードの下書きになる
   - ゴースト：毎日ノルマどおりに進めた場合の自分。今の自分との差を「+12枚 / −30枚」で出す
   - 苦手だけ解き直す：「もう一度」が多いカードだけを10枚ずつまとめて出す（index.html の session.only）
   - 週間レポート：日曜18時以降か、翌週に初めて開いたときに1週間のまとめを出す。統計タブに一覧
   planner.js・qbank.js・pet-extra.js・stats-extra.js の後に読み込む。状態は S.pl（settings.rotations・settings.ghost・reports）
   ============================================================ */
"use strict";
(function(){
if (typeof pl !== "function") return;
const F = window.Flow = {};

// 記述デッキの科（デッキ名のいちばん下）→ QB分野別の章
const SUB2QB = { "整形外科": "OR", "循環器": "CV", "呼吸器": "RS", "消化管": "GI", "肝胆膵": "LV", "内分泌代謝": "EN", "腎臓": "KD", "膠原病": "IM",
  "血液": "HE", "感染症": "IF", "神経": "NR", "中毒": "TX", "救急・輸液": "ER", "麻酔科": "AN", "小児科": "PE", "婦人科": "GY", "産科": "OB",
  "眼科": "OP", "耳鼻咽喉科": "EA", "精神科": "PS", "皮膚科": "DE", "泌尿器科": "UR", "放射線科": "RA", "公衆衛生": "PH", "老年医学": "GN" };
const QB_CH = {}; try { QX_BANKS.qb.ch.forEach(([id, name, n], i) => QB_CH[id] = { id, name, n, i }); } catch(e){}
const S_ = () => pl().settings;
const T_ = () => plToday();

/* ---------- 科ごとの集計 ---------- */
function qbDone(ch){ try { return Object.keys(qx().b.qb[ch] || {}).length; } catch(e){ return 0; } }
let _subs = { at: 0 };
function subjects(){
  if (Date.now() - _subs.at < 3000) return _subs.list;
  const root = plCardDeck(); if (!root){ _subs = { at: Date.now(), list: [] }; return []; }
  const ids = plCardIds() || subtreeIds(root.id), by = {}; // 計画から外したデッキ（基礎医学など）は数えない
  for (const c of Object.values(S.cards)){
    if (!ids.has(c.did) || c.queue === -1) continue;
    const d = S.decks[c.did]; if (!d || d.id === root.id) continue;
    const k = leafName(d.name), o = by[k] ||= { sub: k, tot: 0, left: 0, decks: new Set() };
    o.tot++; if (c.type === 0) o.left++; o.decks.add(d.id);
  }
  const f = S_().focus, fs = f && f.until >= T_() ? f.subjects : [];
  const rot = activeRot(), rs = rot ? rot.subjects : [];
  const list = Object.values(by).map(o => {
    const ch = SUB2QB[o.sub], q = ch && QB_CH[ch];
    return Object.assign(o, { decks: [...o.decks].map(id => S.decks[id]).sort((a, b) => a.name.localeCompare(b.name, "ja")),
      ch: q ? ch : null, qbTot: q ? q.n : 0, qbDone: q ? Math.min(q.n, qbDone(ch)) : 0, started: o.tot - o.left });
  });
  const ord = S_().subOrder || []; // 科の順番ボードで決めた順番
  const rank = o => rs.includes(o.sub) ? -2000 + rs.indexOf(o.sub) : fs.includes(o.sub) ? -1000 + fs.indexOf(o.sub) : ord.includes(o.sub) ? -500 + ord.indexOf(o.sub) : o.ch ? QB_CH[o.ch].i : 500;
  list.sort((a, b) => rank(a) - rank(b) || a.sub.localeCompare(b.sub, "ja"));
  for (const o of list) o.stage = o.left === 0 ? (o.ch && o.qbDone < o.qbTot ? "qb" : "done") : o.started > 0 ? "kj" : "todo";
  _subs = { at: Date.now(), list };
  return list;
}
F.subjects = subjects;
F.refresh = () => { _subs.at = 0; };
const subDeckWithNew = subs => { const idx = buildIndex(); for (const o of subjects()) if (subs.includes(o.sub)) for (const d of o.decks) if (deckCounts(d.id, idx).n > 0) return d; return null; };

/* ---------- 実習 ---------- */
function rots(){ return (S_().rotations ||= []); }
function activeRot(T = T_()){ return rots().find(r => r.from && r.to && r.from <= T && T <= r.to && (r.subjects || []).length) || null; }
function nextRot(T = T_()){ return rots().filter(r => r.from && r.from > T).sort((a, b) => a.from.localeCompare(b.from))[0] || null; }
F.activeRot = activeRot;
F.nextRot = nextRot;

/* ---------- 実習の日程表（clerkship.js）を取り込む ----------
   settings.clerk = { year, han, n4 }：取り込んだ班と、内科4 で先に回る科（"心療"／"感染"／"" は分けない）。settings.focusAuto = true のあいだは、
   「期限つきの重点」を「次の実習の科を、その実習が始まる前日までに」に毎日合わせる */
const CLERK_OLD = new Set(["整形外科", "胸部外科"]); // 日程が出る前に仮で入れていた分
F.clerkApply = (han, n4 = "") => {
  if (!window.Clerk) return 0;
  const s = S_(), gen = Clerk.rotationsOf(han, { n4 }), names = new Set(gen.map(r => r.name));
  // 前に取り込んだ分・仮の整形/胸外・同じ名前のものは入れ替える。自分で足したほかの予定は残す
  s.rotations = rots().filter(r => !r.clerk && !names.has(r.name) && !CLERK_OLD.has(r.name)).concat(gen)
    .sort((a, b) => (a.from || "9").localeCompare(b.from || "9"));
  s.clerk = { year: Clerk.year, han, n4 };
  // 科の順番ボード：実習で回る順に並べ直す（ほかの科はそのあと、今までの順のまま）
  const ord = []; for (const r of s.rotations) for (const x of r.subjects || []) if (!ord.includes(x)) ord.push(x);
  s.subOrder = ord.concat((s.subOrder || []).filter(x => !ord.includes(x)));
  F.refresh(); markDirty();
  return gen.length;
};
/** 一度だけ（2026/12）：日程が出たので 15班 の予定を入れ、1/15までの「整形・循環器・呼吸器」の重点をやめて次の実習に合わせる。
    データの読み込み前（対象デッキがまだ無い）は何もしない */
function ensureClerk(){
  const s = S_(); if (!window.Clerk || !plCardDeck()) return;
  if (!s.clerk){
    if (s.focus && !s.focus.auto) s.focusPrev = s.focus; // 前の重点は控えておく
    F.clerkApply(15, "心療");
    s.focusAuto = true;
    return;
  }
  // 一度だけ（2026/12/18）：胃食道・乳腺外科に「乳腺」を足す。科の順番ボードでは消化管のすぐ後ろ
  if (!s.clerk.breast){
    for (const r of rots()) if (r.clerk && r.code === "胃食・乳外" && !(r.subjects || []).includes("乳腺")) r.subjects = [...(r.subjects || []), "乳腺"];
    const o = (s.subOrder || []).filter(x => x !== "乳腺"), k = o.indexOf("消化管");
    if (k >= 0){ o.splice(k + 1, 0, "乳腺"); s.subOrder = o; }
    s.clerk.breast = 1; F.refresh(); markDirty();
  }
  // 一度だけ（2026/12/18）：15班は 内科4 を「心療内科（1週目）→ 感染症内科（2週目）」に分ける。
  // 入れ直さずに 内科4 の1件だけを置きかえる（自分で直したほかの予定はそのまま）
  if (s.clerk.n4 === undefined){
    const n4 = s.clerk.han === 15 ? "心療" : "";
    if (n4){
      const split = Clerk.rotationsOf(s.clerk.han, { n4 }).filter(r => r.code === "心療" || r.code === "感染");
      s.rotations = rots().filter(r => !(r.clerk && r.code === "内科4")).concat(split).sort((a, b) => (a.from || "9").localeCompare(b.from || "9"));
    }
    s.clerk.n4 = n4; F.refresh(); markDirty();
  }
}
/** これから始まる実習のうち、まだ新規が残っている科があるいちばん近いもの。始まる前日が期限。
    先に回し終えた実習は飛ばして、その次へ進む（全部終わっていれば次の実習をそのまま） */
function autoFocus(T = T_()){
  const up = rots().filter(r => r.from && r.from > T && (r.subjects || []).length).sort((a, b) => a.from.localeCompare(b.from));
  if (!up.length) return null;
  const left = {}; for (const o of subjects()) left[o.sub] = o.left;
  const n = up.find(r => r.subjects.some(x => left[x] > 0)) || up[0];
  return { subjects: n.subjects.slice(), until: plAdd(n.from, -1), auto: true, name: n.name, from: n.from };
}
F.syncFocus = () => {
  try {
    ensureClerk();
    const s = S_(); if (!s.focusAuto) return;
    const want = autoFocus();
    if (JSON.stringify(want) !== JSON.stringify(s.focus || null)){ s.focus = want; F.refresh(); markDirty(); }
  } catch(e){ console.warn(e); }
};
F.rotQb = T => { const r = activeRot(T); if (!r) return ""; for (const s of r.subjects) if (SUB2QB[s]) return SUB2QB[s]; return ""; };
/** 「学習 →」で最初に開くデッキ：実習中の科 → 期限つきの重点 → なし */
F.nextDeck = () => {
  const r = activeRot(); if (r){ const d = subDeckWithNew(r.subjects); if (d) return d; }
  return null;
};

function memoModal(rot){
  const fr = h("textarea", { rows: "3", placeholder: "例：70代女性、転倒後の大腿骨頸部骨折。Garden分類はどう使い分ける？", style: "width:100%" });
  const bk = h("textarea", { rows: "3", placeholder: "答え（あとで書いてもOK。空なら下書きとして止めておく）", style: "width:100%" });
  modal({ title: `症例メモ（${rot.name}）`, body: h("div", {}, h("label", { class: "lbl" }, "見たこと・疑問（カードの表）"), fr, h("label", { class: "lbl", style: "margin-top:8px" }, "答え・調べたこと（カードの裏）"), bk),
    buttons: [{ label: "キャンセル", value: false }, { label: "保存", primary: true, value: true }] }).then(ok => {
    if (!ok || !fr.value.trim()) return;
    const did = ensureDeck("実習メモ::" + rot.name);
    const back = bk.value.trim();
    const note = addNote("basic", [esc(fr.value.trim()).replace(/\n/g, "<br>"), esc(back).replace(/\n/g, "<br>")], ["実習メモ", rot.name, ...(back ? [] : ["下書き"])], did);
    if (!back) for (const c of cardsOfNote(note.id)) c.queue = -1;
    markDirty(); toast(back ? "カードにしました" : "下書きに入れました。あとで答えを書くと出題されます"); route(true);
  });
}
function drafts(){ return Object.values(S.notes).filter(n => (n.tags || []).includes("下書き") && (n.tags || []).includes("実習メモ")); }
function finishDraft(n){
  const bk = h("textarea", { rows: "4", style: "width:100%", placeholder: "答え・調べたこと" });
  const front = h("div", { class: "panel", style: "margin:0 0 8px;padding:10px" }); front.innerHTML = n.f[0];
  modal({ title: "下書きを仕上げる", body: h("div", {}, front, bk), buttons: [{ label: "削除", value: "del" }, { label: "あとで", value: false }, { label: "カードにする", primary: true, value: true }] }).then(v => {
    if (v === "del"){ confirmDlg("この下書きを削除しますか？", "削除").then(ok => { if (ok){ deleteNotes([n.id]); markDirty(); route(true); } }); return; }
    if (!v || !bk.value.trim()) return;
    n.f[1] = esc(bk.value.trim()).replace(/\n/g, "<br>"); n.tags = n.tags.filter(t => t !== "下書き"); n.mod = Date.now();
    for (const c of cardsOfNote(n.id)) if (c.queue === -1) { c.queue = c.type === 0 ? 0 : c.type === 2 ? 2 : 1; c.mod = Date.now(); }
    markDirty(); toast("カードにしました"); route(true);
  });
}

/* ---------- ゴースト ---------- */
function startedIn(rootIds, upTo = Infinity){ // upTo: タイムスタンプ（それまでに初めて学習したカード）
  const seen = new Set(); let n = 0;
  for (const r of S.revlog){ if (r.id > upTo) break; if (seen.has(r.cid)) continue; seen.add(r.cid); const c = S.cards[r.cid]; if (c && rootIds.has(c.did)) n++; }
  return n;
}
function ghost(){
  const root = plCardDeck(), s = S_(); if (!root || !(s.cardNewDaily > 0)) return null;
  const ids = plCardIds() || subtreeIds(root.id); // 計画から外したデッキ（基礎医学など）は数えない
  let g = s.ghost;
  if (!g){ // はじめて学習した日から、毎日ノルマどおりに進めた自分
    const first = S.revlog.find(r => { const c = S.cards[r.cid]; return c && ids.has(c.did); });
    if (!first) return null;
    g = { from: qxYmd(dayOf(first.id)), base: 0, perDay: s.cardNewDaily };
  }
  const T = T_(), days = Math.max(0, plDiff(g.from, T) + 1), rest = Math.floor(days / 7) * (s.restPerWeek || 0);
  let expect;
  if (typeof plQPlan === "function" && plQPlan()){ // 時期で変わるノルマのときは、その日ごとの枚数どおりに進む自分
    expect = g.base; for (let d = g.from, i = 0; d <= T && i < 4000; d = plAdd(d, 1), i++) expect += plBaseQuota(d);
  } else expect = g.base + g.perDay * Math.max(0, days - rest);
  let actual = 0; for (const c of Object.values(S.cards)) if (ids.has(c.did) && c.type !== 0 && c.queue !== -1) actual++;
  return { g, expect, actual, diff: actual - expect, days };
}
F.ghost = ghost;
function ghostReset(){ const gh = ghost(); const s = S_(); s.ghost = { from: T_(), base: gh ? gh.actual : 0, perDay: s.cardNewDaily }; markDirty(); toast("ゴーストを今日の自分にそろえました"); route(true); }
const ghostText = gh => gh.diff >= 0 ? `ゴーストより +${gh.diff}枚 先行` : `ゴーストに ${-gh.diff}枚 遅れ`;
const H2 = (ic, ...t) => h("h2", { style: "margin:0;display:flex;align-items:center;gap:8px" }, ICO(ic, 22, "h-ic"), ...t);

/* ---------- 苦手だけ解き直す ---------- */
/** subs: 科名の配列（省略で対象デッキ全体）。最近60日の「もう一度」の回数と失敗回数・今の保持率で並べる */
function weakCards(subs, n = 10){
  const root = plCardDeck(); const ids = root ? subtreeIds(root.id) : null;
  const t0 = dayStartTs(today() - 59), ag = new Map();
  for (const r of S.revlog) if (r.id >= t0 && r.ease === 1) ag.set(r.cid, (ag.get(r.cid) || 0) + 1);
  const out = [];
  for (const c of Object.values(S.cards)){
    if (c.queue === -1 || c.type === 0) continue;
    if (ids && !ids.has(c.did)) continue;
    if (subs && !subs.includes(leafName(S.decks[c.did]?.name || ""))) continue;
    const a = ag.get(c.id) || 0; if (!a && !c.lapses) continue;
    const R = retrievability(c); out.push({ c, score: a * 2 + (c.lapses || 0) + (R != null ? (1 - R) * 2 : 0) });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, n).map(x => x.c.id);
}
F.weakCards = weakCards;
F.startOnly = (cids, label) => {
  if (!cids.length){ toast("まだ苦手なカードがありません（「もう一度」を押したカードが出ます）"); return; }
  const root = plCardDeck(); const did = root ? root.id : S.cards[cids[0]].did;
  routeParams.did = did; routeParams.only = cids; routeParams.onlyLabel = label || "苦手の解き直し";
  go("study");
};
F.startWeak = subs => F.startOnly(weakCards(subs), subs && subs.length === 1 ? `苦手（${subs[0]}）` : "苦手の解き直し");

/* ---------- 「今日」に足す欄 ---------- */
const bar = (v, tot, col) => h("div", { class: "pl-pb", style: "flex:1;min-width:60px" }, h("i", { style: `width:${tot ? v / tot * 100 : 0}%;background:${col}` }));
function subRow(o, opts = {}){
  const kjBtn = o.left > 0 ? h("button", { class: "btn sm", onclick: () => { const d = subDeckWithNew([o.sub]) || o.decks[0]; routeParams.did = d.id; go("study"); } }, "記述 →") : null;
  const qbBtn = o.ch ? h("button", { class: "btn sm" + (o.stage === "qb" ? " primary" : ""), onclick: () => plOpenChapter("qb", o.ch) }, "QB →") : null;
  return h("div", { class: "fl-row" + (opts.hl ? " hl" : "") },
    h("span", { class: "nm" }, o.sub, o.stage === "qb" ? h("span", { class: "fl-tag" }, "QBへ") : o.stage === "done" ? h("span", { class: "fl-tag ok" }, "完了") : null),
    h("span", { class: "lb" }, "記述"), bar(o.started, o.tot, "var(--rev)"), h("span", { class: "nb" }, `${o.started}/${o.tot}`),
    o.ch ? h("span", { class: "lb" }, "QB") : h("span"), o.ch ? bar(o.qbDone, o.qbTot, "var(--accent)") : h("span"), o.ch ? h("span", { class: "nb" }, `${o.qbDone}/${o.qbTot}`) : h("span"),
    h("span", { class: "bt" }, kjBtn, qbBtn));
}
function flowPanel(){
  const list = subjects(); if (!list.length) return null;
  const gh = ghost();
  const kj = list.filter(o => o.stage === "kj"), qb = list.filter(o => o.stage === "qb");
  const next = list.find(o => o.stage === "todo");
  const main = [...qb.slice(0, 3), ...kj.slice(0, 3), ...(next && !kj.length ? [next] : [])];
  const all = h("div", { class: "fl-all", style: "display:none" }, ...list.map(o => subRow(o)));
  const tog = h("button", { class: "btn sm", onclick: () => { const on = all.style.display === "none"; all.style.display = on ? "" : "none"; tog.textContent = on ? "閉じる" : `全${list.length}科を見る`; } }, `全${list.length}科を見る`);
  const weakN = weakCards(null, 10).length;
  const sumDone = list.reduce((a, o) => a + (o.left === 0 ? 1 : 0), 0);
  return h("div", { class: "panel" },
    h("div", { class: "row" }, H2("route", "科ごとの流れ"), h("div", { class: "spacer" }),
      h("span", { class: "small muted" }, `記述を終えた科 ${sumDone}/${list.length}`)),
    gh ? h("div", { class: "fl-ghost " + (gh.diff >= 0 ? "ahead" : "behind") },
      h("span", { style: "display:inline-flex;align-items:center;gap:6px" }, ICO("ghost", 18), ghostText(gh)), h("span", { class: "muted small" }, `毎日${gh.g.perDay}枚ペースの自分（${plMD(gh.g.from)}〜）は ${gh.expect}枚・いまの自分は ${gh.actual}枚`),
      h("button", { class: "btn sm", title: "ゴーストを今日の自分にそろえて、ここから毎日ノルマ分ずつ進む", onclick: ghostReset }, "そろえる")) : null,
    h("p", { class: "muted small", style: "margin:8px 0 4px" }, "記述を全部はじめた科は、同じ科の QB 分野別へ。QB が終わったら「完了」。"),
    ...main.map(o => subRow(o, { hl: o.stage === "qb" })),
    h("div", { class: "row", style: "margin-top:10px;gap:8px;flex-wrap:wrap" },
      h("button", { class: "btn sm", disabled: !weakN, onclick: () => F.startWeak(null) }, ICO("repeat", 15), ` 苦手${weakN}枚を解き直す`), h("div", { class: "spacer" }),
      h("button", { class: "btn sm", onclick: () => F.board && F.board() }, ICO("board", 15), " 科の順番ボード"), tog),
    all);
}
function rotPanel(){
  const r = activeRot(), T = T_();
  if (!r){
    const n = nextRot(T); if (!n) return null;
    const dd = plDiff(T, n.from); if (dd > 21) return null;
    if (!(n.subjects || []).length) return h("div", { class: "panel", style: "padding:12px 16px" }, h("div", { class: "small", style: "display:flex;gap:8px;align-items:center" }, ICO("calendar", 18), `あと${dd}日（${plMD(n.from)}〜${plMD(n.to)}）は ${n.name}。`));
    const left = subjects().filter(o => n.subjects.includes(o.sub)).reduce((a, o) => a + o.left, 0);
    return h("div", { class: "panel", style: "padding:12px 16px" }, h("div", { class: "small", style: "display:flex;gap:8px;align-items:center" }, ICO("calendar", 18), `あと${dd}日（${plMD(n.from)}）から ${n.name} の実習。${left ? `それまでに ${n.subjects.join("・")} の記述 残り${left}枚（1日 ${Math.ceil(left / Math.max(1, dd))}枚）` : "記述はもう全部はじめています 👍"}`));
  }
  const subs = subjects().filter(o => r.subjects.includes(o.sub));
  const dr = drafts().filter(n => n.tags.includes(r.name));
  const kd = subDeckWithNew(r.subjects);
  const ch = subs.find(o => o.ch)?.ch;
  return h("div", { class: "panel fl-rot" },
    h("div", { class: "row" }, H2("hospital", `実習中：${r.name}`), h("div", { class: "spacer" }), h("span", { class: "small muted" }, `〜${plMD(r.to)}（あと${plDiff(T, r.to) + 1}日）`)),
    h("p", { class: "muted small", style: "margin:6px 0" }, "この期間は「学習 →」がこの科の記述から始まります。見た症例はその日のうちにメモ → カードに。"),
    ...subs.map(o => subRow(o)),
    h("div", { class: "row", style: "gap:8px;margin-top:10px;flex-wrap:wrap" },
      kd ? h("button", { class: "btn primary sm", onclick: () => { routeParams.did = kd.id; go("study"); } }, "記述を学習 →") : null,
      ch ? h("button", { class: "btn sm", onclick: () => plOpenChapter("qb", ch) }, `QB ${QB_CH[ch].name} →`) : null,
      h("button", { class: "btn sm", onclick: () => F.startWeak(r.subjects) }, ICO("repeat", 15), " この科の苦手"),
      h("button", { class: "btn sm", onclick: () => memoModal(r) }, ICO("memo", 15), " 症例メモ")),
    dr.length ? h("div", { style: "margin-top:10px" }, h("div", { class: "small", style: "font-weight:700;margin-bottom:4px" }, `下書き ${dr.length}件（答えを書くとカードになります）`),
      ...dr.slice(0, 5).map(n => h("div", { class: "fl-draft", onclick: () => finishDraft(n) }, plain(n.f[0]).slice(0, 50)))) : null);
}
F.memo = () => { const r = activeRot(); if (r) memoModal(r); };

const origToday = VIEWS.today;
VIEWS.today = main => {
  F.syncFocus();
  origToday(main);
  try {
    const panels = [rotPanel(), flowPanel()].filter(Boolean);
    if (panels.length){
      const anchor = main.querySelector(".panel.pl-focus") || main.querySelector(".panel");
      if (anchor) anchor.after(...panels); else main.append(...panels);
    }
  } catch(e){ console.warn(e); }
  maybeReport();
};

/* ---------- 計画の設定：実習の予定 ---------- */
F.rotEditor = () => {
  const box = h("div", { class: "fl-rots", style: "max-width:660px" });
  const draw = () => {
    box.innerHTML = "";
    const s = S_(), T = T_();
    if (window.Clerk){
      const sel = h("select", {}, ...Clerk.hans.map(n => h("option", { value: String(n), selected: (s.clerk?.han || 15) === n }, `${n}班`)));
      const n4 = s.clerk?.n4 ?? "心療";
      const n4sel = h("select", { title: "心療内科と感染症内科は班を2つに分けて1週ずつ" }, ...[["心療", "心療内科が先"], ["感染", "感染症内科が先"], ["", "内科4を分けない"]].map(([v, t]) => h("option", { value: v, selected: n4 === v }, t)));
      box.append(h("div", { class: "row", style: "gap:6px;justify-content:flex-end;flex-wrap:wrap;margin-bottom:8px" },
        h("span", { class: "small muted" }, s.clerk ? `${Clerk.year}年の日程表（${s.clerk.han}班）を入れています` : `${Clerk.year}年の日程表から入れる`), sel, n4sel,
        h("button", { class: "btn sm", onclick: () => confirmDlg(`${sel.value}班の日程（${Clerk.year}年1/18〜12/24）で実習の予定を入れ直しますか？自分で足したほかの予定は残ります。`, "入れ直す").then(ok => {
          if (!ok) return; const n = F.clerkApply(+sel.value, n4sel.value); F.syncFocus(); toast(`${sel.value}班の実習 ${n}件を入れました`); draw(); }) }, "この班の日程を入れる")));
    }
    const list = h("div", { style: "max-height:340px;overflow:auto" });
    rots().forEach((r, i) => {
      const past = r.to && r.to < T, now = r.from && r.to && r.from <= T && T <= r.to;
      const nm = h("input", { type: "text", value: r.name || "", placeholder: "名前（例：整形外科）", style: "width:130px" });
      const sb = h("input", { type: "text", value: (r.subjects || []).join("、"), placeholder: "記述デッキの科", style: "width:120px" });
      const fr = h("input", { type: "date", value: r.from || "" }), to = h("input", { type: "date", value: r.to || "" });
      const save = () => { r.name = nm.value.trim() || "実習"; r.subjects = sb.value.split(/[、,，\s]+/).map(x => x.trim()).filter(Boolean); r.from = fr.value; r.to = to.value; F.refresh(); markDirty(); };
      [nm, sb, fr, to].forEach(e => e.addEventListener("change", save));
      list.append(h("div", { class: "row", title: r.note || "", style: `gap:6px;flex-wrap:wrap;justify-content:flex-end;margin-bottom:6px;${past ? "opacity:.5" : ""}${now ? ";outline:2px solid var(--accent);outline-offset:2px;border-radius:6px" : ""}` }, nm, sb, fr, h("span", {}, "〜"), to,
        h("button", { class: "btn sm", onclick: () => { rots().splice(i, 1); F.refresh(); markDirty(); draw(); } }, "削除")));
    });
    box.append(list, h("div", { class: "row", style: "justify-content:flex-end;gap:6px;margin-top:6px" },
      h("button", { class: "btn sm", onclick: () => { rots().push({ name: "", subjects: [], from: "", to: "" }); markDirty(); draw(); } }, "＋ 予定を足す")));
  };
  draw(); return box;
};

/* ---------- 記述を回す順番と、ノルマどおりに進めたときの見込み ----------
   順番：科の順番ボード（実習の順に並べてある）→ そのほかの科。新規が残っている科だけ。
   見込み：今日の残り → 明日からは計画の新規ノルマ（plBaseQuota）で、上の順に埋めていく */
function orderList(){
  const ord = S_().subOrder || [], list = subjects().filter(o => o.left > 0);
  const base = new Map(list.map((o, i) => [o.sub, i]));
  return list.slice().sort((a, b) => {
    const ia = ord.indexOf(a.sub), ib = ord.indexOf(b.sub);
    return (ia < 0 ? 1000 + base.get(a.sub) : ia) - (ib < 0 ? 1000 + base.get(b.sub) : ib);
  });
}
F.orderNextDeck = () => { for (const o of orderList()){ const d = subDeckWithNew([o.sub]); if (d) return d; } return null; };
function orderPlan(){
  const T = T_(), list = orderList(); if (!list.length) return [];
  const doneToday = (() => { try { return (plCardDaysCached()[T] || { n: 0 }).n; } catch(e){ return 0; } })();
  const q = d => typeof plBaseQuota === "function" ? plBaseQuota(d) : S_().cardNewDaily || 0;
  let day = T, cap = Math.max(0, (typeof plPlanQuota === "function" ? plPlanQuota(T) : q(T)) - doneToday), guard = 0;
  const out = [];
  for (const o of list){
    let need = o.left, from = null;
    while (need > 0 && guard++ < 5000){
      if (cap <= 0){ day = plAdd(day, 1); cap = q(day); continue; }
      if (!from) from = day;
      const k = Math.min(cap, need); need -= k; cap -= k;
    }
    const r = rots().filter(x => x.to && x.to >= T && (x.subjects || []).includes(o.sub)).sort((a, b) => a.from.localeCompare(b.from))[0] || null;
    out.push({ o, from: from || day, to: day, rot: r, margin: r ? plDiff(day, r.from) - 1 : null });
  }
  return out;
}
F.orderPlan = orderPlan;
function orderPanel(){
  const rows = orderPlan(); if (!rows.length) return null;
  const T = T_(), cur = rows[0];
  const tight = rows.filter(r => r.margin != null && r.margin < 7);
  const tbl = h("table", { class: "fl-otab" },
    h("thead", {}, h("tr", {}, ...["", "科", "残り", "ノルマどおりなら", "実習", "余裕"].map(t => h("th", {}, t)))),
    h("tbody", {}, ...rows.map((r, i) => {
      const m = r.margin, mc = m == null ? "" : m < 0 ? "bad" : m < 7 ? "warn" : "ok";
      return h("tr", { class: i === 0 ? "now" : "" },
        h("td", { class: "muted" }, String(i + 1)),
        h("td", {}, h("b", {}, r.o.sub), r.o.started ? h("span", { class: "muted small" }, ` ${r.o.started}/${r.o.tot}`) : null),
        h("td", { class: "num" }, `${r.o.left}枚`),
        h("td", {}, r.from === r.to ? plMD(r.from) : `${plMD(r.from)}〜${plMD(r.to)}`),
        h("td", { class: "small" }, r.rot ? `${plMD(r.rot.from)} ${r.rot.name}` : h("span", { class: "muted" }, "—")),
        h("td", { class: "num " + mc }, m == null ? "" : m < 0 ? `${-m}日おくれ` : `${m}日前`));
    })));
  return h("div", { class: "panel", id: "fl-order" },
    h("div", { class: "row" }, H2("list", "記述を回す順番"), h("div", { class: "spacer" }),
      h("button", { class: "btn sm", onclick: () => F.board && F.board() }, ICO("board", 15), " 順番を変える")),
    h("p", { class: "muted small", style: "margin:6px 0 10px" },
      `実習の順に、上から新規を進めます（「今日」の「学習 →」がこの順に開きます）。日付は今日から計画の新規ノルマどおりに進めた場合。実習のない科は最後。` +
      (tight.length ? ` 余裕が1週間ない科：${tight.map(r => r.o.sub).join("・")}。` : " どの科も実習の1週間以上前に終わる見込みです。")),
    h("div", { style: "overflow:auto;max-height:460px" }, tbl),
    h("p", { class: "muted small", style: "margin:8px 0 0" }, `いまは ${cur.o.sub}（残り${cur.o.left}枚）。復習は毎日、新規は週の枚数でそろえれば、この見込みどおりに進みます。`));
}
F.orderPanel = orderPanel;
(function(){ const st = document.createElement("style"); st.textContent = `
.pl-stack{grid-template-columns:minmax(0,1fr)}
.fl-otab{width:100%;border-collapse:collapse;font-size:13px}
.fl-otab th{text-align:left;font-weight:600;color:var(--muted,#888);font-size:12px;padding:4px 6px;border-bottom:1px solid var(--line,#e5e2da);position:sticky;top:0;background:var(--panel,#fff)}
.fl-otab td{padding:6px;border-bottom:1px solid var(--line,#eee);white-space:nowrap}
.fl-otab td.num{text-align:right;font-variant-numeric:tabular-nums}
.fl-otab tr.now td{background:color-mix(in srgb,var(--accent,#2c5aa0) 8%,transparent)}
.fl-otab td.ok{color:#2f9e57}.fl-otab td.warn{color:#c07a12;font-weight:700}.fl-otab td.bad{color:#d9483b;font-weight:700}`; document.head.append(st); })();
const origPlan = VIEWS.plan;
VIEWS.plan = main => {
  origPlan(main);
  try { const p = orderPanel(); if (p){ const stack = main.querySelector(".pl-stack"); if (stack) stack.prepend(p); else main.append(p); } } catch(e){ console.warn(e); }
};

/* ---------- 週間レポート ---------- */
const monOf = T => { const d = plParse(T); const k = (d.getDay() + 6) % 7; return plAdd(T, -k); };
function weekReport(mon){
  const sun = plAdd(mon, 6), from = dayStartTs(dayOf(plParse(mon).getTime() + 12 * 3600e3)), to = dayStartTs(dayOf(plParse(sun).getTime() + 12 * 3600e3) + 1);
  const root = plCardDeck(), ids = root ? subtreeIds(root.id) : null;
  const logs = S.revlog.filter(r => r.id >= from && r.id < to);
  const seenBefore = new Set(); for (const r of S.revlog){ if (r.id >= from) break; seenBefore.add(r.cid); }
  const newBy = {}; let nNew = 0; const done = new Set();
  for (const r of logs){ if (seenBefore.has(r.cid) || done.has(r.cid)) continue; done.add(r.cid); const c = S.cards[r.cid]; if (!c || (ids && !ids.has(c.did))) continue; nNew++; const k = leafName(S.decks[c.did]?.name || ""); newBy[k] = (newBy[k] || 0) + 1; }
  const days = new Set(logs.map(r => dayOf(r.id))).size;
  const time = logs.reduce((a, r) => a + (r.time || 0), 0);
  const again = logs.filter(r => r.ease === 1).length;
  let qb = 0; try { for (const o of Object.values(qx().out)) if (o.d >= mon && o.d <= sun) qb += o.n || 0; } catch(e){}
  const s = S_(), quota = typeof plWeekStat === "function" && plQPlan() ? plWeekStat(mon).target : (s.cardNewDaily || 0) * (7 - (s.restPerWeek || 0));
  const gh = ghost();
  return { mon, sun, days, n: logs.length, time, again, nNew, quota, newBy, qb, ghost: gh ? gh.diff : null, at: Date.now() };
}
function reportBody(R){
  const top = Object.entries(R.newBy).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const fs = (() => { try { return plFocusStat({ T: T_() }); } catch(e){ return null; } })();
  const next = subjects().find(o => o.stage === "kj") || subjects().find(o => o.stage === "todo");
  const qbReady = subjects().filter(o => o.stage === "qb");
  const nr = nextRot();
  const tile = (v, k) => h("div", { class: "tile" }, h("div", { class: "v" }, String(v)), h("div", { class: "k" }, k));
  return h("div", {},
    h("div", { class: "tiles" },
      tile(`${R.days}/7日`, "勉強した日"), tile(`${R.nNew}枚`, `記述の新規（目安 ${R.quota}枚）`), tile(`${R.n}回`, "カードに答えた"),
      tile(fmtDur(R.time), "学習時間"), tile(R.n ? Math.round(R.again / R.n * 100) + "%" : "-", "もう一度の割合"), tile(`${R.qb}問`, "QB（記録した分）")),
    top.length ? h("p", { class: "small", style: "margin-top:10px" }, "はじめた科：", top.map(([k, v]) => `${k} ${v}枚`).join("・")) : null,
    R.ghost != null ? h("p", { class: "small", style: "font-weight:700" }, R.ghost >= 0 ? `ゴーストより +${R.ghost}枚 先行` : `ゴーストに ${-R.ghost}枚 遅れ`) : null,
    h("h3", { style: "margin-top:12px" }, "来週"),
    h("ul", { class: "small", style: "margin:4px 0 0 18px;padding:0" },
      next ? h("li", {}, `記述：${next.sub}（残り ${next.left}枚）`) : null,
      qbReady.length ? h("li", {}, `QB へ進める科：${qbReady.map(o => `${o.sub}（${o.qbTot - o.qbDone}問）`).join("・")}`) : null,
      fs && fs.tot && fs.left && !fs.over ? h("li", {}, `${plMD(fs.f.until)}の重点：残り ${fs.left}枚 → 1日 ${fs.need}枚`) : null,
      nr ? h("li", {}, `${plMD(nr.from)}から ${nr.name} の実習`) : null));
}
function showReport(R){ modal({ title: `週間レポート ${plMD(R.mon)}〜${plMD(R.sun)}`, wide: true, body: reportBody(R), buttons: [{ label: "閉じる", primary: true, value: true }] }); }
let _repShown = false;
function maybeReport(){
  if (_repShown) return;
  try {
    const p = pl(); p.reports ||= {};
    const T = T_(), mon = monOf(T), last = plAdd(mon, -7), now = new Date();
    if (!p.reportsFrom){ p.reportsFrom = last; markDirty(); } // はじめて使う週より前は出さない
    let R = null;
    if (now.getDay() === 0 && now.getHours() >= 18 && !p.reports[mon]) R = weekReport(mon);
    else if (!p.reports[last] && last >= p.reportsFrom){ const r = weekReport(last); if (r.n) R = r; else p.reports[last] = r; }
    if (!R) return;
    p.reports[R.mon] = R; markDirty(); _repShown = true;
    setTimeout(() => showReport(R), 700);
  } catch(e){ console.warn(e); }
}
F.report = () => showReport(weekReport(monOf(T_())));

/* 統計タブの下にレポートの一覧 */
const origStats = VIEWS.stats;
VIEWS.stats = main => {
  origStats(main);
  try {
    const p = pl(); const list = Object.values(p.reports || {}).filter(r => r.n).sort((a, b) => b.mon.localeCompare(a.mon));
    main.append(h("h3", { style: "margin-top:26px" }, "週間レポート"),
      h("div", { class: "panel" },
        h("div", { class: "row", style: "margin-bottom:6px" }, h("span", { class: "muted small" }, "日曜18時以降か、翌週はじめて開いたときに自動で出ます。"), h("div", { class: "spacer" }), h("button", { class: "btn sm", onclick: F.report }, "今週の途中経過")),
        ...(list.length ? list.slice(0, 12).map(r => h("div", { class: "row small fl-rep", onclick: () => showReport(r) },
          h("b", { style: "width:110px" }, `${plMD(r.mon)}〜${plMD(r.sun)}`), h("span", {}, `${r.days}日・新規${r.nNew}枚・${r.n}回・${fmtDur(r.time)}`), h("div", { class: "spacer" }),
          r.ghost != null ? h("span", { style: `color:${r.ghost >= 0 ? "var(--good)" : "var(--again)"}` }, r.ghost >= 0 ? `+${r.ghost}` : String(r.ghost)) : null)) : [h("p", { class: "muted small" }, "まだありません")])));
  } catch(e){ console.warn(e); }
};

/* ---------- ペットのホームにゴースト ---------- */
if (window.Game){
  const oh = Game.homePanel;
  Game.homePanel = function(){
    const panel = oh(); try { const gh = ghost(); const mini = panel && panel.querySelector(".gx-mini");
      if (gh && mini) mini.append(h("div", { class: "fl-gh-mini " + (gh.diff >= 0 ? "ahead" : "behind") }, ICO("ghost", 14), " ", ghostText(gh)));
      const r = activeRot(); const btns = panel && panel.querySelector(".gbtns");
      if (r && btns) btns.append(h("button", { class: "gbtn", onclick: () => memoModal(r) }, ICO("memo", 16), "症例メモ"));
    } catch(e){}
    return panel;
  };
}

const css = `
.fl-row{display:grid;grid-template-columns:150px 28px minmax(60px,1fr) 64px 22px minmax(60px,1fr) 70px 124px;gap:6px 8px;align-items:center;padding:7px 8px;border-radius:8px;margin-top:4px;font-size:.88rem}
.fl-row.hl{background:color-mix(in srgb,var(--accent) 10%,transparent)}
.fl-row .nm{font-weight:700;white-space:nowrap}
.fl-row .lb{font-size:.72rem;color:var(--ink2)}
.fl-row .nb{font-variant-numeric:tabular-nums;font-size:.8rem;text-align:right;color:var(--ink2)}
.fl-row .bt{display:flex;gap:4px;justify-content:flex-end}
.fl-row .pl-pb{height:7px}
.fl-tag{display:inline-block;margin-left:6px;font-size:.7rem;padding:0 6px;border-radius:5px;background:var(--accent);color:#fff;vertical-align:middle}
.fl-tag.ok{background:var(--good)}
.fl-ghost{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px;padding:8px 12px;border-radius:9px;font-weight:700}
.fl-ghost.ahead{background:color-mix(in srgb,var(--good) 12%,transparent)}
.fl-ghost.behind{background:color-mix(in srgb,var(--again) 10%,transparent)}
.fl-ghost .btn{margin-left:auto}
.fl-gh-mini{font-size:.76rem;padding:2px 8px;border-radius:6px;font-weight:700}
.fl-gh-mini.ahead{color:var(--good)}.fl-gh-mini.behind{color:var(--again)}
.fl-draft{font-size:.85rem;padding:6px 10px;border:1px dashed var(--line);border-radius:8px;margin-top:4px;cursor:pointer}
.fl-draft:hover{background:var(--surface2)}
.fl-rep{padding:6px 4px;border-top:1px solid var(--line);cursor:pointer;gap:10px}
.fl-rep:hover{background:var(--surface2)}
@media (max-width:640px){.fl-row{grid-template-columns:auto auto 1fr 56px;}.fl-row .bt{grid-column:1/-1}}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);
try { if (currentView === "today" || currentView === "stats" || currentView === "decks") route(true); } catch(e){}
})();
