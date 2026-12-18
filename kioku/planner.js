/* ============================================================
   今日・計画（旧「国試 Planner」を Kioku に統合したもの）
   - QB の解いた数は「問題演習」の記録（S.qx.out）をそのまま使う
   - 計画・設定・週の目標は S.pl に入れ、Kioku のデータと一緒に同期する
   - 旧 国試 Planner の記録（localStorage / Firestore progress/kokushi_user1）は初回に一度だけ取り込む
   qbank.js の後に読み込む。S・h・today()・qx() などは index.html / qbank.js のものを使う。
   ============================================================ */
"use strict";

const PL_GROUPS = { major: "メジャー（内科・外科）", pedob: "小児・産婦", minor: "マイナー・救急", public: "公衆衛生", hisshu: "必修・総論",
  k_new: "直近5回（116〜120回）", k_mid: "111〜115回", k_101: "101〜110回", k_old: "100回以前" };
const PL_QB_GROUP = { GI: "major", LV: "major", CV: "major", EN: "major", KD: "major", IM: "major", HE: "major", IF: "major", RS: "major", NR: "major",
  TX: "minor", ER: "minor", AN: "minor", GN: "hisshu", PE: "pedob", GY: "pedob", OB: "pedob", OP: "minor", EA: "minor", OR: "minor",
  PS: "minor", DE: "minor", UR: "minor", RA: "minor", PH: "public", HS: "hisshu" };
const PL_COLOR = { qb: "var(--accent)", kai: "var(--good)" };
const PL_BANKS = () => Object.keys(QX_BANKS);

/* ---------- 日付（Kioku の「1日の始まり」に合わせる） ---------- */
const plPad = n => String(n).padStart(2, "0");
const plYmd = d => `${d.getFullYear()}-${plPad(d.getMonth() + 1)}-${plPad(d.getDate())}`;
const plParse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const plAdd = (s, n) => { const d = plParse(s); d.setDate(d.getDate() + n); return plYmd(d); };
const plDiff = (a, b) => Math.round((plParse(b) - plParse(a)) / 86400000);
const plWeek = s => { const d = plParse(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return plYmd(d); };
const PL_DOW = ["日", "月", "火", "水", "木", "金", "土"];
const plMD = s => { const d = plParse(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
const plMDW = s => { const d = plParse(s); return `${d.getMonth() + 1}/${d.getDate()}(${PL_DOW[d.getDay()]})`; };
const plYM = s => { const d = plParse(s); return `${d.getFullYear()}年${d.getMonth() + 1}月`; };
const plToday = () => qxYmd(today());

/* ---------- データ ---------- */
function pl(){
  if (!S.pl || typeof S.pl !== "object") S.pl = {};
  const p = S.pl;
  // cardNewDaily: カードの新規ノルマ（枚/日、0 ならカードは連続記録に入れない）／cardDeck: その対象デッキ名（"" ならすべて）
  // 足りない項目だけ埋める（オブジェクトを作り直さない：作り直すと、画面を描いたときに受け取った settings への変更が消えてしまう）
  const def = { examDate: "2029-02-03", minDaily: 5, restPerWeek: 1, rot: "", rotUntil: "", cardNewDaily: 20, cardDeck: "", focus: null };
  if (!p.settings || typeof p.settings !== "object") p.settings = {};
  for (const k in def) if (!(k in p.settings)) p.settings[k] = def[k];
  p.plan ||= {};
  p.plan.qb ||= [{ due: "2028-03-31", wrongOnly: false }, { due: "2028-09-30", wrongOnly: false }, { due: "2028-12-31", wrongOnly: true }];
  p.plan.kai ||= [{ due: "2029-01-15", wrongOnly: false }];
  p.logs ||= []; p.tomb ||= []; p.weekGoals ||= {};
  if (!p.dayPlans || typeof p.dayPlans !== "object") p.dayPlans = {};
  if (!p.setupKj) plSetupKijutsu(p);
  return p;
}
/* 一度だけ（2026/12）：「さとし記述デッキを終わらせる」に合わせる。対象デッキを記述デッキに、QBはノルマから外し、
   ほかのデッキは非表示（カードは残す）。期限つきの重点は flow.js が実習の日程から決める（次の実習の科を前日までに）。
   記述デッキがまだ読み込まれていないときは何もしない（データの読み込み後にもう一度呼ばれる） */
function plSetupKijutsu(p){
  const root = typeof deckByName === "function" ? deckByName("さとし記述デッキ") : null; if (!root) return;
  const st = p.settings;
  if (!st.cardDeck) st.cardDeck = root.name;
  st.minDaily = 0;
  for (const d of rootDecks()) if (d.id !== root.id) d.hidden = true;
  if (st.cardNewDaily > 0) for (const id of subtreeIds(root.id)){ const x = S.decks[id], lim = opts(id).newPerDay; if (lim > 0 && lim < st.cardNewDaily) x.opts = Object.assign({}, x.opts, { newPerDay: st.cardNewDaily }); }
  p.setupKj = Date.now();
  try { markDirty(); } catch(e){}
}
const plPlan = b => pl().plan[b];
function plChs(b){
  return QX_BANKS[b].ch.map(([id, name, n]) => ({ id, name, n,
    group: b === "qb" ? (PL_QB_GROUP[id] || "major") : (() => { const k = +id.slice(1); return k >= 116 ? "k_new" : k >= 111 ? "k_mid" : k >= 101 ? "k_101" : "k_old"; })() }));
}
const plCh = (b, id) => plChs(b).find(c => c.id === id);
// 問題演習の記録＋旧 Planner から取り込んだ記録。周回は計画の周回数までに丸める
function plLogs(){
  const P = pl(), out = [];
  for (const l of Object.values(qx().out)) if (l && l.n > 0 && QX_BANKS[l.b]) out.push({ ...l, r: clamp(l.r || 1, 1, P.plan[l.b].length), kx: true });
  const tomb = new Set(P.tomb);
  for (const l of P.logs) if (l && QX_BANKS[l.b] && !tomb.has(l.id)) out.push({ ...l, r: clamp(l.r || 1, 1, P.plan[l.b].length) });
  return out;
}

/* ---------- 集計（旧 国試 Planner と同じ考え方） ---------- */
function plIndex(logs, excludeDate){
  const idx = {}; for (const b of PL_BANKS()) idx[b] = {};
  for (const l of logs){
    if (excludeDate && l.d >= excludeDate) continue;
    const R = idx[l.b][l.r] ||= {};
    const C = R[l.c] ||= { n: 0, w: 0, wn: 0, last: "" };
    C.n += l.n; if (l.w != null){ C.w += l.w; C.wn += l.n; }
    if (l.d > C.last) C.last = l.d;
  }
  return idx;
}
function plTarget(idx, b, r, ch){
  const p = plPlan(b)[r - 1];
  if (p && Array.isArray(p.groups) && p.groups.length && !p.groups.includes(ch.group)) return 0; // その周回で解く範囲だけ（例：回数別は直近5回）
  if (r === 1 || !p || !p.wrongOnly) return ch.n;
  const prevT = plTarget(idx, b, r - 1, ch), prev = (idx[b][r - 1] || {})[ch.id];
  if (prev && prev.wn > 0) return Math.min(prevT, Math.round(prevT * prev.w / prev.wn));
  return Math.round(prevT * 0.3);
}
const plDone = (idx, b, r, c) => ((idx[b][r] || {})[c] || { n: 0 }).n;
function plRound(idx, b, r){
  let tot = 0, done = 0;
  for (const ch of plChs(b)){ const t = plTarget(idx, b, r, ch); tot += t; done += Math.min(t, plDone(idx, b, r, ch.id)); }
  return { tot, done, rem: Math.max(0, tot - done) };
}
function plCurRoundCh(idx, b, ch){ const P = plPlan(b); for (let r = 1; r <= P.length; r++) if (plDone(idx, b, r, ch.id) < plTarget(idx, b, r, ch)) return r; return P.length; }
function plCurRound(idx, b){ const P = plPlan(b); for (let r = 1; r <= P.length; r++) if (plRound(idx, b, r).rem > 0) return r; return P.length; }
/** QB を始める日（settings.qbStart）より前は、周回の残り日数に数えない */
function plQbFrom(T){ const q = pl().settings.qbStart; return q && q > T ? q : T; }
/** その日の QB の最低ライン：時期で変わるノルマの qb（あれば）→ なければ minDaily */
function plQbMin(d){
  const P = plQPlan(); if (P){ let row = null; for (const r of P) if (r.from && r.from <= d) row = r; if (row && row.qb != null && row.qb !== "") return Math.max(0, row.qb | 0); }
  return pl().settings.minDaily || 0;
}
const plEff = days => Math.max(1, days * (7 - pl().settings.restPerWeek) / 7);
function plPace(idx, b, T){
  let cum = 0, need = 0; const rows = [];
  plPlan(b).forEach((p, i) => {
    const st = plRound(idx, b, i + 1); cum += st.rem;
    const days = plDiff(plQbFrom(T), p.due) + 1, overdue = plDiff(T, p.due) + 1 <= 0 && st.rem > 0;
    if (!overdue && days > 0) need = Math.max(need, cum / plEff(days));
    rows.push({ r: i + 1, ...st, days, overdue, cum });
  });
  return { need, rows };
}
const plTotals = logs => { const m = {}; for (const l of logs) m[l.d] = (m[l.d] || 0) + l.n; return m; };

/* ---------- カード（フラッシュカード）の記録 ---------- */
// 対象デッキ（とそのサブデッキ）の id。対象が「すべて」または見つからなければ null
function plCardDeck(){ const n = pl().settings.cardDeck; return n ? deckByName(n) || null : null; }
/* 計画から外すデッキ：settings.kjSkipBasic のとき、名前に基礎医学の科（またはまとまり「基礎」）が入ったデッキ。
   国試に出ないので、新規ノルマ・残りの枚数・回す順番から外し、新規も出さない（カードは消さない。復習は今までどおり出る） */
const PL_BASIC = ["基礎", "免疫学", "分子生物学", "微生物学", "生化学", "生理学", "病理学総論", "発生学", "細胞生物学", "組織解剖学", "薬理学"];
let plSkipCache = { key: "", set: new Set() };
function plSkipIds(){
  const s = pl().settings, d = plCardDeck(); if (!s.kjSkipBasic || !d) return new Set();
  const key = d.id + ":" + Object.keys(S.decks).length + ":" + Object.values(S.decks).reduce((a, x) => a + (x.name || "").length, 0); // デッキ名を変えたら作り直す
  if (plSkipCache.key !== key){
    const set = new Set();
    for (const id of subtreeIds(d.id)){ const x = S.decks[id]; if (x && x.name.split("::").some(p => PL_BASIC.includes(p))) set.add(id); }
    plSkipCache = { key, set };
  }
  return plSkipCache.set;
}
function plSkipCount(){ const d = plCardDeck(); if (!d) return 0; let n = 0; const sk = new Set(); for (const id of subtreeIds(d.id)){ const x = S.decks[id]; if (x && x.name.split("::").some(p => PL_BASIC.includes(p))) sk.add(id); } for (const c of Object.values(S.cards)) if (sk.has(c.did)) n++; return n; }
function plCardIds(){ const d = plCardDeck(); if (!d) return null; const all = subtreeIds(d.id), sk = plSkipIds(); if (!sk.size) return all; return new Set([...all].filter(id => !sk.has(id))); }
// 日付 → { n: その日に初めて学習したカード数, r: 答えた回数, ms: かかった時間 }。復習ログ（S.revlog）から数える
function plCardDays(){
  const ids = plCardIds(), seen = new Set(), out = {};
  for (const r of S.revlog){
    const first = !seen.has(r.cid); seen.add(r.cid);
    const c = S.cards[r.cid]; if (!c || (ids && !ids.has(c.did))) continue;
    const o = out[qxYmd(dayOf(r.id))] ||= { n: 0, r: 0, ms: 0 };
    if (first && r.type === 0) o.n++;
    o.r++; o.ms += r.time || 0;
  }
  return out;
}
// 対象デッキのカードの在庫：tot 全部／seen 学習したことがある／mature 定着（間隔21日以上）／left まだ新規
function plCardStock(){
  const ids = plCardIds(); let tot = 0, seen = 0, mature = 0, left = 0;
  for (const c of Object.values(S.cards)){
    if (ids && !ids.has(c.did)) continue;
    if (c.type === 0 && c.queue === -1) continue; // 一時停止した新規は数えない（回す順番・科ごとの流れと同じ）
    tot++;
    if (c.type === 0) left++; else { seen++; if (c.type === 2 && c.ivl >= 21) mature++; }
  }
  return { tot, seen, mature, left };
}
/* ---------- 期限つきの重点目標（例：1/15までに整形・循環器・呼吸器） ----------
   settings.focus = { subjects: ["整形外科", …], until: "YYYY-MM-DD" }。対象デッキ（cardDeck）の中で、
   いちばん下の名前が subjects に当たるデッキ（一問一答も疾患まとめも）をまとめて数える */
function plFocus(){ const f = pl().settings.focus; return f && f.until && (f.subjects || []).length ? f : null; }
function plFocusGroups(){
  const f = plFocus(); if (!f) return [];
  const root = plCardDeck(), pool = root ? [...subtreeIds(root.id)].map(id => S.decks[id]).filter(Boolean) : Object.values(S.decks);
  return f.subjects.map(sub => ({ sub, decks: pool.filter(d => leafName(d.name) === sub).sort((a, b) => a.name.localeCompare(b.name, "ja")) })).filter(g => g.decks.length);
}
function plFocusStat(X){
  const f = plFocus(); if (!f) return null;
  const T = X.T, groups = plFocusGroups(); if (!groups.length) return { f, groups, tot: 0 };
  const owner = {}; // deck id -> group index（サブデッキも含める）
  groups.forEach((g, i) => { for (const d of g.decks) for (const id of subtreeIds(d.id)) owner[id] = i; });
  for (const g of groups){ g.tot = 0; g.left = 0; }
  for (const c of Object.values(S.cards)){ const i = owner[c.did]; if (i == null || c.queue === -1) continue; groups[i].tot++; if (c.type === 0) groups[i].left++; }
  // 最近7日に重点デッキで初めて学習した枚数
  const seen = new Set(), from = plAdd(T, -6); let n7 = 0, nT = 0;
  for (const r of S.revlog){ if (seen.has(r.cid)) continue; seen.add(r.cid); const c = S.cards[r.cid]; if (!c || owner[c.did] == null || r.type !== 0) continue; const d = qxYmd(dayOf(r.id)); if (d >= from && d <= T){ n7++; if (d === T) nT++; } }
  const tot = groups.reduce((a, g) => a + g.tot, 0), left = groups.reduce((a, g) => a + g.left, 0);
  const days = Math.max(0, plDiff(T, f.until) + 1);                       // 今日も入れる
  const rest = Math.floor(days / 7) * (pl().settings.restPerWeek || 0);  // 休み券の分は勉強しない日として引く
  const studyDays = Math.max(1, days - rest);
  const need = left ? Math.ceil((left + nT) / studyDays) : 0;             // 今日の分も含めた1日あたり
  const pace = n7 / 7;
  const next = groups.flatMap(g => g.decks).find(d => { const c = deckCounts(d.id, buildIndex()); return c.n > 0; }) || null;
  return { f, groups, tot, left, days, studyDays, need, pace, n7, nT, next, over: days === 0 };
}
/* ---------- 今日使える時間から、新規の枚数を決める ----------
   S.pl.dayPlans[日付] = { min: 使える分, cap: その日の新規の枚数 }。決めた日は、カードのノルマが cap 枚になり、
   学習でも新規は cap 枚までしか出ない（復習は今までどおり全部出る）。決めていない日は今までどおり */
function plDayPlan(d){ const p = S.pl && S.pl.dayPlans; return (p && p[d]) || null; }
function plNewQuota(d){ const q = plPlanQuota(d), dp = plDayPlan(d); return dp ? Math.min(q, dp.cap) : q; }
/* ---------- 時期で変わる新規ノルマ（週の枚数で数える） ----------
   settings.quotaPlan = [{ from: "YYYY-MM-DD", wd: 平日の枚数, we: 土日の枚数 }, …]（from の早い順）。
   その日に当たるいちばん新しい行の枚数がその日のノルマ。土日は、その週の平日に足りなかった分を
   残りの土日で割って上乗せする（1日あたり、その日の枚数までしか足さない）。週をまたいでは持ち越さない。
   予定が無ければ今までどおり cardNewDaily 枚 */
const PL_QUOTA_PLAN = [{ from: "2026-12-18", wd: 20, we: 20 }, { from: "2027-01-18", wd: 8, we: 15 }, { from: "2027-12-01", wd: 5, we: 10 }, { from: "2028-02-01", wd: 5, we: 10, qb: 40 }];
const plIsWE = d => { const k = plParse(d).getDay(); return k === 0 || k === 6; };
function plQPlan(){ const q = pl().settings.quotaPlan; return Array.isArray(q) && q.length ? q : null; }
function plBaseQuota(d){
  const P = plQPlan(); if (!P) return pl().settings.cardNewDaily;
  let row = null; for (const r of P) if (r.from && r.from <= d) row = r;
  if (!row) row = P[0];
  return Math.max(0, (plIsWE(d) ? row.we : row.wd) | 0);
}
let plCDCache = { n: -1, v: null };
// 記録の数と最後の1件、対象デッキで見分ける（元に戻す→別のカードを答える、で数が同じでも中身が変わるため）
function plCardDaysCached(){ const k = S.revlog.length + ":" + (S.revlog.length ? S.revlog[S.revlog.length - 1].id + S.revlog[S.revlog.length - 1].cid : 0) + ":" + (pl().settings.cardDeck || "") + ":" + !!pl().settings.kjSkipBasic; if (plCDCache.n !== k || !plCDCache.v){ plCDCache = { n: k, v: plCardDays() }; } return plCDCache.v; }
/** その日のノルマ（予定＋土日の取り返し） */
function plPlanQuota(d){
  const base = plBaseQuota(d);
  if (!plQPlan() || !plIsWE(d)) return base;
  const mon = plWeek(d), cd = plCardDaysCached(), start = plQPlan()[0].from || mon; // 予定を入れる前の日は数えない
  let need = 0, done = 0;
  for (let x = mon < start ? start : mon; x < d; x = plAdd(x, 1)){ need += plBaseQuota(x); done += (cd[x] || { n: 0 }).n; }
  const short = Math.max(0, need - done), daysLeft = plParse(d).getDay() === 6 ? 2 : 1;
  return base + Math.min(base, Math.ceil(short / daysLeft));
}
/** その週（月〜日）の新規の目標と、ここまでの数 */
function plWeekStat(d){
  const mon = plWeek(d), cd = plCardDaysCached(); let target = 0, done = 0;
  const start = (plQPlan() || [{}])[0].from || "";
  for (let i = 0; i < 7; i++){ const x = plAdd(mon, i); if (x < start) continue; target += plBaseQuota(x); if (x <= d) done += (cd[x] || { n: 0 }).n; }
  return { mon, target, done };
}
/** 残り left 枚を予定どおりに進めたら終わる日（休み券は使わない計算） */
function plFinishByPlan(left, T){
  if (!left) return T; let d = T, n = 0;
  for (let i = 0; i < 3000; i++){ const q = plBaseQuota(d); n += q; if (n >= left) return d; d = plAdd(d, 1); }
  return null;
}
/** 今日の基本の枚数を cardNewDaily に入れておく（ペット・ゴーストなど cardNewDaily を見ている所のため）。
    予定の最大の枚数（土日の上乗せ込み）までデッキの「新規カード/日」を上げる */
function plSyncQuota(){
  const s = pl().settings;
  // 一度だけ（2026/12/18）：決めた計画（1/17まで毎日20 → 1/18から平日8・土日15 → 12/1から平日5・土日10）を入れる
  if (!s.quotaPlanSet && plCardDeck()){ s.quotaPlan = PL_QUOTA_PLAN.map(r => ({ ...r })); s.quotaPlanSet = Date.now(); markDirty(); }
  // 一度だけ（2026/12/18）：QB は記述の新規が終わる 2028/2/1 から。分野別1周目 7/31・2周目（誤答だけ）10/31、回数別は直近5回だけ 2029/1/15。
  // QB の最低ラインは 2/1 から 1日40問（記述の新規は残っていれば平日5・土日10のまま）
  if (!s.qbPlan2028 && plCardDeck()){
    const P0 = pl().plan;
    P0.qb = [{ due: "2028-07-31", wrongOnly: false }, { due: "2028-10-31", wrongOnly: true }];
    P0.kai = [{ due: "2029-01-15", wrongOnly: false, groups: ["k_new"] }];
    s.qbStart = "2028-02-01";
    if (Array.isArray(s.quotaPlan) && !s.quotaPlan.some(r => r.from === "2028-02-01")){ const last = s.quotaPlan.at(-1); s.quotaPlan.push({ from: "2028-02-01", wd: last.wd, we: last.we, qb: 40 }); s.quotaPlan.sort((a, b) => a.from.localeCompare(b.from)); }
    s.qbPlan2028 = Date.now(); markDirty();
  }
  // 一度だけ（2026/12/18）：ゴーストを計画の始まり（12/18）にそろえる。それまでにはじめた枚数から、計画どおりに進む自分
  if (!s.ghostPlan && plCardDeck() && plQPlan()){
    const ids = plCardIds(), st = plParse(plQPlan()[0].from), t0 = dayStartTs(Math.round(Date.UTC(st.getFullYear(), st.getMonth(), st.getDate()) / DAY)), seen = new Set(); let base = 0;
    for (const r of S.revlog){ if (r.id >= t0) break; if (seen.has(r.cid)) continue; seen.add(r.cid); const c = S.cards[r.cid]; if (c && (!ids || ids.has(c.did))) base++; }
    s.ghost = { from: plQPlan()[0].from, base, perDay: s.cardNewDaily }; s.ghostPlan = Date.now(); markDirty();
  }
  // 一度だけ（2026/12/18）：基礎医学は国試に出ないので計画から外す（計画の設定のチェックで戻せる）
  if (s.kjSkipBasic === undefined && plCardDeck()){ s.kjSkipBasic = true; plSkipCache.key = ""; markDirty(); }
  const P = plQPlan(); if (!P) return;
  const b = plBaseQuota(plToday()); if (s.cardNewDaily !== b){ s.cardNewDaily = b; markDirty(); }
  const mx = Math.max(...P.map(r => Math.max(r.wd | 0, r.we | 0) * 2)), d = plCardDeck(); if (!d || !mx) return;
  for (const id of subtreeIds(d.id)){ const x = S.decks[id], lim = opts(id).newPerDay; if (lim > 0 && lim < mx){ x.opts = Object.assign({}, x.opts, { newPerDay: mx }); markDirty(); } }
}
let plCapCache = { key: "", set: null };
/** index.html の remaining() から呼ばれる：今日の新規をあと何枚出してよいか（決めていない日・対象外のデッキは null） */
/** 今日の新規をあと何枚出してよいか。時間から決めた日（dayPlans）か、時期で変わるノルマ（quotaPlan）があるときだけ。
    対象デッキの外は null（今までどおりデッキの上限だけ）。計画から外したデッキ（基礎医学など）は 0。
    「今日の上限を増やす」で足した分は index.html の remaining() が上に足す */
function plDayCap(did){
  const T = plToday(), dp = plDayPlan(T), P = plQPlan(); if (!dp && !P) return null;
  const root = plCardDeck();
  let doneN = 0;
  if (root){
    const key = root.id + ":" + Object.keys(S.decks).length;
    if (plCapCache.key !== key) plCapCache = { key, set: subtreeIds(root.id) };
    if (!plCapCache.set.has(did)) return null;
    if (plSkipIds().has(did)) return 0;
    doneN = (S.today.decks[root.id] || {}).n || 0;
  } else for (const d of rootDecks()) doneN += (S.today.decks[d.id] || {}).n || 0;
  return Math.max(0, plNewQuota(T) - doneN);
}
/** 「今日あと何分？」のスライダー。復習を先に全部入れて、残りの時間に入る新規の枚数を出す */
function plTimeBox(o){
  const { T, cn, quota, revLeft, perNew, perRev } = o;
  const P = pl(), dp = plDayPlan(T), quotaLeft = Math.max(0, quota - cn);
  const fullMin = Math.ceil((quotaLeft * perNew + revLeft * perRev) / 60000);
  const MAXM = 300, STEP = 15;
  const start = dp ? dp.min : Math.min(MAXM, Math.max(STEP, Math.ceil(fullMin / STEP) * STEP));
  const calc = m => {
    const avail = m * 60000, revT = revLeft * perRev;
    const fit = avail >= revT ? Math.floor((avail - revT) / perNew) : 0;
    const nw = Math.min(quotaLeft, fit);
    return { m, revT, nw, newT: nw * perNew, spare: Math.max(0, avail - revT - nw * perNew), short: Math.max(0, revT - avail) };
  };
  const mins = ms => `約${Math.max(1, Math.round(ms / 60000))}分`;
  const hm = m => m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + "分" : ""}`;
  const val = h("b", { class: "pl-tb-val" }, hm(start));
  const out = h("div", { class: "pl-tb-out" });
  const btn = h("button", { class: "btn sm primary" });
  const range = h("input", { type: "range", min: "0", max: String(MAXM), step: String(STEP), value: String(start), class: "pl-tb-range", "aria-label": "今日あと使える時間（分）" });
  const ticks = h("div", { class: "pl-tb-ticks" }, ...[0, 60, 120, 180, 240, 300].map(m => h("span", { style: `left:${m / MAXM * 100}%` }, m ? `${m / 60}h` : "0")));
  let R = null;
  const paint = () => {
    const m = +range.value; R = calc(m);
    val.textContent = hm(m); val.classList.remove("snap"); void val.offsetWidth; val.classList.add("snap");
    range.style.setProperty("--p", (m / MAXM * 100) + "%");
    const bar = h("div", { class: "pl-stk", style: "margin:6px 0 4px" },
      h("i", { style: `width:${Math.min(100, R.revT / Math.max(1, m * 60000, R.revT) * 100)}%;background:var(--rev)` }),
      h("i", { style: `width:${R.newT / Math.max(1, m * 60000, R.revT) * 100}%;background:var(--accent)` }));
    let line;
    if (R.short > 0) line = `復習 ${revLeft}枚だけで${mins(R.revT)}。今日は新規なしで、復習を先に。入りきらない復習（${mins(R.short)}）は明日に回ってOK。`;
    else if (R.nw >= quotaLeft) line = `ノルマどおりできる：復習 ${revLeft}枚（${mins(R.revT)}）＋新規 ${quotaLeft}枚（${mins(R.newT)}）${R.spare >= 60000 ? `。余り${mins(R.spare)}` : ""}`;
    else line = `復習 ${revLeft}枚（${mins(R.revT)}）を先に → 残りで新規 ${R.nw}枚（${mins(R.newT)}）`;
    out.replaceChildren(bar, h("div", { class: "small" }, line));
    const same = dp && dp.cap === cn + R.nw && dp.min === m;
    if (R.nw >= quotaLeft){ btn.textContent = dp ? "ノルマどおりに戻す" : "ノルマどおりでOK"; btn.disabled = !dp; }
    else { btn.textContent = same ? "決定ずみ" : `今日は新規 ${cn + R.nw}枚にする`; btn.disabled = !!same; }
  };
  btn.onclick = () => {
    if (!R) return;
    if (R.nw >= quotaLeft){ delete P.dayPlans[T]; toast("今日の新規はノルマどおりに戻しました"); }
    else {
      P.dayPlans[T] = { min: R.m, cap: cn + R.nw };
      for (const k of Object.keys(P.dayPlans)) if (k < plAdd(T, -60)) delete P.dayPlans[k];   // 古い日は消す
      toast(`今日の新規は ${cn + R.nw}枚。復習を先にやろう`);
    }
    markDirty(); route(true);
  };
  range.addEventListener("input", paint);
  paint();
  return h("div", { class: "pl-tb" + (dp ? " on" : "") },
    h("div", { class: "row", style: "gap:8px;align-items:baseline" },
      h("span", { class: "small" }, dp ? `今日は「あと ${hm(dp.min)}」で新規 ${dp.cap}枚に決めています` : "今日あと何分できる？"), h("div", { class: "spacer" }), val),
    h("div", { class: "pl-tb-track" }, range, ticks), out,
    h("div", { class: "row", style: "margin-top:6px" }, h("span", { class: "muted small" }, "時間が少ない日は、新規を減らして復習を0に"), h("div", { class: "spacer" }), btn));
}
// 1日の達成判定。QB は最低ライン、カードは新規ノルマ（新規が残っていなければ「その日に復習した」でよい）
function plDay(X, d){
  const s = pl().settings, q = X.totals[d] || 0, c = X.cards[d] || { n: 0, r: 0, ms: 0 };
  const qMin = plQbMin(d), qOn = qMin > 0, qOK = q >= qMin, cardOn = s.cardNewDaily > 0;
  const need = plNewQuota(d);   // 時間から決めた日はその枚数（0枚の日は、復習をしていればよい）
  const cOK = !cardOn || (c.n >= need && (need > 0 || c.r > 0)) || (X.stock.left === 0 && c.r > 0);
  return { q, c, qOn, qOK, cOK, cardOn, ok: qOK && cOK, any: q > 0 || c.r > 0 };
}
function plStreak(X){
  const { T, totals, cards } = X, { restPerWeek: rest } = pl().settings;
  const dates = [...new Set([...Object.keys(totals).filter(d => totals[d] > 0), ...Object.keys(cards).filter(d => cards[d].r > 0)])].filter(d => d <= T).sort();
  const status = {};
  if (!dates.length) return { cur: 0, best: 0, status, studyDays: 0, restLeft: rest };
  let cur = 0, best = 0, wk = "", used = 0;
  for (let d = dates[0]; d <= T; d = plAdd(d, 1)){
    const ws = plWeek(d); if (ws !== wk){ wk = ws; used = 0; }
    const D = plDay(X, d);
    if (D.ok){ cur++; status[d] = "done"; }
    else if (d === T) status[d] = D.any ? "part" : "";
    else if (used < rest && cur > 0){ used++; status[d] = D.any ? "part" : "rest"; }
    else { cur = 0; status[d] = D.any ? "part" : "miss"; }
    best = Math.max(best, cur);
  }
  return { cur, best, status, studyDays: dates.length, first: dates[0], restLeft: Math.max(0, rest - used) };
}
// ヒートマップ。濃さ＝QBとカードのノルマをどれだけこなしたか（両方達成で濃い緑、QBも2倍以上でいちばん濃い）
function plHeatmap(X, weeks){
  const { T } = X, s = pl().settings, st = plStreak(X), start = plAdd(plWeek(T), -(weeks - 1) * 7);
  const hm = h("div", { class: "pl-hm" }); let days = 0, qsum = 0, csum = 0;
  for (let i = 0, d = start; i < weeks * 7; i++, d = plAdd(d, 1)){
    const D = plDay(X, d);
    if (d <= T){ if (D.ok) days++; qsum += D.q; csum += D.c.n; }
    let cls;
    if (d > T) cls = "fut";
    else if (!D.any) cls = st.status[d] === "rest" ? "rest" : "";
    else if (!D.qOK && !D.cOK) cls = "l1";
    else if (!D.ok) cls = "l2";
    else cls = D.q >= plQbMin(d) * 2 ? "l4" : "l3";
    if (d === T) cls += " td";
    hm.append(h("i", { class: cls, title: `${plMDW(d)}  QB ${D.q}問・新規カード ${D.c.n}枚・復習 ${D.c.r}回` }));
  }
  return { el: hm, days, qsum, csum };
}
function plPhase(T){
  const m = plDiff(T, pl().settings.examDate) / 30.44;
  const phases = [
    { k: "base", name: "土台づくり期", ic: "sprout", from: 99, to: 15, desc: "実習で回っている科をQBで少しずつ。大事なのは量より「毎日ゼロにしない」こと。最低ラインだけの日があってOK。" },
    { k: "r1", name: "1周目完走期", ic: "walk", from: 15, to: 9, desc: "QB分野別の1周目を全科目そろえる時期。苦手科目は後回しにせず、週に1回は触れておく。" },
    { k: "r2", name: "2周目・模試期", ic: "run", from: 9, to: 4, desc: "分野別の2周目と回数別の通し演習で定着。模試の結果で弱い科目を計画に戻す。" },
    { k: "fin", name: "仕上げ期", ic: "target", from: 4, to: 1, desc: "誤答の解き直し・必修・公衆衛生を厚めに。新しい問題集には手を広げない。" },
    { k: "last", name: "直前期", ic: "flame", from: 1, to: -99, desc: "必修と誤答の最終確認。生活リズムを本番に合わせる。" },
  ];
  return { phases, cur: phases.find(p => m <= p.from && m > p.to) || phases[phases.length - 1], months: m };
}
function plRot(T){ const s = pl().settings; return s.rot && !(s.rotUntil && s.rotUntil < T) ? s.rot : (window.Flow ? Flow.rotQb(T) : ""); }

/* ---------- 問題演習へ移動 ---------- */
function plOpenChapter(b, c){
  QXU.bank = b; qxLS("kioku-qx-bank", b); QXU.mode = "home"; QXU.marks = {};
  const r = qxRecState(b); r.c = c; r.from = qxNextNew(b, c); markDirty();
  go("drill"); setTimeout(() => $("#qx-rec")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
}

/* ---------- 見た目 ---------- */
const PL_CSS = `
.pl-hero{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.pl-hero h1{margin:0}
.pl-hero .cd{font-size:.9rem;color:var(--ink2)}
.pl-hero .cd b{font-size:1.25rem;color:var(--ink);font-variant-numeric:tabular-nums}
.pl-stack{display:grid;gap:14px}
.pl-big{font-size:2.6rem;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.pl-big small{font-size:1rem;font-weight:400;color:var(--ink2);margin-left:4px}
.pl-bar{position:relative;height:10px;border-radius:5px;background:var(--surface2);border:1px solid var(--line);overflow:visible;margin:12px 0 18px}
.pl-bar>i{display:block;height:100%;border-radius:5px;background:var(--accent)}
.pl-bar .mk{position:absolute;top:-4px;width:2px;height:16px;background:var(--ink2)}
.pl-bar .ml{position:absolute;top:14px;transform:translateX(-50%);font-size:.7rem;color:var(--ink2);white-space:nowrap}
.pl-pb{height:7px;border-radius:4px;background:var(--surface2);overflow:hidden;flex:1}
.pl-pb>i{display:block;height:100%;border-radius:4px}
.pl-sug{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid var(--line);background:var(--surface);border-radius:11px;padding:10px 12px;margin-top:8px;cursor:pointer}
.pl-sug:hover{background:var(--surface2)}
.pl-sug .tag{font-size:.72rem;font-weight:700;border-radius:6px;padding:2px 7px;white-space:nowrap;color:#fff}
.pl-sug .nm{font-weight:700}
.pl-sug .sb{font-size:.8rem;color:var(--ink2)}
.pl-sug .go{margin-left:auto;color:var(--muted)}
.pl-bk{font-size:.72rem;font-weight:700;border-radius:5px;padding:1px 6px;margin-right:4px;white-space:nowrap}
.pl-bk.qb{background:var(--accent-soft);color:var(--accent)}
.pl-bk.kai{background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}
.pl-week{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;margin-top:10px}
.pl-week .dot{width:34px;height:34px;margin:0 auto;border-radius:50%;display:grid;place-items:center;font-size:.8rem;font-weight:700;border:1px solid var(--line);background:var(--surface2);color:var(--ink2)}
.pl-week .dot.done{background:var(--good);border-color:var(--good);color:#fff}
.pl-week .dot.part{background:color-mix(in srgb,var(--good) 25%,var(--surface));}
.pl-week .dot.rest{background:color-mix(in srgb,var(--accent) 15%,var(--surface))}
.pl-week .dot.miss{color:var(--muted)}
.pl-week .dot.today{outline:2px solid var(--accent);outline-offset:2px}
.pl-week .dl{font-size:.72rem;color:var(--muted);margin-top:3px}
.pl-banner{border-radius:11px;padding:10px 12px;font-size:.9rem;border:1px solid var(--line);background:var(--surface2);color:var(--ink)}
.pl-banner.y{background:var(--gold-soft);border-color:color-mix(in srgb,var(--gold) 35%,var(--line))}
.pl-banner.r{background:var(--gold-soft);border-color:color-mix(in srgb,var(--gold) 35%,var(--line))} /* 記録が切れた日：責めずに再スタートをうながす色 */
.pl-badges{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px}
.pl-badges span{font-size:.72rem;border:1px solid var(--line);border-radius:999px;padding:2px 8px;color:var(--muted)}
.pl-badges span.on{background:var(--accent-soft);color:var(--accent);border-color:transparent;font-weight:700}
.pl-phase{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:10px}
.pl-phase .b{height:6px;border-radius:3px;background:var(--surface2);border:1px solid var(--line)}
.pl-phase .on .b{background:var(--accent);border-color:var(--accent)}
.pl-phase .past .b{background:var(--muted);border-color:var(--muted)}
.pl-phase .lb{font-size:.68rem;color:var(--muted);margin-top:4px;line-height:1.3}
.pl-phase .on .lb{color:var(--ink);font-weight:700}
.pl-cmp{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px;text-align:center}
.pl-cmp>div{border:1px solid var(--line);border-radius:10px;padding:8px 2px}
.pl-cmp .v{font-size:1.4rem;font-weight:700;font-variant-numeric:tabular-nums}
.pl-cmp .l{font-size:.72rem;color:var(--ink2);line-height:1.3}
.pl-round{border:1px solid var(--line);border-radius:11px;padding:10px 12px;margin-top:8px}
.pl-round .hd{display:flex;align-items:center;gap:8px}
.pl-round .hd input{margin-left:auto}
.pl-round .m{font-size:.82rem;color:var(--ink2);margin-top:6px}
.pl-good{color:var(--good);font-weight:700} .pl-warn{color:#c47a12;font-weight:700} .pl-bad{color:var(--again);font-weight:700}
.pl-hm{display:grid;grid-template-rows:repeat(7,1fr);grid-auto-flow:column;gap:3px;margin-top:8px}
.pl-hm i{display:block;aspect-ratio:1;border-radius:3px;background:var(--surface2);border:1px solid var(--line)}
.pl-hm i.l1{background:color-mix(in srgb,var(--good) 25%,var(--surface))} .pl-hm i.l2{background:color-mix(in srgb,var(--good) 50%,var(--surface))}
.pl-hm i.l3{background:color-mix(in srgb,var(--good) 75%,var(--surface))} .pl-hm i.l4{background:var(--good)}
.pl-hm i.rest{background:color-mix(in srgb,var(--accent) 15%,var(--surface))} .pl-hm i.fut{opacity:.35} .pl-hm i.td{outline:2px solid var(--accent)}
.pl-mb{display:grid;grid-template-columns:repeat(12,1fr);gap:4px;align-items:end;height:110px;margin-top:10px}
.pl-mb .c{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:.65rem;color:var(--muted)}
.pl-mb .c i{display:block;width:70%;background:var(--accent);border-radius:3px 3px 0 0;min-height:1px}
.pl-entry{display:flex;align-items:center;gap:6px;font-size:.85rem;padding:4px 0;border-bottom:1px dashed var(--line)}
.pl-entry .x{margin-left:auto;border:0;background:none;color:var(--muted);cursor:pointer}
.pl-lday{display:flex;justify-content:space-between;font-weight:700;margin-top:10px;font-size:.9rem}
.pl-qs{display:grid;gap:10px;margin-top:12px}
.pl-q{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--surface)}
.pl-q.ok{border-color:color-mix(in srgb,var(--good) 55%,var(--line));background:color-mix(in srgb,var(--good) 7%,var(--surface))}
.pl-q-ic{font-size:1.6rem;width:36px;text-align:center}
.pl-q-v{font-size:2rem;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums}
.pl-q-v small{font-size:.95rem;font-weight:400;color:var(--ink2)}
.pl-tb{margin-top:10px;padding:10px 12px;border:1px dashed var(--line);border-radius:10px;background:var(--surface2)}
.pl-tb.on{border-style:solid;border-color:color-mix(in srgb,var(--accent) 50%,var(--line))}
.pl-tb-val{font-size:1.15rem;font-variant-numeric:tabular-nums;display:inline-block}
.pl-tb-val.snap{animation:plSnap .18s ease-out}
@keyframes plSnap{0%{transform:scale(1.18)}100%{transform:scale(1)}}
.pl-tb-track{position:relative;padding:6px 0 16px}
.pl-tb-range{width:100%;-webkit-appearance:none;appearance:none;height:8px;border-radius:4px;margin:0;cursor:pointer;
  background:linear-gradient(90deg,var(--accent) var(--p,50%),var(--line) var(--p,50%))}
.pl-tb-range::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:var(--surface);border:2px solid var(--accent);box-shadow:0 1px 3px rgba(0,0,0,.2);transition:transform .12s,box-shadow .12s}
.pl-tb-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:var(--surface);border:2px solid var(--accent);box-shadow:0 1px 3px rgba(0,0,0,.2);transition:transform .12s,box-shadow .12s}
.pl-tb-range:active::-webkit-slider-thumb{transform:scale(1.25) translateY(-2px);box-shadow:0 6px 14px rgba(0,0,0,.25)}
.pl-tb-range:active::-moz-range-thumb{transform:scale(1.25) translateY(-2px);box-shadow:0 6px 14px rgba(0,0,0,.25)}
.pl-tb-ticks{position:absolute;left:11px;right:11px;bottom:0;height:14px;font-size:.65rem;color:var(--muted)}
.pl-tb-ticks span{position:absolute;transform:translateX(-50%)}
.panel.pl-done{border-color:color-mix(in srgb,var(--good) 60%,var(--line))}
.pl-stk{display:flex;height:12px;border-radius:6px;background:var(--surface2);border:1px solid var(--line);overflow:hidden;margin:8px 0 6px}
.pl-stk i{display:block;height:100%}
.pl-stk i.m{background:var(--rev)} .pl-stk i.y{background:color-mix(in srgb,var(--rev) 40%,var(--surface))}
.pl-set{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}
.pl-set:last-child{border-bottom:0}
.pl-set .lab{flex:1} .pl-set .lab small{display:block;color:var(--muted);font-size:.78rem}
`;
(function(){ const st = document.createElement("style"); st.textContent = PL_CSS; document.head.append(st); })();

const plBk = b => h("span", { class: "pl-bk " + b }, QX_BANKS[b].name);
function plCtx(){
  const T = plToday(), logs = plLogs();
  return { T, logs, totals: plTotals(logs), idx: plIndex(logs), idxM: plIndex(logs, T), cards: plCardDays(), stock: plCardStock() };
}
const plPaceSum = (idx, T) => PL_BANKS().reduce((a, b) => a + plPace(idx, b, T).need, 0);

/* ============================================================
   今日
   ============================================================ */
function plFocusPanel(FS, T){
  const done = FS.tot - FS.left, p = FS.tot ? done / FS.tot * 100 : 0;
  const ok = !FS.left, onPace = FS.pace >= FS.need;
  const verdict = ok ? "全部はじめました！あとは復習で定着させるだけ" :
    FS.over ? `期限を過ぎました（残り ${FS.left}枚）。計画の設定で期限をのばせます` :
    onPace ? `間に合うペース（いま ${FS.pace.toFixed(1)}枚/日 ≥ 必要 ${FS.need}枚/日）` :
    `このままだと間に合いません。必要 ${FS.need}枚/日、いまは ${FS.pace.toFixed(1)}枚/日（最近7日）。期限の日には約 ${Math.max(0, Math.round(FS.left - FS.pace * FS.studyDays))}枚残ります`;
  const rows = FS.groups.map(g => { const d = g.tot - g.left;
    return h("div", { class: "row small", style: "gap:8px;margin-top:6px" }, h("span", { style: "width:72px;font-weight:700" }, g.sub),
      h("div", { class: "pl-pb", style: "flex:1" }, h("i", { style: `width:${g.tot ? d / g.tot * 100 : 0}%;background:var(--rev)` })),
      h("span", { style: "width:92px;text-align:right;font-variant-numeric:tabular-nums" }, `${d}/${g.tot}`)); });
  return h("div", { class: "panel pl-focus" + (ok ? " pl-done" : "") },
    h("div", { class: "row" }, h("h2", { style: "margin:0;display:flex;align-items:center;gap:8px" }, ICO("target", 22, "h-ic"), FS.f.auto ? `${plMD(FS.f.from)}の${FS.f.name}実習までに ${FS.groups.map(g => g.sub).join("・")}` : `${plMD(FS.f.until)}までに ${FS.groups.map(g => g.sub).join("・")}`), h("div", { class: "spacer" }),
      h("span", { class: "small", style: "font-weight:700;font-variant-numeric:tabular-nums" }, `${done}/${FS.tot}枚（${Math.floor(p)}%）`)),
    h("div", { class: "pl-pb", style: "margin-top:10px;height:10px" }, h("i", { style: `width:${p}%;background:var(--rev)` })),
    ...rows,
    h("div", { class: "small", style: "margin-top:10px;font-weight:700" }, verdict),
    ok || FS.over ? null : h("div", { class: "muted small", style: "margin-top:4px" }, `残り ${FS.left}枚 · あと${FS.days}日（休み券を引いて${FS.studyDays}日） · 今日 ${FS.nT}枚`),
    FS.next && !FS.over ? h("div", { class: "row", style: "margin-top:10px" }, h("div", { class: "spacer" }),
      h("button", { class: "btn primary sm", onclick: () => { routeParams.did = FS.next.id; go("study"); } }, `${leafName(parentName(FS.next.name) || "")}›${leafName(FS.next.name)} を学習 →`)) : null);
}
function viewToday(main){
  try { plSyncQuota(); } catch(e){ console.warn(e); }
  qx(); const P = pl(), s = P.settings, X = plCtx(), { T, logs, totals, idx, idxM } = X;
  const left = plDiff(T, s.examDate), ph = plPhase(T);
  main.append(h("div", { class: "pl-hero" }, h("h1", {}, "今日"),
    h("span", { class: "cd" }, `${plMDW(T)} · 国試まで `, h("b", {}, left >= 0 ? String(left) : "—"), ` 日 · ${ph.cur.name} · 本番 ${plYM(s.examDate)}`)));
  const wrap = h("div", { class: "pl-stack" }); main.append(wrap);

  // バナー
  const st = plStreak(X), y = plAdd(T, -1), DT = plDay(X, T), DY = plDay(X, y), tt = DT.q;
  const quota = [DT.qOn ? `QB ${plQbMin(T)}問` : "", DT.cardOn ? `カード新規 ${plPlanQuota(T)}枚` : ""].filter(Boolean).join("＋") || "自由";
  let banner = null;
  if (!st.studyDays) banner = h("div", { class: "pl-banner" }, `国試まで約${Math.round(ph.months)}か月。毎日のノルマは ${quota}。下の「今日のノルマ」から始めよう。`);
  else if (!DY.ok && !DT.ok && st.status[y] === "rest") banner = h("div", { class: "pl-banner y" }, `昨日は休み券を使いました。休みは2日続けないのが続けるコツ。今日は ${quota} をやっておこう。`);
  else if (st.cur === 0 && st.best > 0 && !DT.ok) banner = h("div", { class: "pl-banner r" }, `連続記録が切れてしまいました。気にしなくて大丈夫、今日 ${quota} で新しくスタートできます（これまでの最長 ${st.best}日）。`);
  if (banner) wrap.append(banner);

  // 今日のノルマ（QB と カードの2本柱）
  const done = tt, min = plQbMin(T), pace = Math.ceil(plPaceSum(idxM, T)), goal = Math.max(min, pace);
  const cdk = plCardDeck(), cRoot = cdk ? cdk.id : null;
  const ci0 = buildIndex(); let cLeftRev = 0, cNewAllowed = 0;
  for (const d of cRoot ? [cdk] : visibleRootDecks()){ const c = deckCounts(d.id, ci0); cLeftRev += c.r + c.l; cNewAllowed += c.n; }
  const quotaRow = (icon, label, val, unit, need, sub, btn, onclick, color) => {
    const okk = val >= need, scale = Math.max(need, val, 1);
    return h("div", { class: "pl-q" + (okk ? " ok" : "") },
      h("div", { class: "row", style: "gap:10px;align-items:center" },
        h("div", { class: "pl-q-ic" + (okk ? " ok" : "") }, ICO(okk ? "checkCircle" : icon, 26)),
        h("div", { style: "flex:1;min-width:0" }, h("div", { class: "muted small" }, label),
          h("div", { class: "pl-q-v" }, String(val), h("small", {}, ` / ${need}${unit}`))),
        h("button", { class: "btn sm" + (okk ? "" : " primary"), onclick }, btn)),
      h("div", { class: "pl-pb", style: "margin-top:8px" }, h("i", { style: `width:${Math.min(100, val / scale * 100)}%;background:${color}` })),
      h("div", { class: "muted small", style: "margin-top:6px" }, sub));
  };
  const qSub = done >= goal ? `計画ペース ${pace}問もクリア。ここから先は明日の貯金。` : done >= min ? `ノルマ達成！余裕があれば計画ペース（${pace}問）まであと ${goal - done}問。` : `あと ${min - done}問 · 計画ペースは ${pace}問/日`;
  const FS = plFocusStat(X);
  const qRow = !DT.qOn ? null : quotaRow("pen", "QB国試", done, "問", min, qSub, done >= min ? "もっと解く" : "解く →", () => { const sg = plSuggest(idx, T)[0]; if (sg) sg.click(); else go("drill"); }, "var(--accent)");
  let cRow = null;
  if (DT.cardOn){
    const cn = DT.c.n, cNeed = X.stock.left === 0 ? 0 : plNewQuota(T);
    const cSub = X.stock.left === 0 ? `新規カードはすべて学習済み。復習 ${DT.c.r}回 · 残り ${cLeftRev}枚` : cn >= cNeed ? `ノルマ達成！今日は ${DT.c.r}回答えました · 復習の残り ${cLeftRev}枚` : cNewAllowed === 0 ? `あと ${cNeed - cn}枚ですが、デッキの「新規カード/日」の上限に届いていて今日はもう新規が出ません。デッキの⋮ → オプションで上限をノルマ（${cNeed}枚）以上にしてください。` : `あと ${cNeed - cn}枚 · 復習の残り ${cLeftRev}枚（復習も今日中に0にするのがおすすめ）`;
    cRow = quotaRow("cards", `カード新規（${cdk ? cdk.name : "すべてのデッキ"}）`, cn, "枚", X.stock.left === 0 ? s.cardNewDaily : cNeed, cSub, cn >= cNeed && !cLeftRev ? "見る" : "学習 →",
      () => { const fd = (window.Flow && Flow.nextDeck()) || (FS && !FS.over && FS.left && FS.next) || (window.Flow && Flow.orderNextDeck && Flow.orderNextDeck()); if (fd){ routeParams.did = fd.id; go("study"); } else if (cRoot){ routeParams.did = cRoot; go("study"); } else go("decks"); }, "var(--rev)");
    if (X.stock.left === 0 && DT.c.r > 0) cRow.classList.add("ok");
    // 復習だけやる：対象デッキ全体（どの科でも）の今日の復習と学習中のカードだけを、新規なしで出す
    if (cRoot){
      const nRev = cLeftRev; // 復習＋学習中
      cRow.append(h("div", { class: "row", style: "margin-top:8px;gap:8px;align-items:center" },
        h("button", { class: "btn sm" + (nRev && cn < cNeed ? "" : nRev ? " primary" : ""), disabled: !nRev, onclick: () => { routeParams.did = cRoot; routeParams.noNew = 1; go("study"); } }, ICO("repeat", 15), nRev ? ` 復習だけやる（${nRev}枚）` : " 今日の復習は終わり"),
        h("span", { class: "muted small" }, nRev ? "どの科の復習もまとめて、新規なしで。先に復習を0にしてから「学習 →」で新規へ" : "")));
    }
    if (plQPlan() && X.stock.left > 0){
      const W = plWeekStat(T), extra = plPlanQuota(T) - plBaseQuota(T);
      cRow.append(h("div", { class: "small", style: "margin-top:6px;font-weight:700" },
        `今週の新規 ${W.done}/${W.target}枚` + (W.done >= W.target ? "（今週の分は達成）" : extra > 0 ? `・今日は平日に足りなかった分を ${extra}枚 上乗せ` : plIsWE(T) ? "" : "・平日に足りなかった分は土日に回せます")));
    }
    // 今日の残りの目安（直近30日の自分の時間から）
    if (typeof timeCosts === "function"){
      const newLeft = Math.max(0, Math.min(cNeed - cn, cNewAllowed));
      const ids = cRoot ? subtreeIds(cRoot) : null;
      const tc = timeCosts(ids ? S.revlog.filter(r => S.cards[r.cid] && ids.has(S.cards[r.cid].did)) : S.revlog, 30);
      const perNew = tc.nNew >= 5 ? tc.newCard : 3 * 60000, perRev = tc.nRev >= 5 ? tc.revCard : 60000;
      if (newLeft || cLeftRev){
        const est = newLeft * perNew + cLeftRev * perRev;
        const parts = [newLeft ? `新規 ${newLeft}枚×${fmtDur(perNew)}` : "", cLeftRev ? `復習 ${cLeftRev}枚×${fmtDur(perRev)}` : ""].filter(Boolean).join("＋");
        cRow.append(h("div", { class: "muted small", style: "margin-top:4px", title: "直近30日に、新規1枚・復習1枚にかかった時間の平均から計算" },
          `今日の残りの目安：約${Math.max(1, Math.round(est / 60000))}分（${parts}）`));
      }
      if (X.stock.left > 0 && (cLeftRev || cn < plPlanQuota(T) || plDayPlan(T)))
        cRow.append(plTimeBox({ T, cn, quota: plPlanQuota(T), revLeft: cLeftRev, perNew, perRev }));
    }
  }
  const allOK = DT.ok, hr = new Date().getHours();
  let msg;
  if (allOK) msg = "今日のノルマ達成！連続記録はつながりました。";
  else if (!DT.any) msg = hr < 12 ? "まずは片方だけでも始めよう。始めてしまえば続きもできます。" : hr < 20 ? "まだ手つかず。QBとカード、やりやすい方から。" : "今日はあと少し。ノルマだけ終わらせて連続記録をつなげよう。";
  else if (!DT.cardOn) msg = `あと ${min - done}問で今日のノルマです。`;
  else if (!DT.qOn) msg = `あと ${Math.max(0, plNewQuota(T) - DT.c.n)}枚で今日のノルマです。`;
  else msg = !DT.qOK && !DT.cOK ? "いい調子。両方そろえば今日も達成です。" : !DT.qOK ? `カードは達成！あとはQBを ${min - done}問。` : `QBは達成！あとはカードを ${Math.max(0, plNewQuota(T) - DT.c.n)}枚。`;
  wrap.append(h("div", { class: "panel" + (allOK ? " pl-done" : "") },
    h("div", { class: "row" }, h("h2", { style: "margin:0" }, "今日のノルマ"), h("div", { class: "spacer" }),
      h("span", { class: "small", style: "font-weight:700" + (allOK ? ";color:var(--good)" : "") }, allOK ? "達成 ✓" : `${(DT.qOn && DT.qOK ? 1 : 0) + (DT.cardOn && DT.cOK ? 1 : 0)} / ${(DT.qOn ? 1 : 0) + (DT.cardOn ? 1 : 0)}`)),
    h("div", { class: "pl-qs" }, qRow, cRow),
    h("div", { class: "small", style: "margin-top:10px" }, msg)));
  if (FS && FS.tot) wrap.append(plFocusPanel(FS, T));

  // 今日の復習（カード＋QB解き直し）
  const ci = buildIndex(); let cn = 0, cr = 0;
  for (const d of visibleRootDecks()){ const c = deckCounts(d.id, ci); cn += c.n; cr += c.r + c.l; }
  const qd = PL_BANKS().map(b => [b, qxDue(b).length]);
  wrap.append(h("div", { class: "panel" }, h("h2", {}, "今日の復習"),
    h("div", { class: "tiles" },
      h("div", { class: "tile", style: "cursor:pointer", onclick: () => go("decks") }, h("div", { class: "v", style: "color:var(--rev)" }, String(cr)), h("div", { class: "k" }, `カードの復習（新規 ${cn}）→ デッキ`)),
      ...qd.map(([b, n]) => h("div", { class: "tile", style: "cursor:pointer", onclick: () => { QXU.bank = b; qxLS("kioku-qx-bank", b); QXU.mode = "home"; go("drill"); } },
        h("div", { class: "v", style: "color:var(--learn)" }, String(n)), h("div", { class: "k" }, `${QX_BANKS[b].name}の解き直し → 問題演習`))))));

  // 今日なにやる？
  const sug = plSuggest(idx, T);
  wrap.append(h("div", { class: "panel" }, h("h2", {}, "今日なにやる？"),
    h("p", { class: "muted small", style: "margin:-4px 0 0" }, "タップすると問題演習の記録欄がその科目で開きます。"),
    ...(sug.length ? sug : [h("p", { class: "muted" }, "すべての周回が終わっています。計画タブで周回を追加できます。")])));

  // 連続記録
  const ws = plWeek(T);
  const dots = [...Array(7)].map((_, i) => {
    const d = plAdd(ws, i), D = plDay(X, d);
    const cls = d > T || !st.first || d < st.first ? (D.any ? "part" : "") : (st.status[d] || (D.any ? "part" : (d < T ? "miss" : "")));
    const icon = cls === "done" ? "✓" : cls === "rest" ? "休" : cls === "miss" ? "·" : D.any ? (D.cardOn && (D.qOK || D.cOK) ? "½" : "△") : "";
    return h("div", { title: `QB ${D.q}問・新規カード ${D.c.n}枚・復習 ${D.c.r}回` }, h("div", { class: "dot " + cls + (d === T ? " today" : "") }, icon), h("div", { class: "dl" }, PL_DOW[plParse(d).getDay()]));
  });
  const doneDays = [...Array(7)].map((_, i) => plAdd(ws, i)).filter(d => d <= T && plDay(X, d).ok).length;
  wrap.append(h("div", { class: "panel" },
    h("div", { class: "row" }, h("h2", { style: "margin:0" }, "連続記録"), h("div", { class: "spacer" }), s.restPerWeek ? h("span", { class: "muted small" }, `今週の休み券 残り${st.restLeft ?? s.restPerWeek}枚`) : null),
    h("div", { class: "tiles", style: "margin-top:10px" },
      h("div", { class: "tile" }, h("div", { class: "v", style: "display:flex;align-items:center;gap:6px" }, ICO("flame", 22), String(st.cur)), h("div", { class: "k" }, "連続日数")),
      h("div", { class: "tile" }, h("div", { class: "v" }, String(st.best)), h("div", { class: "k" }, "最長")),
      h("div", { class: "tile" }, h("div", { class: "v" }, String(st.studyDays)), h("div", { class: "k" }, "勉強した日"))),
    h("div", { class: "pl-week" }, ...dots),
    h("div", { class: "muted small", style: "margin-top:6px" }, `今週は ${doneDays}日 ノルマを達成。✓＝達成 ½＝片方だけ △＝途中 休＝休み券`)));

  // 今週のひとこと目標
  const ta = h("textarea", { rows: "2", style: "width:100%", placeholder: "例：小児科を毎日10問" }); ta.value = P.weekGoals[ws] || "";
  ta.addEventListener("change", () => { P.weekGoals[ws] = ta.value.trim(); markDirty(); toast("今週の目標を保存しました"); });
  const lw = plAdd(ws, -7); let ltot = 0, ldays = 0, lprev = 0, lcard = 0;
  for (let i = 0; i < 7; i++){ const D = plDay(X, plAdd(lw, i)); ltot += D.q; lcard += D.c.n; if (D.ok) ldays++; lprev += totals[plAdd(lw, i - 7)] || 0; }
  const lg = P.weekGoals[lw];
  const review = ltot || lcard || lg ? h("div", { class: "small", style: "margin-top:8px;color:var(--ink2)" },
    `先週のふりかえり：QB ${ltot}問・新規カード ${lcard}枚・達成 ${ldays}/7日` + (lprev ? `（QBは先々週より ${ltot >= lprev ? "+" : ""}${ltot - lprev}問）` : "") + (lg ? ` ／ 先週の目標「${lg}」` : "")) : null;
  wrap.append(h("div", { class: "panel" }, h("div", { class: "row" }, h("h2", { style: "margin:0" }, "今週のひとこと目標"), h("div", { class: "spacer" }), h("span", { class: "muted small" }, `${plMD(ws)}〜${plMD(plAdd(ws, 6))}`)),
    h("div", { style: "margin-top:8px" }, ta), review));

  // がんばりの記録（累計・カードの進み具合・12週のヒートマップ）
  const SK = X.stock;
  let cRevAll = 0, cMsAll = 0, cNew14 = 0;
  for (const [d, c] of Object.entries(X.cards)){ cRevAll += c.r; cMsAll += c.ms; if (d >= plAdd(T, -13) && d <= T) cNew14 += c.n; }
  const qTotal = logs.reduce((a, l) => a + l.n, 0);
  const effort = h("div", { class: "panel" }, h("h2", {}, "がんばりの記録"),
    h("div", { class: "tiles" },
      h("div", { class: "tile" }, h("div", { class: "v" }, String(st.studyDays)), h("div", { class: "k" }, "勉強した日")),
      h("div", { class: "tile" }, h("div", { class: "v" }, qTotal.toLocaleString()), h("div", { class: "k" }, "解いたQB（累計）")),
      h("div", { class: "tile" }, h("div", { class: "v" }, SK.seen.toLocaleString()), h("div", { class: "k" }, "覚え始めたカード")),
      h("div", { class: "tile" }, h("div", { class: "v" }, cRevAll.toLocaleString()), h("div", { class: "k" }, `カードに答えた回数 · ${fmtDur(cMsAll)}`))));
  if (DT.cardOn && SK.tot){
    const pS = SK.mature / SK.tot * 100, pL = (SK.seen - SK.mature) / SK.tot * 100;
    const per = s.cardNewDaily, finGoal = SK.left ? (plQPlan() ? plFinishByPlan(Math.max(0, SK.left - Math.max(0, plPlanQuota(T) - DT.c.n)), plAdd(T, 1)) : plAdd(T, Math.ceil(SK.left / per) - (DT.c.n >= per ? 0 : 1))) : null; // 今日のノルマが済んでいれば明日から数える
    const avg = cNew14 / 14, finNow = SK.left && avg > 0 ? plAdd(T, Math.ceil(SK.left / avg)) : null;
    const fmtFin = d => `${plYM(d)}${plParse(d).getDate()}日`;
    effort.append(h("div", { style: "margin-top:14px" },
      h("div", { class: "row small" }, h("b", { style: "display:inline-flex;align-items:center;gap:6px" }, ICO("cards", 16), cdk ? cdk.name : "すべてのデッキ"), h("div", { class: "spacer" }),
        h("span", { style: "font-variant-numeric:tabular-nums" }, `${SK.seen.toLocaleString()} / ${SK.tot.toLocaleString()}枚（${Math.floor(SK.seen / SK.tot * 100)}%）`)),
      h("div", { class: "pl-stk" }, h("i", { class: "m", style: `width:${pS}%` }), h("i", { class: "y", style: `width:${pL}%` })),
      h("div", { class: "muted small" }, `■ 定着（間隔3週以上）${SK.mature.toLocaleString()}枚　■ 学習中 ${(SK.seen - SK.mature).toLocaleString()}枚　□ 未学習 ${SK.left.toLocaleString()}枚`),
      h("div", { class: "small", style: "margin-top:6px" }, !SK.left ? "すべてのカードを一巡しました！" :
        [`1日${per}枚なら ${fmtFin(finGoal)}ごろに一巡`, finNow ? ` · いまのペース（${avg.toFixed(1)}枚/日）だと ${fmtFin(finNow)}ごろ` : ""].join(""))));
  }
  const hm12 = plHeatmap(X, 12);
  effort.append(h("div", { class: "row small", style: "margin-top:14px" }, h("b", {}, "最近12週"), h("div", { class: "spacer" }),
    h("span", { class: "muted" }, `達成 ${hm12.days}日 · QB ${hm12.qsum.toLocaleString()}問 · 新規カード ${hm12.csum.toLocaleString()}枚`)), hm12.el,
    h("div", { class: "muted small", style: "margin-top:6px" }, "濃いほどがんばった日（薄＝途中・中＝片方達成・濃＝両方達成・いちばん濃い＝QBも2倍）"));
  wrap.append(effort);

  // 全体の進み具合
  const ov = h("div", { class: "panel" }, h("h2", {}, "全体の進み具合"));
  for (const b of PL_BANKS()){
    const cr2 = plCurRound(idx, b);
    ov.append(h("div", { style: "margin-bottom:10px" }, h("div", { class: "small", style: "font-weight:700" }, plBk(b)),
      ...plPlan(b).map((p, i) => { const r = plRound(idx, b, i + 1), on = i + 1 === cr2;
        return h("div", { class: "row small", style: "margin-top:4px;gap:8px" }, h("span", { style: `width:64px;${on ? "" : "color:var(--muted)"}` }, `${i + 1}周目${p.wrongOnly ? "（誤）" : ""}`),
          h("div", { class: "pl-pb" }, h("i", { style: `width:${r.tot ? r.done / r.tot * 100 : 0}%;background:${PL_COLOR[b]};opacity:${on ? 1 : .5}` })),
          h("span", { style: "width:96px;text-align:right;font-variant-numeric:tabular-nums" }, `${r.done.toLocaleString()}/${r.tot.toLocaleString()}`)); })));
  }
  const total = logs.reduce((a, l) => a + l.n, 0), from30 = plAdd(T, -29);
  let w = 0, wn = 0; for (const l of logs) if (l.d >= from30 && l.w != null){ w += l.w; wn += l.n; }
  let s14 = 0; for (let i = 0; i < 14; i++) s14 += totals[plAdd(T, -i)] || 0;
  ov.append(h("div", { class: "tiles" },
    h("div", { class: "tile" }, h("div", { class: "v" }, total.toLocaleString()), h("div", { class: "k" }, "累計の問題数")),
    h("div", { class: "tile" }, h("div", { class: "v" }, wn ? Math.round((1 - w / wn) * 100) + "%" : "—"), h("div", { class: "k" }, "正答率（30日）")),
    h("div", { class: "tile" }, h("div", { class: "v" }, String(Math.round(s14 / 14))), h("div", { class: "k" }, "1日平均（14日）"))));
  wrap.append(ov);

  // 次の目標
  const MS_T = [50, 100, 300, 500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000], MS_S = [3, 7, 14, 30, 50, 100, 150, 200, 300, 365, 500, 730];
  // カードの節目。最後の節目は「デッキを一巡」（＝対象デッキの枚数）
  const MS_C = SK.tot ? [...[100, 300, 500, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10000].filter(x => x < SK.tot), SK.tot] : [];
  const nt = MS_T.find(x => x > total), ns = MS_S.find(x => x > st.cur), nc = DT.cardOn ? MS_C.find(x => x > SK.seen) : null;
  const k = x => x >= 1000 ? x / 1000 + "k" : x;
  wrap.append(h("div", { class: "panel" }, h("h2", {}, "次の目標"),
    nt ? h("div", { class: "small", style: "font-weight:700" }, `QB 累計 ${nt.toLocaleString()}問 まで あと ${(nt - total).toLocaleString()}問`) : null,
    nt ? h("div", { class: "pl-pb", style: "margin:6px 0 10px" }, h("i", { style: `width:${total / nt * 100}%;background:var(--accent)` })) : null,
    nc ? h("div", { class: "small", style: "font-weight:700" }, `カード ${nc.toLocaleString()}枚 まで あと ${(nc - SK.seen).toLocaleString()}枚`) : null,
    nc ? h("div", { class: "pl-pb", style: "margin:6px 0 10px" }, h("i", { style: `width:${SK.seen / nc * 100}%;background:var(--rev)` })) : null,
    ns ? h("div", { class: "small", style: "font-weight:700" }, `${ns}日連続 まで あと ${ns - st.cur}日`) : null,
    ns ? h("div", { class: "pl-pb", style: "margin-top:6px" }, h("i", { style: `width:${st.cur / ns * 100}%;background:var(--good)` })) : null,
    h("div", { class: "pl-badges" }, ...MS_S.slice(0, 10).map(x => h("span", { class: st.best >= x ? "on" : "" }, `${x}日連続`)),
      ...MS_T.slice(1, 11).map(x => h("span", { class: total >= x ? "on" : "" }, `QB${k(x)}`)),
      ...(DT.cardOn ? MS_C.map(x => h("span", { class: SK.seen >= x ? "on" : "" }, `カード${k(x)}`)) : []))));
}

function plSuggest(idx, T){
  const out = [], seen = new Set();
  const item = (tag, color, b, ch, r, sub) => h("button", { class: "pl-sug", onclick: () => plOpenChapter(b, ch.id) },
    h("span", { class: "tag", style: `background:${color}` }, tag),
    h("div", {}, h("div", { class: "nm" }, plBk(b), ch.name, h("span", { class: "muted small" }, ` ${r}周目`)), h("div", { class: "sb" }, sub)),
    h("span", { class: "go" }, "→"));
  const add = (key, el) => { if (!seen.has(key) && out.length < 4){ seen.add(key); out.push(el); } };
  const rot = plRot(T);
  if (rot) for (const b of PL_BANKS()){
    const ch = plCh(b, rot); if (!ch) continue;
    const r = plCurRoundCh(idx, b, ch), t = plTarget(idx, b, r, ch), d = plDone(idx, b, r, ch.id);
    if (d < t) add(b + ch.id, item("実習中", "#14857a", b, ch, r, `残り ${t - d}問 · 実習と同じ科を解くと記憶に残りやすい`));
  }
  for (const b of PL_BANKS()){
    let best = null;
    for (const ch of plChs(b)){
      const r = plCurRoundCh(idx, b, ch), C = (idx[b][r] || {})[ch.id], t = plTarget(idx, b, r, ch);
      if (C && C.n > 0 && C.n < t && (!best || C.last > best.last)) best = { ch, r, last: C.last, rem: t - C.n };
    }
    if (best) add(b + best.ch.id, item("続きから", "var(--accent)", b, best.ch, best.r, `残り ${best.rem}問 · 最後に解いたのは ${plMD(best.last)}`));
  }
  const rev = [];
  for (const b of PL_BANKS()) for (const ch of plChs(b)){
    let last = "", w = 0, wn = 0, rounds = 0;
    for (const r in idx[b]){ const C = idx[b][r][ch.id]; if (!C) continue; rounds++; if (C.last > last) last = C.last; w += C.w; wn += C.wn; }
    if (!last || wn < 10) continue;
    const acc = 1 - w / wn, gap = plDiff(last, T), interval = [0, 14, 30, 60][Math.min(3, rounds)];
    if (acc < 0.8 && gap >= interval) rev.push({ b, ch, acc, gap, score: (0.8 - acc) * gap });
  }
  rev.sort((a, z) => z.score - a.score);
  for (const v of rev.slice(0, 1)) add(v.b + v.ch.id, item("復習どき", "#c47a12", v.b, v.ch, plCurRoundCh(idx, v.b, v.ch), `正答率 ${Math.round(v.acc * 100)}% · ${v.gap}日あいています`));
  // 実力タブ（ability.js）の「いま効く章」1位。まだ解いていない問題がある章だけ
  if (typeof abStats === "function"){
    const top = abStats().chs.filter(c => c.id !== "HS" && c.solved < c.total).sort((a, z) => z.lost - a.lost)[0], ch = top && plCh("qb", top.id);
    if (ch){ const r = plCurRoundCh(idx, "qb", ch); add("qb" + ch.id, item("いま効く", "#d64545", "qb", ch, r, `本番で約${top.lost.toFixed(1)}点ぶん取りこぼしそう（推定）· 実力タブ`)); }
  }
  for (const b of PL_BANKS()){
    const r = plCurRound(idx, b); if (plRound(idx, b, r).rem === 0) continue;
    const g = {};
    for (const ch of plChs(b)){ const t = plTarget(idx, b, r, ch), d = Math.min(t, plDone(idx, b, r, ch.id)); const G = g[ch.group] ||= { t: 0, d: 0, list: [] }; G.t += t; G.d += d; if (d < t) G.list.push({ ch, d, t }); }
    const gs = Object.entries(g).filter(([, G]) => G.list.length).sort((a, z) => a[1].d / (a[1].t || 1) - z[1].d / (z[1].t || 1));
    if (!gs.length) continue;
    const [gk, G] = gs[0]; G.list.sort((a, z) => a.d / a.t - z.d / z.t); const it = G.list[0];
    add(b + it.ch.id, item("バランス", "#7a4fc4", b, it.ch, r, `${PL_GROUPS[gk] || gk} がいちばん遅れています（${Math.round(G.d / (G.t || 1) * 100)}%）`));
  }
  return out;
}

/* ============================================================
   計画
   ============================================================ */
function viewPlan(main){
  try { plSyncQuota(); } catch(e){ console.warn(e); }
  qx(); const P = pl(), s = P.settings, X = plCtx(), { T, logs, totals, idx, idxM } = X;
  main.append(h("div", { class: "pl-hero" }, h("h1", {}, "計画")));
  const wrap = h("div", { class: "pl-stack" }); main.append(wrap);

  // いまの時期
  const ph = plPhase(T);
  wrap.append(h("div", { class: "panel" },
    h("div", { class: "row" }, h("h2", { style: "margin:0;display:flex;align-items:center;gap:8px" }, ICO(ph.cur.ic || "sprout", 22, "h-ic"), ph.cur.name), h("div", { class: "spacer" }), h("span", { class: "muted small" }, `本番まで 約${Math.max(0, ph.months).toFixed(1)}か月`)),
    h("p", { class: "small", style: "margin:6px 0 0" }, ph.cur.desc),
    h("div", { class: "pl-phase" }, ...ph.phases.map(p => h("div", { class: p === ph.cur ? "on" : ph.months <= p.to ? "past" : "" }, h("div", { class: "b" }),
      h("div", { class: "lb" }, p.name, h("br"), p.k === "base" ? "〜15か月前" : p.k === "last" ? "1か月前〜" : `${p.from}〜${p.to}か月前`))))));

  // 早く始めるほど1日がかるい
  let rem = 0, lastDue = T;
  for (const b of PL_BANKS()){ plPlan(b).forEach((_, i) => rem += plRound(idxM, b, i + 1).rem); const d = plPlan(b).at(-1).due; if (d > lastDue) lastDue = d; }
  const days = plDiff(T, lastDue) + 1;
  wrap.append(h("div", { class: "panel" }, h("h2", {}, "早く始めるほど1日がかるい"),
    h("p", { class: "small", style: "margin:-4px 0 0;color:var(--ink2)" }, `残りの全周回（${rem.toLocaleString()}問）を最後の期限（${plYM(lastDue)}${plParse(lastDue).getDate()}日）までに終える場合の、1日あたりの問題数です。`),
    h("div", { class: "pl-cmp" }, ...[[0, "今日から"], [30, "1か月後から"], [90, "3か月後から"], [180, "半年後から"]].map(([k, l], i) => {
      const dd = days - k; return h("div", {}, h("div", { class: "v", style: i === 0 ? "color:var(--good)" : i === 3 ? "color:var(--again)" : "" }, dd > 0 ? String(Math.ceil(rem / plEff(dd))) : "—"), h("div", { class: "l" }, l, h("br"), "問/日"));
    }))));

  // 周回計画
  const s14 = {}; for (const b of PL_BANKS()) s14[b] = 0;
  for (const l of logs) if (l.d >= plAdd(T, -13)) s14[l.b] += l.n;
  for (const b of PL_BANKS()){
    const pc = plPace(idxM, b, T), now = plPace(idx, b, T), avg = s14[b] / 14, PB = plPlan(b);
    const card = h("div", { class: "panel" }, h("div", { class: "row" }, h("h2", { style: "margin:0" }, `${QX_BANKS[b].name} の周回計画`), h("div", { class: "spacer" }),
      pc.need > 0 ? h("b", { style: `color:${PL_COLOR[b]}` }, `${Math.ceil(pc.need)}問/日`) : null));
    if (b === "kai") card.append(h("p", { class: "muted small", style: "margin:4px 0 0" }, "第80〜120回の全問題。分野別の問題もこの中に入っているので、分野別を終えてからの通し演習向けです。「直近5回だけ」にすると第116〜120回（2,000問）だけを数えます。"));
    if (s.qbStart && s.qbStart > T) card.append(h("p", { class: "small", style: "margin:4px 0 0;font-weight:700" }, `QBは ${plYM(s.qbStart)}${plParse(s.qbStart).getDate()}日から。それまでの日は「1日○問」に数えていません（計画の設定の「QBを始める日」）。`));
    now.rows.forEach((row, i) => {
      const p = PB[i];
      let m;
      if (row.rem === 0) m = h("span", { class: "pl-good" }, "✓ 完了");
      else if (row.overdue) m = h("span", { class: "pl-bad" }, `期限を過ぎています。日付を先に延ばしてください（残り ${row.rem}問）`);
      else {
        const per = Math.ceil(row.cum / plEff(row.days));
        m = h("span", {}, `残り ${row.rem.toLocaleString()}問 · 期限まで ${row.days}日 → 1日 ${per}問（休みを除く）`);
        if (avg > 0){ const fin = plAdd(T, Math.ceil(row.cum / avg) - 1);
          m.append(h("br"), `いまのペース（${avg.toFixed(1)}問/日）だと ${plYM(fin)}${plParse(fin).getDate()}日ごろ終了 `, h("span", { class: fin <= p.due ? "pl-good" : "pl-warn" }, fin <= p.due ? "→ 間に合う" : "→ 少し足りない")); }
      }
      const due = h("input", { type: "date", value: p.due });
      due.addEventListener("change", () => {
        const v = due.value; if (!v) return;
        if (i > 0 && v < PB[i - 1].due){ toast("前の周回より後の日付にしてください"); route(true); return; }
        if (i < PB.length - 1 && v > PB[i + 1].due){ toast("次の周回より前の日付にしてください"); route(true); return; }
        p.due = v; markDirty(); route(true);
      });
      const k5 = b === "kai" ? h("label", {}, (() => { const c = h("input", { type: "checkbox" }); c.checked = (p.groups || []).includes("k_new"); c.addEventListener("change", () => { if (c.checked) p.groups = ["k_new"]; else delete p.groups; markDirty(); route(true); }); return c; })(), " 直近5回（116〜120回）だけ") : null;
      const opt = i > 0 || k5 ? h("div", { class: "row small", style: "margin-top:6px;gap:12px" }, k5,
        i > 0 ? h("label", {}, (() => { const c = h("input", { type: "checkbox" }); c.checked = !!p.wrongOnly; c.addEventListener("change", () => { p.wrongOnly = c.checked; markDirty(); route(true); }); return c; })(), " 前の周回の誤答だけ") : null,
        i === PB.length - 1 ? h("button", { class: "btn sm", onclick: () => {
          if (logs.some(l => l.b === b && l.r === i + 1) && !confirm(`${i + 1}周目にはすでに記録があります。周回を削除しても記録は残りますが、計画からは外れます。削除しますか？`)) return;
          PB.splice(i, 1); markDirty(); route(true); } }, "この周回を削除") : null) : null;
      card.append(h("div", { class: "pl-round" },
        h("div", { class: "hd" }, h("b", {}, `${i + 1}周目`), h("span", { class: "muted small" }, `${row.done.toLocaleString()}/${row.tot.toLocaleString()}`), due),
        h("div", { class: "pl-pb", style: "margin-top:8px" }, h("i", { style: `width:${row.tot ? row.done / row.tot * 100 : 0}%;background:${PL_COLOR[b]}` })),
        h("div", { class: "m" }, m), opt));
    });
    card.append(h("button", { class: "btn sm", style: "margin-top:10px", onclick: () => {
      const last = PB.at(-1).due; let d = plAdd(last, 60); if (d > s.examDate) d = plAdd(s.examDate, -7); if (d < last) d = last;
      PB.push({ due: d, wrongOnly: true }); markDirty(); route(true); toast(`${PB.length}周目を追加しました`); } }, "＋ 周回を追加"));
    wrap.append(card);
  }
  wrap.append(h("p", { class: "muted small", style: "margin:0" }, "・「期限」はその周回を終わらせたい日。毎日の目安は、残りの問題を期限までの日数（週の休みを除く）で割って出しています。",
    h("br"), "・周回は「その問題を何回目に解いたか」で数えます（問題演習で1回目＝1周目、解き直し1回目＝2周目…）。",
    h("br"), "・「誤答だけ」の周回は、前の周回でまちがえた数が対象です。"));

  // 記録
  const HM = plHeatmap(X, 26), hm = HM.el;
  const mt = {}, mc = {}; for (const l of logs){ const k = l.d.slice(0, 7); mt[k] = (mt[k] || 0) + l.n; }
  for (const [d, c] of Object.entries(X.cards)){ const k = d.slice(0, 7); mc[k] = (mc[k] || 0) + c.n; }
  const nowD = plParse(T), cols = [];
  for (let i = 11; i >= 0; i--){ const d = new Date(nowD.getFullYear(), nowD.getMonth() - i, 1); const k = `${d.getFullYear()}-${plPad(d.getMonth() + 1)}`; cols.push([mt[k] || 0, d.getMonth() + 1, mc[k] || 0]); }
  const mx = Math.max(1, ...cols.map(c => c[0])), mxc = Math.max(1, ...cols.map(c => c[2]));
  const byDay = {}; for (const l of logs) if (l.d >= plAdd(T, -29)) (byDay[l.d] ||= []).push(l);
  const list = h("div", {});
  const ds = Object.keys(byDay).sort().reverse();
  if (!ds.length) list.append(h("p", { class: "muted small" }, "まだ記録がありません。問題演習で記録するとここに出ます。"));
  for (const d of ds){
    list.append(h("div", { class: "pl-lday" }, h("span", {}, plMDW(d)), h("span", {}, `${totals[d]}問`)));
    for (const l of byDay[d].sort((a, z) => (z.t || 0) - (a.t || 0))){
      const c = plCh(l.b, l.c);
      list.append(h("div", { class: "pl-entry" }, plBk(l.b), h("span", {}, `${c ? c.name : l.c} `, h("span", { class: "muted" }, `${l.r}周目`), ` ${l.n}問`, l.w != null ? h("span", { class: "muted small" }, ` · 誤${l.w}`) : null, l.kx ? null : h("span", { class: "muted small" }, " · 旧Planner")),
        l.kx ? null : h("button", { class: "x", title: "消す", onclick: () => { if (!confirm(`${plMDW(l.d)} の ${l.n}問 の記録を消しますか？`)) return; P.tomb.push(l.id); P.logs = P.logs.filter(x => x.id !== l.id); markDirty(); route(true); } }, "✕")));
    }
  }
  wrap.append(h("div", { class: "panel" },
    h("div", { class: "row" }, h("h2", { style: "margin:0" }, "記録"), h("div", { class: "spacer" }), h("span", { class: "muted small" }, `26週で ${HM.days}日達成 · QB ${HM.qsum.toLocaleString()}問 · 新規カード ${HM.csum.toLocaleString()}枚`)),
    hm,
    h("h3", { style: "margin-top:16px" }, "月ごとのQB（問）"),
    h("div", { class: "pl-mb" }, ...cols.map(([v, m]) => h("div", { class: "c" }, h("span", {}, v ? String(v) : ""), h("i", { style: `height:${v / mx * 75}%` }), h("span", {}, m + "月")))),
    h("h3", { style: "margin-top:16px" }, "月ごとの新規カード（枚）"),
    h("div", { class: "pl-mb" }, ...cols.map(([, m, v]) => h("div", { class: "c" }, h("span", {}, v ? String(v) : ""), h("i", { style: `height:${v / mxc * 75}%;background:var(--rev)` }), h("span", {}, m + "月")))),
    h("h3", { style: "margin-top:16px" }, "最近30日"),
    h("p", { class: "muted small", style: "margin:-6px 0 0" }, "問題演習の記録の取り消しは、問題演習の「直前の記録を取り消す」から。"),
    list));

  // 設定
  const ex = h("input", { type: "date", value: s.examDate }); ex.addEventListener("change", () => { if (ex.value){ s.examDate = ex.value; markDirty(); route(true); } });
  const mn = h("input", { type: "number", min: "0", value: String(s.minDaily), style: "width:80px" }); mn.addEventListener("change", () => { s.minDaily = Math.max(0, parseInt(mn.value) || 0); markDirty(); route(true); });
  const fsub = h("input", { type: "text", value: (s.focus?.subjects || []).join("、"), placeholder: "例：整形外科、循環器、呼吸器", style: "width:220px" });
  const fdt = h("input", { type: "date", value: s.focus?.until || "" });
  const saveFocus = () => { const subs = fsub.value.split(/[、,，\s]+/).map(x => x.trim()).filter(Boolean); s.focus = subs.length && fdt.value ? { subjects: subs, until: fdt.value } : null; markDirty(); route(true); };
  fsub.addEventListener("change", saveFocus); fdt.addEventListener("change", saveFocus);
  // 「次の実習に合わせる」：オンのあいだは flow.js が毎日 focus を次の実習の科・前日の期限に合わせる
  const fau = h("input", { type: "checkbox", checked: !!s.focusAuto });
  fsub.disabled = fdt.disabled = !!s.focusAuto; if (s.focusAuto) fsub.style.opacity = fdt.style.opacity = ".6";
  fau.addEventListener("change", () => { s.focusAuto = fau.checked; if (fau.checked && window.Flow) Flow.syncFocus(); markDirty(); route(true); });
  const rs = h("select", {}, ...[0, 1, 2].map(v => h("option", { value: String(v), selected: s.restPerWeek === v }, `${v}日`))); rs.addEventListener("change", () => { s.restPerWeek = +rs.value; markDirty(); route(true); });
  const groups = {}; for (const ch of plChs("qb")) (groups[ch.group] ||= []).push(ch);
  const rot = h("select", {}, h("option", { value: "" }, "なし"), ...Object.entries(groups).map(([g, list]) => h("optgroup", { label: PL_GROUPS[g] || g }, ...list.map(c => h("option", { value: c.id, selected: s.rot === c.id }, c.name)))));
  rot.addEventListener("change", () => { s.rot = rot.value; markDirty(); toast(rot.value ? "実習中の科を優先して提案します" : "実習中の科を解除しました"); });
  const ru = h("input", { type: "date", value: s.rotUntil || "" }); ru.addEventListener("change", () => { s.rotUntil = ru.value; markDirty(); });
  const cq = h("input", { type: "number", min: "0", value: String(s.cardNewDaily), style: "width:80px" });
  const syncDeckLimit = () => {
    // 学習は親デッキから子デッキへ上限を順にたどるので、途中のデッキの上限が小さくても届かない。
    // 0 にしてあるデッキ（あえて後回しにしている）は触らない
    const d = plCardDeck(); if (!d || !s.cardNewDaily) return;
    let n = 0;
    for (const id of subtreeIds(d.id)){ const x = S.decks[id], lim = opts(id).newPerDay; if (lim > 0 && lim < s.cardNewDaily){ x.opts = Object.assign({}, x.opts, { newPerDay: s.cardNewDaily }); n++; } }
    if (n) toast(`「${d.name}」とサブデッキ ${n}個の新規カード/日を ${s.cardNewDaily}枚 に上げました`);
  };
  cq.addEventListener("change", () => { s.cardNewDaily = Math.max(0, parseInt(cq.value) || 0); syncDeckLimit(); markDirty(); route(true); });
  const cdSel = h("select", {}, h("option", { value: "" }, "すべてのデッキ"), ...rootDecks().map(d => h("option", { value: d.name, selected: s.cardDeck === d.name }, d.name)));
  cdSel.addEventListener("change", () => { s.cardDeck = cdSel.value; syncDeckLimit(); markDirty(); route(true); });
  const row = (lab, sub, el) => h("div", { class: "pl-set" }, h("div", { class: "lab" }, lab, h("small", {}, sub)), el);
  // 時期で変わる新規ノルマ
  const qpBox = h("div", { style: "display:flex;flex-direction:column;gap:6px;align-items:flex-end" });
  const drawQP = () => {
    qpBox.innerHTML = "";
    const P = plQPlan(), T0 = plToday();
    if (!P){
      qpBox.append(h("div", { class: "row", style: "gap:6px" }, cq, h("button", { class: "btn sm", onclick: () => { s.quotaPlan = PL_QUOTA_PLAN.map(r => ({ ...r })); s.quotaPlanSet = s.quotaPlanSet || Date.now(); plSyncQuota(); markDirty(); route(true); } }, "時期で変える")));
      return;
    }
    let cur = -1; P.forEach((r, i) => { if (r.from <= T0) cur = i; });
    P.forEach((r, i) => {
      const fr = h("input", { type: "date", value: r.from || "" });
      const wd = h("input", { type: "number", min: "0", value: String(r.wd), style: "width:60px" });
      const we = h("input", { type: "number", min: "0", value: String(r.we), style: "width:60px" });
      const qb = h("input", { type: "number", min: "0", value: r.qb != null ? String(r.qb) : "", placeholder: "—", style: "width:60px", title: "QBの最低ライン（問/日）。空欄なら「QBの最低ライン」の値" });
      qb.addEventListener("change", () => { const v = qb.value.trim(); if (v === "") delete r.qb; else r.qb = Math.max(0, parseInt(v) || 0); markDirty(); route(true); });
      const save = () => { r.from = fr.value || r.from; r.wd = Math.max(0, parseInt(wd.value) || 0); r.we = Math.max(0, parseInt(we.value) || 0); P.sort((a, b) => a.from.localeCompare(b.from)); plSyncQuota(); markDirty(); route(true); };
      [fr, wd, we].forEach(e => e.addEventListener("change", save));
      qpBox.append(h("div", { class: "row small", style: `gap:6px;flex-wrap:wrap;justify-content:flex-end;${i === cur ? "font-weight:700" : ""}` },
        fr, h("span", {}, "から 平日"), wd, h("span", {}, "枚・土日"), we, h("span", { class: "muted" }, `枚（週${r.wd * 5 + r.we * 2}）・QB`), qb, h("span", { class: "muted" }, "問/日"),
        h("button", { class: "btn sm", disabled: P.length <= 1, onclick: () => { P.splice(i, 1); markDirty(); route(true); } }, "削除")));
    });
    qpBox.append(h("div", { class: "row", style: "gap:6px" },
      h("button", { class: "btn sm", onclick: () => { const last = P.at(-1); P.push({ from: plAdd(last.from > T0 ? last.from : T0, 7), wd: last.wd, we: last.we }); markDirty(); route(true); } }, "＋ 時期を足す"),
      h("button", { class: "btn sm", onclick: () => confirmDlg("時期で変える新規ノルマをやめて、毎日同じ枚数にしますか？", "やめる").then(ok => { if (ok){ s.quotaPlan = null; markDirty(); route(true); } }) }, "毎日同じにする")));
  };
  drawQP();
  wrap.append(h("div", { class: "panel" }, h("h2", {}, "計画の設定"),
    row("国試の日", "カウントダウンと時期の区切りに使います", ex),
    row("QBの最低ライン（問/日）", "QBをこれだけ解けば、QBのノルマ達成（0でQBはノルマから外す）。下の「カードの新規ノルマ」の時期ごとの「QB」が入っている時期はそちらを使います", mn),
    row("QBを始める日", "この日より前は、QBの周回の「1日○問」に数えません（空欄なら今日から）", (() => { const i = h("input", { type: "date", value: s.qbStart || "" }); i.addEventListener("change", () => { s.qbStart = i.value || ""; markDirty(); route(true); }); return i; })()),
    row("カードの新規ノルマ", "新しく覚え始めるカードの枚数。時期ごとに平日・土日で変えられ、週の合計で数えます（平日に足りなかった分は、その週の土日のノルマに上乗せ）。QBとカードの両方を達成すると連続記録がつながります", qpBox),
    row("カードの対象デッキ", "新規ノルマと進み具合を数えるデッキ（サブデッキも含む）", cdSel),
    row("基礎医学を計画から外す", "免疫・分子生物・微生物・生化・生理・病理総論・発生・細胞・組織解剖・薬理。国試に出ないので、新規ノルマ・残りの枚数・回す順番から外し、新規も出さない（カードは残る。始めたカードの復習は出る）",
      (() => { const n = plSkipCount(); const cb = h("input", { type: "checkbox", checked: !!s.kjSkipBasic }); cb.addEventListener("change", () => { s.kjSkipBasic = cb.checked; plSkipCache.key = ""; if (window.Flow) Flow.refresh(); markDirty(); route(true); }); return h("label", { class: "small", style: "display:flex;gap:6px;align-items:center" }, cb, n ? `外す（${n}枚）` : "外す"); })()),
    window.Flow ? row("実習の予定", "期間中は「今日」に実習の欄が出て、「学習 →」がその科の記述から始まる。科は記述デッキのいちばん下の名前", Flow.rotEditor()) : null,
    row("期限つきの重点目標", "対象デッキの中の科名（、区切り）と期限。「次の実習に合わせる」なら、次の実習の科をその前日までに（実習が変わると自動で切りかわる）。「今日」に必要ペースが出て、「学習 →」がその科から始まります", h("div", { class: "row", style: "gap:6px;flex-wrap:wrap;justify-content:flex-end" }, h("label", { class: "small", style: "display:flex;gap:4px;align-items:center" }, fau, "次の実習に合わせる"), fsub, fdt)),
    row("週の休み券", "この日数までは休んでも連続記録が切れません", rs),
    row("いま回っている科（実習）", "選ぶと、その科のQB分野別の章を「今日なにやる？」で優先して出します", rot),
    row("いつまで", "この日を過ぎたら自動で解除（空欄ならずっと）", ru)));
}

/* ============================================================
   旧 国試 Planner の記録を一度だけ取り込む
   ============================================================ */
function plMergeOld(src){
  if (!src || typeof src !== "object") return 0;
  const P = pl(); let n = 0;
  if (src.settings){ for (const k of ["examDate", "minDaily", "restPerWeek", "rot", "rotUntil"]) if (src.settings[k] != null && src.settings[k] !== "") P.settings[k] = src.settings[k]; }
  if (src.banks) for (const b of PL_BANKS()){ const pp = src.banks[b]?.plan; if (Array.isArray(pp) && pp.length && pp.every(x => x && x.due)) P.plan[b] = pp.map(x => ({ due: x.due, wrongOnly: !!x.wrongOnly })); }
  Object.assign(P.weekGoals, src.weekGoals || {});
  const tomb = new Set([...(src.tomb || []), ...P.tomb]), have = new Set(P.logs.map(l => l.id));
  for (const l of src.logs || []){
    if (!l || typeof l.id !== "string" || l.id.startsWith("kx-") || tomb.has(l.id) || have.has(l.id) || !QX_BANKS[l.b] || !(l.n > 0)) continue;
    P.logs.push({ id: l.id, d: l.d, b: l.b, c: l.c, r: l.r || 1, n: l.n, w: l.w ?? null, t: l.t || 0 }); have.add(l.id); n++;
  }
  return n;
}
async function plImportOld(){
  if (pl().importedOld) return;
  let n = 0, found = false;
  try { const raw = localStorage.getItem("kokushi_state"); if (raw){ found = true; n += plMergeOld(JSON.parse(raw)); } } catch(e){}
  try {
    const db = firestore();
    if (db){ const snap = await db.collection("progress").doc(IS_PROD ? "kokushi_user1" : "kokushi_localtest").get(); if (snap.exists){ found = true; n += plMergeOld(snap.data()); } }
  } catch(e){ console.warn("old planner import failed", e); return; } // 読めなかったら次回また試す
  pl().importedOld = Date.now(); markDirty();
  if (found && (currentView === "today" || currentView === "plan")) route(true);
  if (n) toast(`国試 Planner の記録 ${n}件を取り込みました`);
}
// クラウドの読み込みが終わってから取り込む（先に書くと別端末のデータを上書きしかねない）
(function waitStore(tries = 0){
  if (Store.ready || (tries > 12 && !Store.base)) { plImportOld(); return; }
  if (tries > 40) return;
  setTimeout(() => waitStore(tries + 1), 1000);
})();

/* ---------- 組み込み ---------- */
VIEWS.today = viewToday;
VIEWS.plan = viewPlan;
{ const v = location.hash.slice(1); if (!v || v === "today" || v === "plan") route(true); }
