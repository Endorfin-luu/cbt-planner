/* ============================================================
   Kioku — 国試までのロードマップ（計画タブのいちばん上）
   - 第123回医師国家試験（2029年2月）に向けて、公式・予想の日程と自分の計画を1本の時間軸に並べる
     ・本番：settings.examDate（初期値 2029/2/3 土・4 日。121回＝2027/2/6・7、120回＝2026/2/7・8 と同じ「2月最初の土日」から予想。
       公式の発表は前年7月ごろ）
     ・出願（予想 2028/11）・合格発表（予想 2029/3/16ごろ）
     ・自分の計画：記述デッキの完走目標（settings.kjGoal）・QB の周回の期限（plan）・1/15の重点・実習・自分で足した予定（settings.events）
   - 計画の印は時間軸の上でドラッグして日付を変えられる（持ち上げ・スナップ（1日単位）・日付の表示・置けない所なら元の位置へ戻る）
   - 下の一覧の行を押すと、その計画の欄までスムーススクロール
   planner.js・flow.js の後に読み込む
   ============================================================ */
"use strict";
(function(){
if (typeof viewPlan !== "function" || !VIEWS.plan) return;
const DAY = 86400000, KJ_GOAL = "2027-10-31"; // 記述デッキの完走目標の初期値（土台づくり期の終わり＝本番の約15か月前）
const S_ = () => pl().settings;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const md = s => { const d = plParse(s); return `${d.getMonth() + 1}/${d.getDate()}(${PL_DOW[d.getDay()]})`; };
const ymdFull = s => { const d = plParse(s); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}(${PL_DOW[d.getDay()]})`; };

/* 記述デッキの完走見込み：残り ÷ ノルマ（休み券の日は勉強しない） */
function kjFinish(){
  const root = plCardDeck(); if (!root) return null;
  const ids = plCardIds(); let tot = 0, left = 0;
  for (const c of Object.values(S.cards)) if (ids.has(c.did) && c.queue !== -1){ tot++; if (c.type === 0) left++; }
  const s = S_(), q = s.cardNewDaily || 0, rest = s.restPerWeek || 0;
  const T = plToday();
  const cal = typeof plQPlan === "function" && plQPlan() ? (left ? plDiff(T, plFinishByPlan(left, T) || T) : 0) : q > 0 ? Math.ceil(left / q / (7 - rest) * 7) : null;
  const goal = s.kjGoal || KJ_GOAL;
  let need = null; if (goal && left){ const days = Math.max(1, plDiff(T, goal) + 1); need = Math.ceil(left / Math.max(1, days - Math.floor(days / 7) * rest)); }
  return { tot, left, q, finish: cal != null ? plAdd(T, cal) : null, goal, need };
}

/* 時間軸に並べるもの。edit があれば、ドラッグや一覧の日付で変えられる */
function items(){
  const s = S_(), P = pl(), T = plToday(), out = [];
  const ex = s.examDate;
  out.push({ id: "exam", date: ex, end: plAdd(ex, 1), label: "第123回 国試", kind: "official", note: "予想（2月最初の土日）。公式の発表は前年7月ごろ", big: true });
  const ap = plParse(ex); const apply = `${ap.getFullYear() - 1}-11-01`;
  out.push({ id: "apply", date: apply, end: `${ap.getFullYear() - 1}-11-30`, label: "出願", kind: "official", note: "予想（例年11月の約1か月）" });
  out.push({ id: "pass", date: `${ap.getFullYear()}-03-16`, label: "合格発表", kind: "official", note: "予想（例年3月中旬）" });
  const f = s.focus; if (f && f.until) out.push(f.auto ? { id: "focus", date: f.until, label: `${f.subjects.join("・")}`, kind: "plan", note: `${f.name}の実習の予習（次の実習に合わせて自動）` }
    : { id: "focus", date: f.until, label: `${f.subjects.join("・")}`, kind: "plan", note: "期限つきの重点", edit: v => { f.until = v; } });
  const K = kjFinish();
  if (K){
    out.push({ id: "kj", date: K.goal, label: "記述デッキ完走", kind: "plan", note: K.left ? `残り ${K.left}枚 → 1日 ${K.need}枚（ノルマ${K.q}枚なら ${K.finish ? md(K.finish) : "—"}ごろ）` : "完走！", edit: v => { s.kjGoal = v; }, max: ex, anchor: "#pl-set" });
  }
  for (const b of PL_BANKS()){
    const PB = plPlan(b) || [];
    PB.forEach((p, i) => out.push({ id: `${b}${i}`, date: p.due, label: `${QX_BANKS[b].name} ${i + 1}周目${p.wrongOnly ? "（誤答）" : ""}`, kind: "plan", note: "周回の期限",
      edit: v => { p.due = v; }, min: i > 0 ? PB[i - 1].due : T, max: i < PB.length - 1 ? PB[i + 1].due : ex, anchor: `#pl-bank-${b}` }));
  }
  for (const r of s.rotations || []) if (r.from && r.to) out.push({ id: "rot" + r.name + r.from, date: r.from, end: r.to, label: `実習：${r.name}`, kind: "mine", note: `${md(r.from)}〜${md(r.to)}` });
  (s.events ||= []).forEach((e, i) => out.push({ id: "ev" + i, date: e.date, label: e.name, kind: "mine", note: "自分で足した予定", edit: v => { e.date = v; }, del: () => { s.events.splice(i, 1); } }));
  return out.filter(x => x.date).sort((a, b) => a.date.localeCompare(b.date));
}

const KIND = { official: ["公式・予想", "#d9483b"], plan: ["計画", "var(--accent)"], mine: ["自分の予定", "#2f9e57"] };

/* ---------- 横に並ぶ期間の図（ガントチャート） ----------
   段：時期 ／ 実習 ／ 記述（新規を進める科の順番と見込み → そのあとは復習だけ）／ QB の周回 ／ 国試（出願・本番・発表・自分の予定）。
   「全体」は国試まで、「実習の年」は実習の期間だけを大きく。棒を押すと中身と日付が出る。
   ◆（計画の期限・自分の予定）は横にドラッグして日付を変えられる */
const ROT_SHORT = { "循": "循環", "腎内": "腎", "糖": "糖内", "消": "消化", "血": "血液", "呼": "呼吸", "アレリウ": "アレリウ", "脳神": "脳内", "老年": "老年",
  "肝胆膵外": "肝胆膵", "胃食・乳外": "胃食乳", "腫・血外": "腫血", "整形": "整形", "脳外": "脳外", "胸外": "胸外", "小": "小児", "産婦": "産婦", "精": "精神",
  "内科4": "心療感染", "心療": "心療", "感染": "感染", "救急": "救急", "がんゲノム": "がん" };
const ROT_COL = code => /^(循|腎内|糖|消|血|呼|アレリウ|脳神|老年|内科4|心療|感染)$/.test(code) ? "#3a74d0" : /^(肝胆膵外|胃食・乳外|腫・血外|整形|脳外|胸外)$/.test(code) ? "#d9822b"
  : /^(小|産婦|精)$/.test(code) ? "#c2539a" : /^(救急|がんゲノム)$/.test(code) ? "#d9483b" : "#2f9e57";
let ganttView = "all";
function gantt(list){
  const T = plToday(), s = S_(), ex = s.examDate;
  const rotsAll = (s.rotations || []).filter(r => r.from && r.to);
  const rotEnd = rotsAll.reduce((a, r) => r.to > a ? r.to : a, T);
  const monthStart = d => { const x = plParse(d); return plYmd(new Date(x.getFullYear(), x.getMonth(), 1)); };
  const nextMonth = (d, n = 1) => { const x = plParse(d); return plYmd(new Date(x.getFullYear(), x.getMonth() + n, 1)); };
  const start = monthStart(T), end = ganttView === "year" && rotEnd > T ? nextMonth(rotEnd, 1) : nextMonth(ex, 2);
  const t0 = plParse(start).getTime(), span = plParse(end).getTime() - t0;
  const X = d => Math.max(0, Math.min(100, (plParse(d).getTime() - t0) / span * 100));
  const W = d1 => X(d1);
  const wrap = h("div", { class: "gx" + (ganttView === "year" ? " gx-year" : "") });
  const info = h("div", { class: "gx-info muted small" }, "棒を押すと中身が出ます。");
  const say = (txt) => { info.textContent = txt; info.classList.add("on"); };
  const bar = (from, to, label, col, title, cls = "") => {
    const l = X(from), r = X(plAdd(to, 1)); if (r <= 0 || l >= 100) return null;
    const b = h("div", { class: "gx-bar " + cls, style: `left:${l}%;width:${Math.max(.35, r - l)}%;--c:${col}`, title, onclick: e => { e.stopPropagation(); say(title); } }, h("span", {}, label));
    return b;
  };
  const lane = (name, sub, kids, cls = "") => h("div", { class: "gx-row " + cls }, h("div", { class: "gx-lab" }, h("b", {}, name), sub ? h("small", {}, sub) : null), h("div", { class: "gx-lane" }, ...kids.filter(Boolean)));
  // 月の目盛り
  const grid = h("div", { class: "gx-grid" }), head = h("div", { class: "gx-head" });
  const step = ganttView === "year" ? 1 : 1;
  for (let m = start; m < end; m = nextMonth(m, step)){
    const d = plParse(m), first = d.getMonth() === 0;
    grid.append(h("i", { class: first ? "y" : "", style: `left:${X(m)}%` }));
    const lbl = ganttView === "year" || d.getMonth() % 2 === 0 || first ? (first || m === start ? `${d.getFullYear()}年${d.getMonth() + 1}月` : `${d.getMonth() + 1}月`) : "";
    if (lbl) head.append(h("span", { class: first ? "y" : "", style: `left:${X(m)}%` }, lbl));
  }
  grid.append(h("i", { class: "today", style: `left:${X(T)}%` }));
  grid.append(h("b", { class: "gx-todaylab", style: `left:${X(T)}%` }, "今日"));
  // 時期
  const phases = plPhase(T).phases.map(p => {
    const a = plAdd(ex, -Math.round(Math.min(p.from, 40) * 30.44)), b = plAdd(ex, -Math.round(Math.max(p.to, -1.5) * 30.44));
    return bar(a < T ? T : a, b, p.name.replace(/^\S+\s/, ""), "#9aa3ad", `${p.name}：${md(a < T ? T : a)}〜${md(b)}`, "gx-ph gx-" + p.k);
  });
  // 実習
  const rotBars = rotsAll.map(r => {
    const code = r.code || "", lbl = ROT_SHORT[code] || (r.name || "").replace(/[（(].*$/, "").slice(0, 3);
    return bar(r.from, r.to, lbl + (/前半/.test(r.name) ? "①" : /後半/.test(r.name) ? "②" : ""), ROT_COL(code), `実習：${r.name}　${md(r.from)}〜${md(r.to)}${(r.subjects || []).length ? `（記述：${r.subjects.join("・")}）` : ""}`);
  });
  // 記述：新規を進める順番（見込み）→ 復習だけ
  let kjBars = [], kjNote = "";
  try {
    const op = window.Flow && Flow.orderPlan ? Flow.orderPlan() : [];
    const pal = ["#7b5fc7", "#9a7fe0"];
    kjBars = op.map((r, i) => bar(r.from, r.to, r.o.sub, pal[i % 2], `記述 新規：${r.o.sub} ${r.o.left}枚　${md(r.from)}〜${md(r.to)}${r.rot ? `（${md(r.rot.from)}の${r.rot.name}の${r.margin >= 0 ? r.margin + "日前" : -r.margin + "日おくれ"}）` : ""}`, r.margin != null && r.margin < 7 ? "warn" : ""));
    const last = op.length ? op[op.length - 1].to : T;
    kjBars.push(bar(plAdd(last, 1), ex, "復習だけ", "#b9a8ea", `記述：${md(plAdd(last, 1))}からは新規なし・復習だけ（国試まで）`, "gx-soft"));
    kjNote = op.length ? `〜${plParse(last).getFullYear()}/${plParse(last).getMonth() + 1}` : "全部はじめた";
  } catch(e){ console.warn(e); }
  // QB
  const qbLanes = [];
  try {
    const idx = plIndex(plLogs());
    for (const b of PL_BANKS()){
      const PB = plPlan(b) || []; let from = plQbFrom(T); const kids = [];
      PB.forEach((p, i) => {
        const st = plRound(idx, b, i + 1), pct = st.tot ? Math.round(st.done / st.tot * 100) : 0;
        const bb = bar(from, p.due, `${i + 1}周目${p.wrongOnly ? "（誤答）" : ""}`, b === "qb" ? "#2c6fb7" : "#1f8a70", `${QX_BANKS[b].name} ${i + 1}周目${p.wrongOnly ? "（前の周回の誤答だけ）" : ""}：〜${md(p.due)}　${st.done}/${st.tot}問（${pct}%）`);
        if (bb){ bb.append(h("em", { style: `width:${pct}%` })); kids.push(bb); }
        kids.push(diamond(p.due, "#2c6fb7", `${QX_BANKS[b].name} ${i + 1}周目の期限`, v => { p.due = v; }, i > 0 ? PB[i - 1].due : T, i < PB.length - 1 ? PB[i + 1].due : ex));
        from = plAdd(p.due, 1);
      });
      qbLanes.push(lane(QX_BANKS[b].name, "", kids));
    }
  } catch(e){ console.warn(e); }
  // 国試
  const exKids = [];
  for (const it of list){
    if (it.id === "apply") exKids.push(bar(it.date, it.end, "出願", "#d9483b", `出願（予想）：${md(it.date)}〜${md(it.end)}`, "gx-thin"));
    else if (it.id === "exam") exKids.push(diamond(it.date, "#d9483b", `第123回 国試：${ymdFull(it.date)}・${md(it.end)}`, null, null, null, "国試", true));
    else if (it.id === "pass") exKids.push(diamond(it.date, "#d9483b", `合格発表（予想）：${ymdFull(it.date)}`, null, null, null, ganttView === "year" ? "発表" : ""));
    else if (String(it.id).startsWith("ev")) exKids.push(diamond(it.date, "#2f9e57", `${it.label}：${ymdFull(it.date)}`, it.edit, T, ex, it.label));
  }
  function diamond(date, col, title, edit, min, max, label, big){
    const x = X(date); if (x <= 0 && date < start) return null;
    const d = h("div", { class: "gx-dia" + (edit ? " edit" : "") + (big ? " big" : ""), style: `left:${x}%;--c:${col}`, title: title + (edit ? "（ドラッグで日付を変えられます）" : "") }, h("i"), label ? h("b", {}, label) : null);
    d.onclick = e => { e.stopPropagation(); say(title + (edit ? "　← 横にドラッグで日付を変えられます" : "")); };
    if (edit){
      d.addEventListener("pointerdown", e => {
        e.preventDefault(); d.setPointerCapture(e.pointerId);
        const tr = d.parentElement.getBoundingClientRect(), x0 = d.style.left; let cur = date, moved = false;
        const minT = plParse(min || start).getTime(), maxT = plParse(max || end).getTime();
        d.classList.add("lift");
        const move = ev => {
          const fx = Math.max(0, Math.min(1, (ev.clientX - tr.left) / tr.width));
          const t = Math.max(minT, Math.min(maxT, t0 + Math.round(fx * span / DAY) * DAY)); cur = ymd(new Date(t)); moved = true;
          d.style.left = ((t - t0) / span * 100) + "%"; say(`${title.split("：")[0]} → ${ymdFull(cur)}`);
        };
        const up = () => {
          d.removeEventListener("pointermove", move); d.removeEventListener("pointerup", up); d.removeEventListener("pointercancel", up); d.classList.remove("lift");
          if (!moved || cur === date){ d.style.left = x0; return; }
          edit(cur); markDirty(); toast(`${ymdFull(cur)} にしました`); route(true);
        };
        d.addEventListener("pointermove", move); d.addEventListener("pointerup", up); d.addEventListener("pointercancel", up);
      });
    }
    return d;
  }
  const kjGoal = list.find(it => it.id === "kj");
  if (kjGoal) kjBars.push(diamond(kjGoal.date, "#7b5fc7", `記述デッキ完走の目標：${ymdFull(kjGoal.date)}`, kjGoal.edit, T, ex));
  const tabs = h("div", { class: "gx-tabs" }, ...[["all", "国試まで"], ["year", "実習の年を大きく"]].map(([k, t]) =>
    h("button", { class: "btn sm" + (ganttView === k ? " primary" : ""), onclick: () => { ganttView = k; route(true); } }, t)));
  const legend = h("div", { class: "gx-leg small muted" }, ...[["#3a74d0", "内科"], ["#d9822b", "外科"], ["#c2539a", "小児・産婦・精神"], ["#d9483b", "救急・がん"], ["#2f9e57", "公衆衛生・講義"], ["#7b5fc7", "記述の新規"], ["#2c6fb7", "QB"]].map(([c, t]) => h("span", {}, h("i", { style: `background:${c}` }), t)));
  const body = h("div", { class: "gx-body" }, h("div", { class: "gx-row gx-headrow" }, h("div", { class: "gx-lab" }), h("div", { class: "gx-lane" }, head)),
    lane("時期", "", phases, "gx-phr"),
    rotsAll.length ? lane("実習", S_().clerk ? `${S_().clerk.han}班` : "", rotBars) : null,
    lane("記述", kjNote, kjBars),
    ...qbLanes,
    lane("国試", "", exKids),
    h("div", { class: "gx-gridwrap" }, grid));
  wrap.append(h("div", { class: "row", style: "gap:8px;flex-wrap:wrap;margin-bottom:6px" }, tabs, h("div", { class: "spacer" }), legend), h("div", { class: "gx-scroll" }, body), info);
  return wrap;
}

function panel(){
  const s = S_(), T = plToday(), list = items();
  const left = plDiff(T, s.examDate);
  const rows = list.filter(it => (it.end || it.date) >= T).map(it => {
    const dd = plDiff(T, it.date);
    const inp = it.edit ? h("input", { type: "date", value: it.date, min: it.min || "", max: it.max || "" }) : null;
    if (inp) inp.addEventListener("change", () => { if (!inp.value) return; if ((it.min && inp.value < it.min) || (it.max && inp.value > it.max)){ toast("前後の予定の間の日付にしてください"); route(true); return; } it.edit(inp.value); markDirty(); route(true); });
    return h("div", { class: "rm-row", onclick: e => { if (e.target.closest("input,button")) return; const t = it.anchor && document.querySelector(it.anchor); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); } },
      h("span", { class: "rm-dot", style: `background:${KIND[it.kind][1]}` }),
      h("span", { class: "rm-d" }, it.end && it.id !== "exam" ? `${md(it.date)}〜${md(it.end)}` : ymdFull(it.date) + (it.id === "exam" ? `・${md(it.end)}` : "")),
      h("span", { class: "rm-l" }, h("b", {}, it.label), h("small", { class: "muted" }, it.note || "")),
      h("span", { class: "rm-k", style: `color:${KIND[it.kind][1]}` }, KIND[it.kind][0]),
      h("span", { class: "rm-n" }, dd > 0 ? `あと${dd}日` : dd === 0 ? "今日" : "進行中"),
      inp, it.del ? h("button", { class: "btn sm", onclick: () => { it.del(); markDirty(); route(true); } }, "削除") : null);
  });
  const addEv = (name, date) => { (s.events ||= []).push({ name, date }); markDirty(); route(true); };
  const evName = h("input", { type: "text", placeholder: "予定の名前", style: "width:150px" }), evDate = h("input", { type: "date" });
  return h("div", { class: "panel", id: "rm" },
    h("div", { class: "row" }, h("h2", { style: "margin:0;display:flex;align-items:center;gap:8px" }, ICO("calendar", 22, "h-ic"), "国試までのロードマップ"), h("div", { class: "spacer" }),
      h("span", { class: "small" }, `第123回まで `, h("b", { style: "font-size:1.2rem" }, String(Math.max(0, left))), " 日")),
    h("p", { class: "muted small", style: "margin:4px 0 10px" }, `本番は ${ymdFull(s.examDate)}・${md(plAdd(s.examDate, 1))} と予想（120回 2026/2/7・8、121回 2027/2/6・7 と同じ「2月最初の土日」）。公式の発表は前年の7月ごろなので、出たら下の「計画の設定」で直してください。◆（QBの期限・自分の予定）は横にドラッグして日付を変えられます。`),
    gantt(list),
    rows.length > 8 ? h("details", { class: "rm-more" }, h("summary", { class: "small" }, `予定の一覧（${rows.length}件）・日付を直す`), h("div", { class: "rm-list" }, ...rows)) : h("div", { class: "rm-list" }, ...rows),
    h("div", { class: "row", style: "gap:6px;flex-wrap:wrap;margin-top:10px" },
      h("span", { class: "small muted" }, "予定を足す："),
      h("button", { class: "btn sm", onclick: () => addEv("臨床実習後OSCE", plAdd(s.examDate, -200)) }, "＋ 臨床実習後OSCE"),
      h("button", { class: "btn sm", onclick: () => addEv("卒業試験", plAdd(s.examDate, -120)) }, "＋ 卒業試験"),
      h("button", { class: "btn sm", onclick: () => addEv("模試", plAdd(T, 30)) }, "＋ 模試"),
      evName, evDate, h("button", { class: "btn sm", onclick: () => { if (evName.value.trim() && evDate.value) addEv(evName.value.trim(), evDate.value); else toast("名前と日付を入れてください"); } }, "追加")),
    h("p", { class: "muted small", style: "margin:8px 0 0" }, "※ 臨床実習後OSCE・卒業試験・模試の日程は大学や会社ごとに違うので、決まったら足してください（足すときの日付は仮です。ドラッグか日付欄で直せます）。"));
}

const orig = VIEWS.plan;
VIEWS.plan = main => {
  orig(main);
  try {
    const stack = main.querySelector(".pl-stack");
    const p = panel();
    if (stack) stack.prepend(p); else main.prepend(p);
    // スクロール先の目印
    main.querySelectorAll(".pl-stack > .panel h2").forEach(h2 => {
      const t = h2.textContent || "";
      for (const b of PL_BANKS()) if (t.startsWith(QX_BANKS[b].name)) h2.closest(".panel").id = `pl-bank-${b}`;
    });
    const set = [...main.querySelectorAll(".pl-set")][0]; if (set) set.closest(".panel").id ||= "pl-set";
  } catch(e){ console.warn(e); }
};

const css = `
.gx{margin:4px 0 6px;display:grid;grid-template-columns:minmax(0,1fr);min-width:0}
#rm{min-width:0;max-width:100%}
.gx-tabs{display:flex;gap:6px}
.gx-leg{display:flex;gap:10px;flex-wrap:wrap}.gx-leg span{display:inline-flex;align-items:center;gap:4px}.gx-leg i{width:10px;height:10px;border-radius:3px;display:inline-block}
.gx-scroll{max-width:100%;min-width:0;overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:10px;background:var(--surface2)}
.gx-body{position:relative;min-width:760px;padding:4px 8px 22px 0}
.gx-year .gx-body{min-width:1100px}
.gx-row{display:grid;grid-template-columns:84px 1fr;align-items:center;min-height:30px;position:relative;z-index:1}
.gx-row+.gx-row{border-top:1px dashed color-mix(in srgb,var(--line) 70%,transparent)}
.gx-lab{padding:0 8px;display:flex;flex-direction:column;line-height:1.15;position:sticky;left:0;z-index:3;background:var(--surface2)}
.gx-lab b{font-size:.78rem}.gx-lab small{font-size:.64rem;color:var(--muted)}
.gx-lane{position:relative;height:26px;margin:3px 0}
.gx-headrow .gx-lane{height:18px}
.gx-head span{position:absolute;top:2px;font-size:.66rem;color:var(--muted);white-space:nowrap;transform:translateX(3px)}
.gx-head span.y{color:var(--ink);font-weight:700}
.gx-head span.today{color:var(--ink);font-weight:800;transform:translateX(-50%);top:0;background:var(--surface2);padding:0 3px}
.gx-gridwrap{position:absolute;left:84px;right:8px;top:4px;bottom:20px;pointer-events:none;z-index:0}
.gx-grid{position:absolute;inset:0}
.gx-grid i{position:absolute;top:0;bottom:0;border-left:1px solid color-mix(in srgb,var(--line) 60%,transparent)}
.gx-grid i.y{border-left:1px solid var(--muted)}
.gx-grid i.today{border-left:2px solid var(--ink);z-index:2}
.gx-todaylab{position:absolute;bottom:-17px;transform:translateX(-50%);font-size:.66rem;font-weight:800;color:var(--ink);white-space:nowrap}
.gx-bar{position:absolute;top:3px;height:20px;border-radius:5px;background:var(--c);color:#fff;font-size:.68rem;line-height:20px;overflow:hidden;white-space:nowrap;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35)}
.gx-bar span{position:relative;z-index:1;padding:0 4px;text-shadow:0 1px 1px rgba(0,0,0,.25)}
.gx-bar em{position:absolute;left:0;top:0;bottom:0;background:rgba(255,255,255,.28);font-style:normal}
.gx-bar.gx-soft{opacity:.55}
.gx-bar.gx-thin{top:9px;height:8px}.gx-bar.gx-thin span{display:none}
.gx-bar.warn{box-shadow:inset 0 0 0 2px #f0b429}
.gx-bar:hover{filter:brightness(1.08)}
.gx-ph{color:var(--ink2);text-shadow:none}.gx-ph span{text-shadow:none}
.gx-base{--c:color-mix(in srgb,#7cc49a 45%,transparent)!important}.gx-r1{--c:color-mix(in srgb,#2c6fb7 28%,transparent)!important}.gx-r2{--c:color-mix(in srgb,#e08a1e 35%,transparent)!important}.gx-fin{--c:color-mix(in srgb,#d9483b 28%,transparent)!important}.gx-last{--c:color-mix(in srgb,#d9483b 45%,transparent)!important}
.gx-dia{position:absolute;top:4px;transform:translateX(-50%);display:flex;align-items:center;gap:3px;cursor:pointer;z-index:2;white-space:nowrap}
.gx-dia i{width:11px;height:11px;background:var(--c);transform:rotate(45deg);border:2px solid var(--surface);border-radius:2px;margin:4px}
.gx-dia.big i{width:15px;height:15px}
.gx-dia b{font-size:.68rem;color:var(--ink);background:var(--surface2);padding:0 2px;border-radius:3px}
.gx-dia.edit{cursor:grab;touch-action:none}.gx-dia.lift{cursor:grabbing;transform:translateX(-50%) scale(1.25)}
.gx-info{min-height:1.4em;margin-top:6px}.gx-info.on{color:var(--ink)}
.rm-more{margin-top:8px}.rm-more summary{cursor:pointer;color:var(--ink2)}
.rm-tl{position:relative;margin:4px 0 22px;user-select:none;-webkit-user-select:none}
.rm-track{position:relative;height:calc(46px + var(--lanes) * 34px);border-radius:10px;background:var(--surface2);border:1px solid var(--line);overflow:visible}
.rm-band{position:absolute;top:0;height:22px;border-radius:9px 9px 0 0;opacity:.85;font-size:.68rem;color:var(--ink2);overflow:hidden;white-space:nowrap}
.rm-band span{position:absolute;left:6px;top:3px}
.rm-base{background:color-mix(in srgb,#7cc49a 30%,transparent)}.rm-r1{background:color-mix(in srgb,var(--accent) 18%,transparent)}
.rm-r2{background:color-mix(in srgb,#e08a1e 22%,transparent)}.rm-fin{background:color-mix(in srgb,#d9483b 18%,transparent)}.rm-last{background:color-mix(in srgb,#d9483b 32%,transparent)}
.rm-year{position:absolute;top:0;bottom:0;border-left:1px dashed var(--line)}
.rm-year span{position:absolute;bottom:2px;left:3px;font-size:.66rem;color:var(--muted)}
.rm-span{position:absolute;top:24px;height:5px;border-radius:3px;opacity:.7}
.rm-today{position:absolute;left:0;top:0;bottom:0;border-left:2px solid var(--ink)}
.rm-today span{position:absolute;bottom:-17px;left:-12px;font-size:.68rem;font-weight:700;white-space:nowrap}
.rm-pin.flip{flex-direction:row-reverse;transform:translateX(calc(-100% + 6px));padding:2px 2px 2px 6px}
.rm-pin.flip.lift{transform:translateX(calc(-100% + 6px)) translateY(-6px) scale(1.08)}
.rm-pin{position:absolute;top:calc(32px + var(--lane) * 34px);transform:translateX(-6px);display:flex;align-items:baseline;gap:4px;white-space:nowrap;font-size:.72rem;line-height:1.2;transition:transform .15s,box-shadow .15s;padding:2px 6px 2px 2px;border-radius:6px}
.rm-pin i{width:10px;height:10px;border-radius:50%;background:var(--c);flex:none;transform:translateY(1px);box-shadow:0 0 0 2px var(--surface)}
.rm-pin b{font-weight:700;color:var(--ink)}
.rm-pin small{color:var(--ink2)}
.rm-pin.big i{width:14px;height:14px;border-radius:3px}
.rm-pin.edit{cursor:grab;touch-action:none}
.rm-pin.edit:hover{background:var(--surface)}
.rm-pin.lift{cursor:grabbing;z-index:5;background:var(--surface);transform:translateX(-6px) translateY(-6px) scale(1.08);box-shadow:0 10px 22px rgba(0,0,0,.22)}
.rm-pin.cancel{opacity:.45}
.rm-pin.back{transition:left .3s cubic-bezier(.3,1.5,.5,1)}
.rm-tip{display:none;position:absolute;top:-30px;background:var(--ink);color:var(--surface);font-size:.75rem;padding:3px 8px;border-radius:6px;white-space:nowrap;z-index:6;pointer-events:none}
.rm-list{margin-top:10px;display:flex;flex-direction:column}
.rm-row{display:grid;grid-template-columns:12px 150px minmax(0,1fr) 72px 64px auto auto;gap:8px;align-items:center;padding:6px 4px;border-top:1px solid var(--line);font-size:.86rem;cursor:pointer}
.rm-row:hover{background:var(--surface2)}
.rm-row .rm-dot{width:10px;height:10px;border-radius:50%}
.rm-row .rm-l{display:flex;flex-direction:column;min-width:0}
.rm-row .rm-l small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rm-row .rm-k{font-size:.72rem;font-weight:700}
.rm-row .rm-n{font-size:.8rem;color:var(--ink2);text-align:right}
@media (max-width:640px){.rm-row{grid-template-columns:12px minmax(0,1fr) auto;grid-template-areas:"dot d inp" "dot l inp" "dot l del"}.rm-row .rm-dot{grid-area:dot;align-self:start;margin-top:6px}.rm-row .rm-d{grid-area:d;font-size:.78rem;color:var(--ink2)}.rm-row .rm-l{grid-area:l}.rm-row input{grid-area:inp;max-width:140px}.rm-row button{grid-area:del}.rm-row .rm-k,.rm-row .rm-n{display:none}.rm-pin{font-size:.66rem}}
`;
const st = document.createElement("style"); st.textContent = css; document.head.append(st);
try { if (currentView === "plan") route(true); } catch(e){}
})();
