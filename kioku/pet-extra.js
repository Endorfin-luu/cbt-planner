/* ============================================================
   Kioku — 育成ゲームのやりこみ（game.js の上に足す）
   - ミッション：毎日3つ＋毎週3つ。1つめはいつも「対象デッキ（さとし記述デッキ）の新規ノルマ」
     ごほうびはコイン・ゲームのプレイ券・宝箱。評価ボタンで有利になるミッションは作らない（正直に押せるように）
   - おでかけ：ペットを行き先にドラッグして送り出す。数時間で帰ってきて、コインとおみやげを持ち帰る。
     おでかけ中にカードを1回解くと2分はやく帰ってくる。おみやげは行き先ごとに6種（図鑑）
   - 称号：実績で解放。ホームの名前の横に1つ付けられる
   - 殿堂入り：Lv30 から。いまのペットを殿堂に残して新しいたまごから育て直す。★1つごとに XP +10%（最大+50%）
   - 実績を追加（記述デッキの進み具合・重点の科・ミッション・おでかけ・ゲームタブ）
   状態は S.game.x。game.js / index.html / planner.js / arcade.js の後に読み込む。
   ============================================================ */
"use strict";
(function(){
if (!window.Game) return;
const G = window.Game;
const DAYMS = 86400000, MINMS = 60000, HRMS = 3600000;

/* ---------- 状態 ---------- */
function X(){
  const g = G.ensure(), x = g.x ||= {};
  x.sou ||= {}; x.expN ||= 0; x.expBy ||= {}; x.pity ||= {}; x.fame ||= []; x.star ||= 0; x.title ||= "";
  x.st ||= {}; x.st.mis ||= 0; x.st.wk ||= 0; x.st.perfect ||= 0;
  if (x.cardsAt == null) x.cardsAt = 0;
  if (!x.bornAt) x.bornAt = Date.now();
  return x;
}
const weekOf = d => Math.floor((d + 3) / 7); // 月曜はじまり（day 0 = 1970/1/1 木曜）
function rng(seed){ let s = hash32(String(seed)) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const plS = () => { try { return pl().settings; } catch(e){ return {}; } };
const ymd = () => { try { return plToday(); } catch(e){ return ""; } };

/* ---------- カードがどこのデッキか ---------- */
function deckOfCard(cid){ const c = S.cards[cid]; return c && S.decks[c.did] ? S.decks[c.did].name : ""; }
function rootLabel(){ const n = plS().cardDeck; return n || "すべてのデッキ"; }
function inRoot(name){ const r = plS().cardDeck; return !r || name === r || name.startsWith(r + "::"); }
function focusOn(){ const f = plS().focus; return f && f.until && (f.subjects || []).length && f.until >= ymd() ? f : null; }
function inFocus(name){ const f = focusOn(); if (!f || !inRoot(name)) return false; const parts = name.split("::"); return f.subjects.some(s => parts.includes(s)); }

/* 記述デッキ（対象デッキ）の進み具合。答えるたびに数えると重いので 20秒キャッシュ */
let _kj = { at: 0 };
function rootProgress(){
  if (Date.now() - _kj.at < 20000) return _kj;
  const r = plS().cardDeck; let tot = 0, seen = 0; const bySub = {};
  for (const c of Object.values(S.cards)){
    if (c.queue === -1) continue;
    const n = S.decks[c.did]?.name || ""; if (r && !(n === r || n.startsWith(r + "::"))) continue;
    tot++; if (c.type !== 0) seen++;
    const sub = leafName(n), b = bySub[sub] ||= { tot: 0, left: 0 }; b.tot++; if (c.type === 0) b.left++;
  }
  _kj = { at: Date.now(), tot, seen, p: tot ? seen / tot : 0, bySub };
  return _kj;
}
const subDone = (...subs) => { const P = rootProgress(); return subs.every(s => P.bySub[s] && P.bySub[s].tot > 0 && P.bySub[s].left === 0); };

/* ============================================================
   ミッション
   ============================================================ */
const MIS = {
  goal:    { ic: "📇", text: n => `${leafName(rootLabel())}の新規を${n}枚`, ev: "newRoot" },
  focus:   { ic: "🎯", text: n => `重点（${(focusOn()?.subjects || []).join("・")}）の新規を${n}枚`, ev: "newFocus" },
  ans:     { ic: "✏️", text: n => `カードに${n}回答える`, ev: "ans" },
  rev:     { ic: "🔁", text: n => `復習カードに${n}回答える`, ev: "rev" },
  combo:   { ic: "🔥", text: n => `1回の学習で${n}コンボ`, ev: "combo", max: true },
  am:      { ic: "🌅", text: n => `お昼の12時までに${n}回答える`, ev: "am" },
  pet:     { ic: "🤚", text: n => `${G.petName()}を${n}回なでる`, ev: "pet" },
  trip:    { ic: "🧭", text: () => "おでかけに送り出す", ev: "trip" },
  feed:    { ic: "🍪", text: () => "おやつをあげる", ev: "feed" },
  // 週
  wnew:    { ic: "📇", text: n => `今週、${leafName(rootLabel())}の新規を${n}枚`, ev: "newRoot" },
  wdays:   { ic: "📅", text: n => `今週、${n}日カードを解く`, ev: "day" },
  wperf:   { ic: "🌟", text: n => `今週、デイリーを全部クリアした日を${n}日`, ev: "perfect" },
  wtrip:   { ic: "🧳", text: n => `今週、おでかけから${n}回帰ってくる`, ev: "home" }
};
function newMis(type, n, reward){ return { type, n, p: 0, done: false, got: false, reward }; }
function rollMissions(){
  const x = X(), t = today(), s = plS();
  if (!x.mis || x.mis.day !== t){
    const r = rng("mis:" + t), list = [];
    const quota = s.cardNewDaily > 0 ? s.cardNewDaily : 0;
    list.push(quota ? newMis("goal", quota, { coins: 40, tk: 4 }) : newMis("ans", 40, { coins: 40, tk: 4 }));
    const pool = [["ans", [30, 50, 80]], ["rev", [15, 25, 40]], ["combo", [20, 30, 40]], ["am", [10, 20]], ["pet", [3, 5]], ["feed", [1]]];
    if (G.ensure().evo >= 1) pool.push(["trip", [1]]);
    const F = focusOn();
    if (F) list.push(newMis("focus", Math.max(5, Math.min(quota || 10, 10)), { coins: 40, tk: 4 }));
    while (list.length < 3){
      const [type, ns] = pool.splice(Math.floor(r() * pool.length), 1)[0];
      if (type === "ans" && list[0].type === "ans") continue;
      const n = ns[Math.floor(r() * ns.length)];
      list.push(newMis(type, n, { coins: type === "pet" || type === "feed" || type === "trip" ? 20 : 30, tk: type === "pet" || type === "feed" ? 2 : 3 }));
    }
    x.mis = { day: t, list, bonus: false };
  }
  const w = weekOf(t);
  if (!x.wmis || x.wmis.week !== w){
    const q = s.cardNewDaily > 0 ? s.cardNewDaily * 5 : 0;
    x.wmis = { week: w, days: [], bonus: false, list: [
      q ? newMis("wnew", q, { coins: 120, tk: 10, chest: "rare" }) : newMis("wdays", 6, { coins: 120, tk: 10, chest: "rare" }),
      newMis("wdays", 5, { coins: 100, tk: 8, chest: "rare" }),
      newMis(G.ensure().evo >= 1 ? "wtrip" : "wperf", G.ensure().evo >= 1 ? 3 : 3, { coins: 100, tk: 8, chest: "rare" })
    ] };
  }
  return x;
}
/** ミッションを進める。返り値：いま達成したミッション */
function bump(ev, n = 1, abs = false){
  const x = rollMissions(), out = [];
  for (const m of [...x.mis.list, ...x.wmis.list]){
    if (m.done || MIS[m.type].ev !== ev) continue;
    m.p = abs ? Math.max(m.p, n) : m.p + n;
    if (m.p >= m.n){ m.p = m.n; m.done = true; out.push(m); }
  }
  // デイリー全部クリア → その日のパーフェクト
  if (!x.mis.bonus && x.mis.list.every(m => m.done)){ x.mis.bonus = true; x.st.perfect++; out.push({ perfect: true }); for (const m of bump("perfect")) out.push(m); }
  return out;
}
function claimable(){ const x = rollMissions(); return [...x.mis.list, ...x.wmis.list].filter(m => m.done && !m.got).length + (x.mis.bonus && !x.mis.bonusGot ? 1 : 0) + (x.wmis.list.every(m => m.done) && !x.wmis.bonusGot ? 1 : 0); }
function addTickets(n){ try { const A = arc(); A.bonus = (A.bonus || 0) + n; } catch(e){} }
function give(reward, why){
  const g = G.ensure(), out = [];
  if (reward.coins){ g.coins += reward.coins; g.stats.coinsEarned = (g.stats.coinsEarned || 0) + reward.coins; out.push(`コイン +${reward.coins}`); }
  if (reward.tk){ addTickets(reward.tk); out.push(`🎟 +${reward.tk}`); }
  if (reward.chest){ g.chests.push(reward.chest); out.push(`${G.RARITY[reward.chest].name}の宝箱`); }
  if (reward.xp){ const ev = { levels: [], coins: 0 }; G.addXp(reward.xp, ev); g.coins += ev.coins; out.push(`+${reward.xp} XP`); }
  return out.join("・");
}
function claim(m){
  const x = X(); if (!m.done || m.got) return; m.got = true;
  const msg = give(m.reward); x.st.mis++;
  if (x.wmis.list.includes(m)) x.st.wk++;
  G.SFX.coin(); G.gtoast(["ミッション達成！", h("small", {}, `${MIS[m.type].text(m.n)}　${msg}`)], "goal", "star");
  achNow(); markDirty();
}
function claimAll(){
  const x = rollMissions();
  for (const m of [...x.mis.list, ...x.wmis.list]) if (m.done && !m.got) claim(m);
  if (x.mis.bonus && !x.mis.bonusGot){ x.mis.bonusGot = true; G.SFX.chest(); G.gtoast(["デイリー全部クリア！", h("small", {}, give({ chest: "epic", tk: 5, xp: 60 }))], "epic", "chest"); }
  if (x.wmis.list.every(m => m.done) && !x.wmis.bonusGot){ x.wmis.bonusGot = true; G.SFX.chest(); G.gtoast(["ウィークリー全部クリア！", h("small", {}, give({ chest: "legendary", tk: 15, coins: 200 }))], "legendary", "chest"); }
  achNow(); markDirty();
}
function misRow(m, small){
  const M = MIS[m.type], p = Math.min(1, m.p / m.n);
  const rw = [m.reward.coins ? `🪙${m.reward.coins}` : "", m.reward.tk ? `🎟${m.reward.tk}` : "", m.reward.chest ? "📦" : ""].filter(Boolean).join(" ");
  return h("div", { class: "gx-mis" + (m.got ? " got" : m.done ? " done" : "") + (small ? " sm" : "") },
    h("span", { class: "ic" }, m.got ? "✅" : M.ic),
    h("div", { class: "bd" }, h("div", { class: "tx" }, M.text(m.n)),
      h("div", { class: "gx-bar" }, h("i", { style: `width:${p * 100}%` }))),
    h("span", { class: "pr" }, m.got ? "済" : m.done ? "達成！" : `${m.p}/${m.n}`),
    small ? null : h("span", { class: "rw" }, rw),
    !small && m.done && !m.got ? h("button", { class: "gbtn hot", onclick: e => { e.stopPropagation(); claim(m); route(true); refreshModal(); } }, "受け取る") : null);
}

/* ============================================================
   おでかけ
   ============================================================ */
// おみやげ: [絵文字, 名前, レア度 1=ふつう 2=レア 3=でんせつ]
const DEST = [
  { id: "field",   name: "はらっぱ",           em: "🌼", h: 1, lv: 2,  cost: 10, sou: [["🍀", "よつば", 1], ["🐞", "てんとうむし", 1], ["🌼", "たんぽぽ", 1], ["🦗", "ばったのあしあと", 1], ["🌈", "にじのかけら", 2], ["👑", "はらっぱのおうかん", 3]] },
  { id: "forest",  name: "もりのおく",         em: "🌲", h: 3, lv: 5,  cost: 15, sou: [["🍄", "きのこ", 1], ["🌰", "どんぐり", 1], ["🪵", "まるた", 1], ["🪶", "ふくろうのはね", 1], ["🍯", "はちみつ", 2], ["🦌", "しかのつの", 3]] },
  { id: "beach",   name: "うみべ",             em: "🏖️", h: 3, lv: 8,  cost: 15, sou: [["🐚", "まきがい", 1], ["⭐", "ひとで", 1], ["🦀", "かにのはさみ", 1], ["🫧", "しゃぼんだま", 1], ["🐬", "いるかのふえ", 2], ["🗺️", "たからのちず", 3]] },
  { id: "clinic",  name: "だいがくびょういん", em: "🏥", h: 4, lv: 9,  cost: 20, sou: [["🩹", "ばんそうこう", 1], ["💊", "カプセル", 1], ["🩺", "ちょうしんき", 1], ["🧪", "しけんかん", 1], ["🦴", "ほねのもけい", 2], ["🥼", "きんのはくい", 3]] },
  { id: "snow",    name: "ゆきやま",           em: "🏔️", h: 6, lv: 12, cost: 25, sou: [["❄️", "ゆきのけっしょう", 1], ["⛄", "ゆきだるま", 1], ["🧤", "てぶくろ", 1], ["🍵", "あったかいおちゃ", 1], ["🐧", "ペンギンのはね", 2], ["💎", "こおりのほうせき", 3]] },
  { id: "library", name: "ふるいとしょかん",   em: "📚", h: 6, lv: 15, cost: 25, sou: [["📜", "まきもの", 1], ["🔖", "しおり", 1], ["🖋️", "はねペン", 1], ["🕯️", "ろうそく", 1], ["📗", "ひみつのきょうかしょ", 2], ["🗝️", "きんのかぎ", 3]] },
  { id: "volcano", name: "かざん",             em: "🌋", h: 8, lv: 18, cost: 30, sou: [["🪨", "ようがんせき", 1], ["🔥", "ほのおのたね", 1], ["♨️", "おんせんのゆ", 1], ["🥚", "おんせんたまご", 1], ["🐲", "ひりゅうのつめ", 2], ["🌟", "マグマのしんじゅ", 3]] },
  { id: "sky",     name: "ほしぞら",           em: "🌌", h: 8, lv: 22, cost: 30, sou: [["🌠", "ながれぼし", 1], ["🌙", "みかづき", 1], ["☄️", "すいせいのしっぽ", 1], ["🪐", "どせいのわっか", 1], ["✨", "ねがいごと", 2], ["🐉", "でんせつのうろこ", 3]] }
];
const SOU_ALL = DEST.flatMap(d => d.sou.map(s => d.id + ":" + s[1]));
const souKey = (d, s) => d.id + ":" + s[1];
function trip(){ return X().trip || null; }
function away(){ const t = trip(); return !!t && !t.back; }
function tripLeft(){ const t = trip(); return t ? Math.max(0, t.end - Date.now()) : 0; }
G.isAway = () => away() && tripLeft() > 0;
const fmtLeft = ms => { const m = Math.ceil(ms / MINMS); return m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + "分" : ""}` : `${m}分`; };
function startTrip(d){
  const g = G.ensure(), x = X();
  if (g.evo < 1){ toast("たまごがかえってからおでかけできます"); return false; }
  if (g.level < d.lv){ toast(`Lv${d.lv}で行けるようになります`); return false; }
  if (trip() && !trip().back){ toast("いまおでかけ中です"); return false; }
  if (G.fullness() < d.cost){ toast(`おなかがすいていて出かけられません（まんぷく${d.cost}%いります）`); return false; }
  G.addFull(-d.cost);
  x.trip = { dest: d.id, start: Date.now(), end: Date.now() + d.h * HRMS, cut: 0 };
  const done = bump("trip");
  G.SFX.chest(); G.gtoast([`${G.petName()}は${d.name}へ出かけた！`, h("small", {}, `${d.h}時間後に帰ってくる・カード1回で2分はやく`)], "", "heart");
  if (done.length) G.gtoast(["ミッション達成！", h("small", {}, "ミッションから受け取ろう")], "goal", "star");
  markDirty(); return true;
}
function pickSou(d, r, x){
  const pity = (x.pity[d.id] || 0) >= 8;
  const w = s => s[2] === 3 ? (pity ? 999 : 1.5) : s[2] === 2 ? 4 : 10;
  const tot = d.sou.reduce((a, s) => a + w(s), 0); let v = r() * tot;
  for (const s of d.sou){ v -= w(s); if (v <= 0) return s; }
  return d.sou[0];
}
function finishTrip(){
  const g = G.ensure(), x = X(), t = trip(); if (!t || tripLeft() > 0) return null;
  const d = DEST.find(z => z.id === t.dest) || DEST[0], r = Math.random;
  const res = { d, coins: 8 * d.h + Math.floor(r() * 7 * d.h), sou: [], items: [], newSou: [] };
  const n = 1 + (d.h >= 3 ? 1 : 0) + (d.h >= 6 ? 1 : 0);
  for (let i = 0; i < n; i++){
    const s = pickSou(d, r, x); const k = souKey(d, s);
    if (s[2] === 3) x.pity[d.id] = 0; else x.pity[d.id] = (x.pity[d.id] || 0) + 1;
    if (!x.sou[k]) res.newSou.push(s);
    x.sou[k] = (x.sou[k] || 0) + 1; res.sou.push(s);
  }
  if (r() < .25){ g.inv.cookie = (g.inv.cookie || 0) + 1; res.items.push("クッキー"); }
  if (r() < .08){ g.inv.cake = (g.inv.cake || 0) + 1; res.items.push("ケーキ"); }
  if (r() < .05){ g.inv.charm = (g.inv.charm || 0) + 1; res.items.push("ストリークのお守り"); }
  if (d.h >= 4 && r() < .15){ g.chests.push("rare"); res.items.push("レアの宝箱"); }
  g.coins += res.coins; g.stats.coinsEarned = (g.stats.coinsEarned || 0) + res.coins;
  const ev = { levels: [], coins: 0 }; G.addXp(20 * d.h, ev); g.coins += ev.coins; res.xp = 20 * d.h;
  x.expN++; x.expBy[d.id] = (x.expBy[d.id] || 0) + 1;
  // 行き先の図鑑をそろえたら
  if (d.sou.every(s => x.sou[souKey(d, s)]) && !(x.setDone ||= {})[d.id]){ x.setDone[d.id] = Date.now(); g.coins += 300; res.set = true; }
  x.trip = null;
  bump("home"); G.addJoy(15);
  achNow(); markDirty();
  return res;
}
function homeModal(){
  const res = finishTrip(); if (!res) return;
  G.SFX.open(res.sou.some(s => s[2] === 3) ? "legendary" : res.sou.some(s => s[2] === 2) ? "epic" : "rare");
  const body = h("div", { class: "gx-home" },
    h("div", { class: "big" }, res.d.em),
    h("p", {}, `${G.petName()}が${res.d.name}から帰ってきた！`),
    h("div", { class: "gx-sou-row" }, ...res.sou.map(s => h("div", { class: "gx-sou r" + s[2] + (res.newSou.includes(s) ? " new" : "") }, h("span", { class: "e" }, s[0]), h("span", { class: "n" }, s[1]), res.newSou.includes(s) ? h("b", {}, "NEW") : null))),
    h("p", { class: "muted small" }, [`コイン +${res.coins}`, `XP +${res.xp}`, ...res.items].join("・")),
    res.set ? h("p", { style: "font-weight:700;color:#cf951b" }, `🎉 ${res.d.name}のおみやげをコンプリート！ コイン +300`) : null);
  modal({ title: "おかえり！", body, buttons: [{ label: "やったー！", primary: true, value: true }] }).then(() => route(true));
}

/* おでかけの画面：ペットを行き先にドラッグ（持ち上げ・プレースホルダー・ドロップゾーン・スナップ・元の位置へ戻る）。タップで選んでもよい */
function tripModal(){
  const g = G.ensure(), x = X();
  if (trip() && tripLeft() === 0){ homeModal(); return; }
  const body = h("div", { class: "gx-trip" });
  let chosen = null;
  const draw = () => {
    body.innerHTML = "";
    const t = trip();
    if (t){
      const d = DEST.find(z => z.id === t.dest);
      const p = 1 - tripLeft() / (t.end - t.start);
      body.append(h("div", { class: "gx-away" }, h("div", { class: "big" }, d.em),
        h("div", {}, h("b", {}, `${d.name}へおでかけ中`), h("div", { class: "muted small" }, `あと ${fmtLeft(tripLeft())}・カードを1回解くと2分はやく帰ってくる`),
          h("div", { class: "gx-bar", style: "margin-top:6px" }, h("i", { style: `width:${p * 100}%` })))));
      return;
    }
    const home = h("div", { class: "gx-nest" });
    const tok = h("div", { class: "gx-tok", title: "行き先までドラッグ" });
    const pv = new G.PetView({ w: 44, h: 42, scale: 2, ground: 39 }); tok.append(pv.cv);
    home.append(h("div", { class: "ph" }), tok, h("div", { class: "muted small", style: "text-align:center" }, `まんぷく ${Math.round(G.fullness())}%`));
    const grid = h("div", { class: "gx-dests" });
    const tiles = DEST.map(d => {
      const lock = g.level < d.lv, cnt = d.sou.filter(s => x.sou[souKey(d, s)]).length;
      const el = h("div", { class: "gx-dest" + (lock ? " lock" : "") + (chosen === d ? " pick" : ""), onclick: () => { if (lock){ toast(`Lv${d.lv}で行けるようになります`); return; } chosen = d; draw(); } },
        h("div", { class: "em" }, lock ? "🔒" : d.em), h("b", {}, d.name),
        h("div", { class: "muted small" }, lock ? `Lv${d.lv}で解放` : `${d.h}時間・まんぷく${d.cost}%`),
        h("div", { class: "small" }, `おみやげ ${cnt}/${d.sou.length}`));
      el._d = d; el._lock = lock; return el;
    });
    grid.append(...tiles);
    body.append(h("p", { class: "muted small", style: "margin:0 0 8px" }, "ペットをつかんで行き先に重ねると出発。タップで選んでもOK。"),
      h("div", { class: "gx-trip-wrap" }, home, grid));
    if (chosen) body.append(h("div", { class: "row", style: "margin-top:10px" }, h("span", {}, `${chosen.em} ${chosen.name}（${chosen.h}時間）`), h("div", { class: "spacer" }),
        h("button", { class: "gbtn pri", onclick: () => { if (startTrip(chosen)){ closeModal(); route(true); } } }, "出発！")));
    // ---- ドラッグ ----
    let drag = null;
    tok.addEventListener("pointerdown", e => {
      e.preventDefault(); tok.setPointerCapture(e.pointerId);
      const r = tok.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: r.left, y0: r.top, over: null };
      home.classList.add("holding"); // プレースホルダー（点線の枠）を残す
      tok.classList.add("lifted"); tok.style.position = "fixed"; tok.style.left = r.left + "px"; tok.style.top = r.top + "px"; tok.style.width = r.width + "px"; tok.style.zIndex = 9999;
      pv.react("happy");
    });
    tok.addEventListener("pointermove", e => {
      if (!drag) return;
      tok.style.left = (e.clientX - drag.dx) + "px"; tok.style.top = (e.clientY - drag.dy) + "px";
      const hit = tiles.find(el => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) || null;
      if (hit !== drag.over){ drag.over && drag.over.classList.remove("over", "no"); hit && hit.classList.add(hit._lock ? "no" : "over"); drag.over = hit; }
    });
    const end = e => {
      if (!drag) return; const D = drag; drag = null;
      tiles.forEach(el => el.classList.remove("over", "no"));
      if (D.over && !D.over._lock){
        const r = D.over.getBoundingClientRect(), tr = tok.getBoundingClientRect();
        tok.classList.add("snap"); tok.style.left = (r.left + r.width / 2 - tr.width / 2) + "px"; tok.style.top = (r.top + r.height / 2 - tr.height / 2) + "px"; // スナップ
        setTimeout(() => { if (startTrip(D.over._d)){ closeModal(); route(true); } else draw(); }, 260);
      } else {
        if (D.over && D.over._lock) toast(`Lv${D.over._d.lv}で行けるようになります`);
        tok.classList.add("back"); tok.style.left = D.x0 + "px"; tok.style.top = D.y0 + "px"; // 元の位置へ戻る
        setTimeout(() => draw(), 320);
      }
    };
    tok.addEventListener("pointerup", end); tok.addEventListener("pointercancel", end);
  };
  draw();
  let closeModal = () => {};
  modal({ title: "おでかけ", wide: true, body, onOpen: box => { closeModal = () => box._close && box._close(null); } }).then(() => { if (currentView === "decks") route(true); });
}
G.openTrip = tripModal;

/* ============================================================
   称号・殿堂入り
   ============================================================ */
const TITLE_OF = {
  first: "はじめの一歩", kj10: "記述ルーキー", kj25: "記述ファイター", kj50: "折り返し地点", kj75: "記述の鬼", kj100: "さとし超え",
  orth: "整形マスター", chestx: "胸部マスター", focusok: "実習準備OK", s7: "1週間の人", s30: "習慣の達人", s100: "百日の人",
  c1000: "千枚の人", c10000: "1万枚の人", m30: "ミッションこなし", m100: "ミッションマスター", perf7: "パーフェクト",
  tr10: "旅なれた", tr50: "旅人", sou20: "おみやげ好き", souall: "コレクター", fame1: "殿堂トレーナー", fame3: "名トレーナー",
  evo4: "でんせつの主", a_slot: "家賃完済", a_poker: "ポーカー王", y_top: "塔の頂上", y_dex: "モンスター博士"
};
function titleChip(){ const x = X(); return x.title && TITLE_OF[x.title] && G.ensure().ach[x.title] ? h("span", { class: "gx-title" }, "〈" + TITLE_OF[x.title] + "〉") : null; }
const starMult = () => 1 + Math.min(5, X().star) * .1;
function colorsOwned(){ const g = G.ensure(); return Object.keys(PX.COLORS).filter(k => G.START_COLORS.includes(k) || g.owned["col_" + k]); }
async function graduate(){
  const g = G.ensure(), x = X();
  if (g.level < 30){ toast("Lv30（でんせつドラゴン）から殿堂入りできます"); return; }
  if (away()){ toast("おでかけから帰ってきてからにしよう"); return; }
  const ok = await confirmDlg(`${G.petName()}（Lv${g.level}）を殿堂入りさせて、新しいたまごから育て直します。コイン・アイテム・実績・おみやげはそのまま。★が1つ増えて XP がずっと+10%（最大+50%）。`, "殿堂入りさせる");
  if (!ok) return;
  const cols = colorsOwned();
  const pick = await modal({ title: "つぎのたまごの色", body: h("p", { class: "muted small" }, "持っている色から選べます"), buttons: cols.map(k => ({ label: PX.COLORS[k].name, value: k, primary: k === g.color })) });
  if (!pick) return;
  x.fame.push({ name: G.petName(), color: g.color, level: g.level, cards: g.stats.cards - (x.cardsAt || 0), from: x.bornAt, to: Date.now(), equip: { ...g.equip } });
  x.star++; x.cardsAt = g.stats.cards; x.bornAt = Date.now();
  g.level = 1; g.xp = 0; g.evo = 0; g.name = ""; g.color = pick;
  const ev = { ach: [], coins: 0 }; G.checkAch(ev); g.coins += ev.coins; G.showAch(ev);
  G.SFX.evolve(); markDirty(); route(true);
  G.levelBanner("殿堂入り！", `★${x.star}・XP +${Math.round((starMult() - 1) * 100)}%`);
}

/* ============================================================
   実績の追加（game.js の「じっせき」にそのまま並ぶ）
   ============================================================ */
const arcS = () => S.pl?.arc || {};
const kjp = () => rootProgress().p;
G.ACH.push(
  ["kj10", "記述ルーキー", "対象デッキの1割をはじめた", () => kjp() >= .1, 150],
  ["kj25", "4分の1", "対象デッキの25%をはじめた", () => kjp() >= .25, 300],
  ["kj50", "折り返し地点", "対象デッキの半分をはじめた", () => kjp() >= .5, 600],
  ["kj75", "記述の鬼", "対象デッキの75%をはじめた", () => kjp() >= .75, 900],
  ["kj100", "さとし超え", "対象デッキを全部はじめた", () => rootProgress().tot > 0 && kjp() >= 1, 2000],
  ["orth", "整形マスター", "対象デッキの整形外科を全部はじめた", () => subDone("整形外科"), 300],
  ["chestx", "胸部マスター", "対象デッキの循環器と呼吸器を全部はじめた", () => subDone("循環器", "呼吸器"), 400],
  ["focusok", "実習準備OK", "期限つきの重点目標を期限内にやりきった", () => { const f = focusOn(); return !!f && subDone(...f.subjects); }, 500],
  ["m1", "ミッション開始", "ミッションを1つ受け取った", () => X().st.mis >= 1, 20],
  ["m30", "ミッションこなし", "ミッションを30個受け取った", () => X().st.mis >= 30, 200],
  ["m100", "ミッションマスター", "ミッションを100個受け取った", () => X().st.mis >= 100, 600],
  ["perf7", "パーフェクト×7", "デイリーを全部クリアした日が7日", () => X().st.perfect >= 7, 250],
  ["wk1", "週間クリア", "ウィークリーミッションを受け取った", () => X().st.wk >= 1, 80],
  ["tr1", "はじめてのおでかけ", "おでかけから帰ってきた", () => X().expN >= 1, 30],
  ["tr10", "旅なれた", "おでかけ10回", () => X().expN >= 10, 150],
  ["tr50", "旅人", "おでかけ50回", () => X().expN >= 50, 500],
  ["sou20", "おみやげ好き", "おみやげを20種類あつめた", () => Object.keys(X().sou).length >= 20, 200],
  ["set1", "ひとつめのコンプ", "どこか1か所のおみやげをそろえた", () => Object.keys(X().setDone || {}).length >= 1, 150],
  ["souall", "コレクター", `おみやげを全${SOU_ALL.length}種あつめた`, () => SOU_ALL.every(k => X().sou[k]), 1500],
  ["fame1", "殿堂入り", "ペットを殿堂入りさせた", () => X().fame.length >= 1, 500],
  ["fame3", "名トレーナー", "ペットを3匹殿堂入りさせた", () => X().fame.length >= 3, 1500],
  ["a_slot", "家賃完済", "ゲームのスロットをクリアした", () => (arcS().clear?.slot || 0) >= 1, 150],
  ["a_poker", "ポーカー王", "ゲームのポーカーをクリアした", () => (arcS().clear?.poker || 0) >= 1, 300],
  ["y_dex", "モンスター博士", "ヨミの塔で20種類と出会った", () => Object.keys(arcS().yomi?.dex || {}).length >= 20, 150],
  ["y_top", "塔の頂上", "ヨミの塔をクリアした", () => Object.values(arcS().yomi?.clears || {}).some(v => v > 0), 400]
);
function achNow(){ const g = G.ensure(), ev = { ach: [], coins: 0 }; G.checkAch(ev); if (ev.coins){ g.coins += ev.coins; g.stats.coinsEarned = (g.stats.coinsEarned || 0) + ev.coins; } G.showAch(ev); return ev; }

/* ============================================================
   フック
   ============================================================ */
const origAnswer = G.onAnswer;
G.onAnswer = function(info){
  const ev = origAnswer(info); if (!ev) return ev;
  try {
    const g = G.ensure(), x = X(), name = deckOfCard(info.cardId), done = [];
    rollMissions();
    // 殿堂入りの★ボーナス
    const extra = Math.round(ev.cardXp * (starMult() - 1));
    if (extra > 0){ const e2 = { levels: [], coins: 0, evolve: null }; G.addXp(extra, e2); ev.cardXp += extra; ev.levels.push(...e2.levels); g.coins += e2.coins; if (e2.evolve) ev.evolve = e2.evolve; }
    done.push(...bump("ans"));
    if (new Date().getHours() < 12) done.push(...bump("am"));
    if (info.wasNew && inRoot(name)) done.push(...bump("newRoot"));
    if (info.wasNew && inFocus(name)) done.push(...bump("newFocus"));
    if (!info.wasNew) done.push(...bump("rev"));
    done.push(...bump("combo", G.sess.combo, true));
    const t = today(); if (!x.wmis.days.includes(t)){ x.wmis.days.push(t); done.push(...bump("day")); }
    // おでかけ中：2分はやく
    const tr = trip(); if (tr && tripLeft() > 0){ tr.end -= 2 * MINMS; tr.cut = (tr.cut || 0) + 2; if (tripLeft() === 0) ev.tripBack = true; }
    ev.misDone = done;
    const before = ev.coins; G.checkAch(ev); const add = ev.coins - before;
    if (add){ g.coins += add; g.stats.coinsEarned = (g.stats.coinsEarned || 0) + add; G.sess.coins += add; }
  } catch(e){ console.warn(e); }
  return ev;
};
const origReact = G.react;
G.react = function(ev){
  origReact(ev);
  if (!ev) return;
  for (const m of ev.misDone || []){
    if (m.perfect) G.gtoast(["デイリーミッション全部達成！", h("small", {}, "ホームの「ミッション」で受け取ろう")], "epic", "star");
    else G.gtoast(["ミッション達成！", h("small", {}, MIS[m.type].text(m.n) + "　ホームで受け取れます")], "goal", "star");
  }
  if (ev.tripBack) G.gtoast([`${G.petName()}が帰ってきた！`, h("small", {}, "ホームでおみやげを受け取ろう")], "rare", "heart");
};
G.hook = function(kind){
  try {
    rollMissions(); const done = bump(kind);
    if (done.length){ G.gtoast(["ミッション達成！", h("small", {}, "ミッションから受け取ろう")], "goal", "star"); setTimeout(() => { if (currentView === "decks") route(true); }, 900); }
  } catch(e){ console.warn(e); }
};

/* ---------- ホームに足す ---------- */
const origHome = G.homePanel;
G.homePanel = function(){
  const panel = origHome(); const g = G.ensure();
  if (!panel || !g.started) return panel;
  try {
    const x = rollMissions();
    const lv = panel.querySelector(".glv"); if (lv && x.star) lv.textContent = `Lv ${g.level} ` + "★".repeat(Math.min(5, x.star)) + (x.star > 5 ? `+${x.star - 5}` : "");
    const tt = panel.querySelector(".gtitle"), tc = titleChip(); if (tt && tc) tt.querySelector(".gname")?.after(tc);
    // ミッション（小）
    const goal = panel.querySelector(".ggoal");
    if (goal){
      const box = h("div", { class: "gx-mini", onclick: () => yarikomiModal("mis") }, ...x.mis.list.map(m => misRow(m, true)));
      goal.after(box);
    }
    const btns = panel.querySelector(".gbtns");
    if (btns){
      const n = claimable(), t = trip();
      const back = t && tripLeft() === 0;
      btns.prepend(...[
        n ? h("button", { class: "gbtn hot", onclick: () => { claimAll(); route(true); } }, PX.icon("gem", 2), `ミッション報酬 ×${n}`) : null,
        back ? h("button", { class: "gbtn hot", onclick: homeModal }, "🎁", "おかえり！") : null
      ].filter(Boolean));
      btns.append(
        g.evo >= 1 ? h("button", { class: "gbtn", onclick: tripModal }, "🧭", t ? (back ? "おでかけ" : `おでかけ中 ${fmtLeft(tripLeft())}`) : "おでかけ") : null,
        h("button", { class: "gbtn", onclick: () => yarikomiModal() }, PX.icon("joy", 2), "やりこみ"));
    }
  } catch(e){ console.warn(e); }
  return panel;
};

/* ---------- やりこみ画面（ミッション・図鑑・称号・殿堂） ---------- */
let _refresh = null;
function refreshModal(){ _refresh && _refresh(); }
function yarikomiModal(tab = "mis"){
  const g = G.ensure(), x = rollMissions();
  const body = h("div", {});
  const tabs = [["mis", "ミッション"], ["zukan", "おみやげ図鑑"], ["title", "称号"], ["fame", "殿堂"]];
  const draw = () => {
    body.innerHTML = "";
    const put = (...a) => body.append(...a.filter(v => v != null && v !== false));
    body.append(h("div", { class: "gx-tabs" }, ...tabs.map(([k, l]) => h("button", { class: "gx-tab" + (tab === k ? " on" : ""), onclick: () => { tab = k; draw(); } }, l))));
    if (tab === "mis"){
      const wleft = 7 - ((today() + 3) % 7);
      const n = claimable();
      put(
        n ? h("div", { class: "row", style: "margin:4px 0 8px" }, h("div", { class: "spacer" }), h("button", { class: "gbtn hot", onclick: () => { claimAll(); draw(); } }, `まとめて受け取る ×${n}`)) : null,
        h("h3", {}, "きょうのミッション", h("small", { class: "muted", style: "margin-left:8px;font-weight:400" }, "全部クリアでエピックの宝箱＋🎟5")),
        ...x.mis.list.map(m => misRow(m)),
        h("h3", { style: "margin-top:14px" }, "今週のミッション", h("small", { class: "muted", style: "margin-left:8px;font-weight:400" }, `あと${wleft}日・全部クリアでレジェンドの宝箱＋🎟15`)),
        ...x.wmis.list.map(m => misRow(m)),
        h("p", { class: "muted small", style: "margin-top:10px" }, "🎟 はゲームタブのプレイ券。ミッションは評価ボタンに関係なく進むので、いつも通り正直に押して大丈夫。"),
        h("div", { class: "gchips", style: "margin-top:4px" }, h("span", { class: "gchip" }, `受け取った ${x.st.mis}個`), h("span", { class: "gchip" }, `パーフェクトの日 ${x.st.perfect}日`)));
    } else if (tab === "zukan"){
      const have = Object.keys(x.sou).length;
      body.append(h("p", { class: "muted small" }, `あつめた ${have} / ${SOU_ALL.length}種・おでかけ ${x.expN}回。8回行ってでんせつが出ない行き先は、次はかならず出ます。`));
      for (const d of DEST){
        const cnt = d.sou.filter(s => x.sou[souKey(d, s)]).length, lock = g.level < d.lv;
        body.append(h("div", { class: "gx-zk" },
          h("div", { class: "hd" }, h("span", {}, lock ? "🔒" : d.em), h("b", {}, d.name), h("span", { class: "muted small" }, lock ? `Lv${d.lv}で解放` : `${cnt}/${d.sou.length}・${x.expBy[d.id] || 0}回`), (x.setDone || {})[d.id] ? h("span", { class: "gx-title" }, "コンプ") : null),
          h("div", { class: "gx-sou-row" }, ...d.sou.map(s => { const k = souKey(d, s), n = x.sou[k] || 0;
            return h("div", { class: "gx-sou r" + s[2] + (n ? "" : " no") }, h("span", { class: "e" }, n ? s[0] : "？"), h("span", { class: "n" }, n ? s[1] : "？？？"), n > 1 ? h("small", {}, "×" + n) : null); }))));
      }
    } else if (tab === "title"){
      const ids = Object.keys(TITLE_OF);
      body.append(h("p", { class: "muted small" }, "実績で解放。1つ選ぶとホームの名前の横に出ます。"),
        h("div", { class: "gx-titles" },
          h("button", { class: "gx-tchip" + (!x.title ? " on" : ""), onclick: () => { x.title = ""; markDirty(); draw(); } }, "なし"),
          ...ids.map(id => { const okk = !!g.ach[id], a = G.ACH.find(z => z[0] === id);
            return h("button", { class: "gx-tchip" + (x.title === id ? " on" : "") + (okk ? "" : " lock"), title: a ? a[2] : "", onclick: () => { if (!okk){ toast(`未解放：${a ? a[2] : ""}`); return; } x.title = id; markDirty(); draw(); } }, okk ? TITLE_OF[id] : "？？？"); })));
    } else if (tab === "fame"){
      const can = g.level >= 30;
      put(
        h("p", { class: "muted small" }, `★${x.star}（XP +${Math.round((starMult() - 1) * 100)}%）。Lv30のでんせつドラゴンになったら、殿堂入りさせて新しいたまごから育て直せます。コイン・アイテム・実績・おみやげはそのまま。`),
        h("div", { class: "row" }, h("span", {}, `いまのペット：${G.petName()} Lv${g.level}`), h("div", { class: "spacer" }),
          h("button", { class: "gbtn" + (can ? " pri" : ""), disabled: !can, onclick: () => { closeIt(); graduate(); } }, can ? "殿堂入りさせる" : `Lv30から（あと${30 - g.level}）`)),
        x.fame.length ? h("div", { class: "gx-fame" }, ...x.fame.map((f, i) => {
          const v = new G.PetView({ w: 44, h: 42, scale: 2, ground: 39, stage: 4, color: f.color, equip: f.equip || {}, still: true });
          return h("div", { class: "gx-fm" }, v.cv, h("div", {}, h("b", {}, `${i + 1}代目 ${f.name}`), h("div", { class: "muted small" }, `Lv${f.level}・${f.cards}枚・${fmtDate(f.from)}〜${fmtDate(f.to)}`)));
        })) : h("p", { class: "muted", style: "text-align:center;margin-top:16px" }, "まだだれもいません"));
    }
  };
  let closeIt = () => {};
  _refresh = draw; draw();
  modal({ title: "やりこみ", wide: true, body, onOpen: box => { closeIt = () => box._close && box._close(null); } }).then(() => { _refresh = null; if (currentView === "decks") route(true); });
}
G.yarikomi = yarikomiModal;

/* ---------- 見た目 ---------- */
const css = `
.gx-mini{display:flex;flex-direction:column;gap:3px;margin:6px 0 2px;cursor:pointer;max-width:360px}
.gx-mis{display:grid;grid-template-columns:22px minmax(0,1fr) auto auto auto;gap:8px;align-items:center;border:1px solid var(--line);border-radius:9px;padding:7px 10px;background:var(--surface2);margin-top:6px}
.gx-mis.sm{grid-template-columns:18px minmax(0,1fr) auto;padding:3px 8px;margin:0;border-radius:7px;font-size:.8rem}
.gx-mis .ic{text-align:center}
.gx-mis .tx{font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gx-mis.sm .tx{font-size:.78rem}
.gx-mis .pr{font-family:"DotGothic16",sans-serif;font-variant-numeric:tabular-nums;font-size:.85rem}
.gx-mis .rw{font-size:.8rem;color:var(--ink2);white-space:nowrap}
.gx-mis.done{border-color:#e0a21c;background:color-mix(in srgb,#ffd447 18%,var(--surface2))}
.gx-mis.got{opacity:.55}
.gx-bar{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin-top:3px}
.gx-mis.sm .gx-bar{height:4px;margin-top:2px}
.gx-bar>i{display:block;height:100%;background:#4cc35a;border-radius:3px;transition:width .4s}
.gx-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.gx-tab{font-family:"DotGothic16",sans-serif;border:2px solid var(--line);background:var(--surface);color:var(--ink);border-radius:7px;padding:3px 12px;cursor:pointer}
.gx-tab.on{border-color:var(--ink);background:var(--ink);color:var(--surface)}
.gx-title{display:inline-block;font-family:"DotGothic16",sans-serif;font-size:.78rem;color:#b07a10;background:color-mix(in srgb,#ffd447 22%,transparent);border-radius:5px;padding:1px 6px;margin-left:6px}
.gx-titles{display:flex;flex-wrap:wrap;gap:6px}
.gx-tchip{font-family:"DotGothic16",sans-serif;border:1.5px solid var(--line);background:var(--surface2);color:var(--ink);border-radius:999px;padding:3px 12px;cursor:pointer}
.gx-tchip.on{border-color:#e0a21c;background:color-mix(in srgb,#ffd447 30%,var(--surface2))}
.gx-tchip.lock{opacity:.45}
.gx-zk{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-top:8px;background:var(--surface2)}
.gx-zk .hd{display:flex;gap:8px;align-items:center;margin-bottom:6px}
.gx-sou-row{display:flex;flex-wrap:wrap;gap:6px}
.gx-sou{position:relative;display:flex;flex-direction:column;align-items:center;width:78px;padding:6px 4px;border-radius:8px;border:2px solid var(--line);background:var(--surface)}
.gx-sou .e{font-size:1.6rem;line-height:1.2}
.gx-sou .n{font-size:.68rem;text-align:center;line-height:1.2}
.gx-sou small{position:absolute;top:2px;right:4px;font-size:.65rem;color:var(--ink2)}
.gx-sou b{position:absolute;top:-8px;left:50%;transform:translateX(-50%);font-size:.6rem;background:#e8483f;color:#fff;border-radius:4px;padding:0 4px}
.gx-sou.r2{border-color:#5f8fd0}.gx-sou.r3{border-color:#e0a21c;box-shadow:0 0 0 2px color-mix(in srgb,#ffd447 40%,transparent)}
.gx-sou.no{opacity:.4;border-style:dashed}
.gx-home{text-align:center}.gx-home .big{font-size:3rem}.gx-home .gx-sou-row{justify-content:center;margin:8px 0}
.gx-trip{user-select:none;-webkit-user-select:none}
.gx-trip-wrap{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}
.gx-nest{position:relative;width:104px;flex:none;display:flex;flex-direction:column;align-items:center;gap:4px}
.gx-nest .ph{pointer-events:none;position:absolute;top:0;left:4px;width:96px;height:92px;border:2px dashed transparent;border-radius:12px;transition:border-color .15s}
.gx-nest.holding .ph{border-color:var(--ink2)}
.gx-tok{position:relative;z-index:1;width:96px;height:92px;display:flex;align-items:center;justify-content:center;border-radius:12px;background:var(--surface2);border:2px solid var(--line);cursor:grab;touch-action:none;user-select:none;transition:transform .15s,box-shadow .15s}
.gx-tok.lifted{cursor:grabbing;transform:scale(1.08) rotate(-3deg);box-shadow:0 14px 26px rgba(0,0,0,.28);border-color:var(--ink);transition:transform .15s,box-shadow .15s}
.gx-tok.snap{transition:left .24s cubic-bezier(.2,1.4,.4,1),top .24s cubic-bezier(.2,1.4,.4,1),transform .24s;transform:scale(.9)}
.gx-tok.back{transition:left .3s cubic-bezier(.3,1.5,.5,1),top .3s cubic-bezier(.3,1.5,.5,1),transform .3s;transform:none;box-shadow:none}
.gx-dests{flex:1;min-width:240px;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.gx-dest{border:2px solid var(--line);border-radius:10px;padding:8px;background:var(--surface2);cursor:pointer;display:flex;flex-direction:column;gap:2px;transition:background .12s,border-color .12s,transform .12s}
.gx-dest .em{font-size:1.6rem}
.gx-dest.lock{opacity:.5}
.gx-dest.pick{border-color:var(--ink)}
.gx-dest.over{border-color:#4cc35a;background:color-mix(in srgb,#4cc35a 18%,var(--surface2));transform:scale(1.03)}
.gx-dest.no{border-color:#e8483f;background:color-mix(in srgb,#e8483f 12%,var(--surface2))}
.gx-away{display:flex;gap:14px;align-items:center}.gx-away .big{font-size:2.6rem}.gx-away>div:last-child{flex:1}
.gx-fame{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin-top:10px}
.gx-fm{display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:6px 10px;background:var(--surface2)}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);
try { if (currentView === "decks") route(true); } catch(e){}
})();
