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
  const ids = subtreeIds(root.id); let tot = 0, left = 0;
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

function timeline(list){
  const T = plToday(), s = S_();
  const start = plParse(T).getTime(), end = plParse(plAdd(s.examDate, 50)).getTime();
  const span = end - start;
  const x = dstr => Math.max(0, Math.min(1, (plParse(dstr).getTime() - start) / span));
  const wrap = h("div", { class: "rm-tl" });
  const track = h("div", { class: "rm-track" });
  // 時期の帯
  const ph = plPhase(T).phases;
  for (const p of ph){
    const a = plAdd(s.examDate, -Math.round(Math.min(p.from, 40) * 30.44)), b = plAdd(s.examDate, -Math.round(Math.max(p.to, -1.5) * 30.44));
    const l = x(a), r = x(b); if (r <= 0) continue;
    track.append(h("div", { class: "rm-band rm-" + p.k, style: `left:${l * 100}%;width:${(r - l) * 100}%`, title: p.name }, h("span", {}, p.name.replace(/^\S+\s/, ""))));
  }
  // 年の区切り
  for (let y = plParse(T).getFullYear() + 1; y <= plParse(s.examDate).getFullYear(); y++){
    const k = x(`${y}-01-01`); track.append(h("div", { class: "rm-year", style: `left:${k * 100}%` }, h("span", {}, String(y))));
  }
  // 期間もの（実習・出願）
  for (const it of list) if (it.end && it.id !== "exam"){ const l = x(it.date), r = x(it.end); track.append(h("div", { class: "rm-span", style: `left:${l * 100}%;width:${Math.max(.4, (r - l) * 100)}%;background:${KIND[it.kind][1]}` })); }
  // 印：重ならないように段をずらす
  const lanes = []; // 段ごとに、使っている範囲 [左, 右]（0〜1）
  const W = Math.max(300, Math.min(940, window.innerWidth - 70)); // ラベルの幅の見積もりに使う時間軸の幅（px）
  const pins = list.map(it => {
    const fx = x(it.date), w = (it.label.length * (W < 500 ? 11 : 12) + 64) / W, flip = fx + w > 1 && fx - w >= 0;
    const L = flip ? fx - w : fx, R = flip ? fx : fx + w;
    let lane = 0; while ((lanes[lane] || []).some(([a, b]) => L < b + .01 && R > a - .01)) lane++;
    (lanes[lane] ||= []).push([L, R]);
    const pin = h("div", { class: "rm-pin" + (it.edit ? " edit" : "") + (it.big ? " big" : "") + (flip ? " flip" : ""), style: `left:${fx * 100}%;--lane:${lane};--c:${KIND[it.kind][1]}`, title: `${it.label}（${ymdFull(it.date)}）${it.edit ? " ドラッグで日付を変えられます" : ""}` },
      h("i", {}), h("b", {}, it.label), h("small", {}, md(it.date)));
    pin._it = it; return pin;
  });
  track.style.setProperty("--lanes", String(Math.max(1, lanes.length)));
  track.append(...pins);
  const today = h("div", { class: "rm-today" }, h("span", {}, "今日"));
  track.append(today);
  wrap.append(track);

  // ドラッグ（持ち上げ → 1日単位でスナップ → 日付を表示 → 範囲外なら元の位置へ戻る）
  const tip = h("div", { class: "rm-tip" }); wrap.append(tip);
  for (const pin of pins){
    const it = pin._it; if (!it.edit) continue;
    pin.addEventListener("pointerdown", e => {
      e.preventDefault(); pin.setPointerCapture(e.pointerId);
      const tr = track.getBoundingClientRect(), x0 = parseFloat(pin.style.left);
      const minT = it.min ? plParse(it.min).getTime() : start, maxT = it.max ? plParse(it.max).getTime() : end;
      let cur = it.date, ok = true;
      pin.classList.add("lift"); tip.style.display = "block";
      const move = ev => {
        const fx = Math.max(0, Math.min(1, (ev.clientX - tr.left) / tr.width));
        const t = start + Math.round(fx * span / DAY) * DAY; // 1日単位でスナップ
        const tt = Math.max(minT, Math.min(maxT, t));
        cur = ymd(new Date(tt));
        ok = Math.abs(ev.clientY - (tr.top + tr.height / 2)) < tr.height / 2 + 90; // 時間軸から大きく離れたら取り消し
        pin.style.left = ((tt - start) / span * 100) + "%";
        pin.classList.toggle("cancel", !ok);
        tip.textContent = ok ? `${it.label} → ${ymdFull(cur)}${tt !== t ? "（前後の予定より先へは動かせません）" : ""}` : "離すと元に戻ります";
        tip.style.left = Math.min(tr.width - 160, Math.max(0, ev.clientX - tr.left - 80)) + "px";
      };
      const up = () => {
        pin.removeEventListener("pointermove", move); pin.removeEventListener("pointerup", up); pin.removeEventListener("pointercancel", up);
        tip.style.display = "none"; pin.classList.remove("lift", "cancel");
        if (!ok || cur === it.date){ pin.classList.add("back"); pin.style.left = x0 + "%"; setTimeout(() => pin.classList.remove("back"), 320); return; }
        it.edit(cur); markDirty(); toast(`${it.label}：${ymdFull(cur)} にしました`); route(true);
      };
      pin.addEventListener("pointermove", move); pin.addEventListener("pointerup", up); pin.addEventListener("pointercancel", up);
    });
  }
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
    h("p", { class: "muted small", style: "margin:4px 0 10px" }, `本番は ${ymdFull(s.examDate)}・${md(plAdd(s.examDate, 1))} と予想（120回 2026/2/7・8、121回 2027/2/6・7 と同じ「2月最初の土日」）。公式の発表は前年の7月ごろなので、出たら下の「計画の設定」で直してください。計画の印（青）は時間軸の上でドラッグして日付を変えられます。`),
    timeline(list),
    h("div", { class: "rm-list" }, ...rows),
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
