/* ============================================================
   Kioku — UIの動き（その2）
   ドラッグ
   - 07 ファイルドロップ：.apkg/.colpkg/.csv/.tsv/.txt/.json を画面に重ねると全体に覆いを出して、離すと取り込み
   - 15 グループ化：デッキ一覧でデッキを別のデッキに重ねて離すと、その中に入れる（サブデッキにする）。上の帯に離すといちばん上の階層へ
   - 09 複数選択の移動・13 ドラッグで削除・06 ドロップゾーン：閲覧で選んだカードをまとめて運ぶ（件数バッジ）→
       下に出る「デッキへ / 一時停止 / フラグ / 🗑 削除」に離す
   - 12 範囲選択：閲覧の左端（チェックの列）からドラッグで囲んだ行をまとめて選ぶ。Shift+クリックでも範囲選択
   - 11 リサイズハンドル：閲覧の一覧と編集の間のつまみで幅を変える（割合を表示・端末ごとに保存）
   - 01 カンバン・16 入れ替え・04 挿入位置の線：科の順番ボード（未着手・記述中・QBへ・完了）。未着手と記述中のカードは
       ドラッグで順番を変えられ、カードの真ん中に重ねると2つを入れ替える
   - 14 慣性スクロール：はみ出した横並び（上のメニュー・ボードの列など）はマウスでつかんで、はじくと滑る
   メニュー
   - 01 ハンバーガー：ui-sidebar.js（狭い画面ではプッシュメニュー）
   - 03 メガメニュー・14 ドリルダウン：広い画面でサイドバーの「学習」にカーソルを合わせると、デッキの一覧を大きく出す。
       子デッキのあるデッキは押すと下の階層が横から出る
   - 10 ラジアルメニュー：ホームのペットを右クリック／長押しすると、まわりに円形にボタンが出る
   - 11 ケバブメニュー・04 ドロップダウン：デッキの「⋮」とメニューのふわっと出る動き（index.html）
   いちばん最後（ui-motion.js の後）に読み込む
   ============================================================ */
"use strict";
(function(){
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = [];
const fixed = (el, x, y) => { el.style.left = x + "px"; el.style.top = y + "px"; };

/* ================= 07 ファイルドロップ ================= */
const cover = h("div", { class: "fdrop" }, h("div", { class: "fdrop-box" }, h("div", { class: "fdrop-ic" }, ICO("inbox", 54)), h("b", {}, "ここに離して取り込む"), h("small", {}, "Anki（.apkg / .colpkg）・CSV / TSV / テキスト・Kioku のバックアップ（.json）")));
document.body.append(cover);
let dragDepth = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes("Files");
window.addEventListener("dragenter", e => { if (!hasFiles(e)) return; dragDepth++; cover.classList.add("on"); });
window.addEventListener("dragleave", e => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) cover.classList.remove("on"); });
window.addEventListener("dragover", e => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener("drop", e => {
  if (!hasFiles(e)) return; e.preventDefault(); dragDepth = 0; cover.classList.remove("on");
  const f = e.dataTransfer.files[0]; if (!f) return;
  const ext = (f.name.split(".").pop() || "").toLowerCase();
  if (ext === "apkg" || ext === "colpkg"){
    const orig = readFileBlob; readFileBlob = () => { readFileBlob = orig; return Promise.resolve(f); };
    importApkgDialog();
  } else if (ext === "json"){
    const fr = new FileReader(); fr.onload = () => { const orig = readFileText; readFileText = () => { readFileText = orig; return Promise.resolve({ name: f.name, text: fr.result }); }; importBackup(); }; fr.readAsText(f);
  } else if (["csv", "tsv", "txt"].includes(ext)){
    const fr = new FileReader(); fr.onload = () => { importCSV(); setTimeout(() => { const ta = document.querySelector(".modal textarea"); if (ta){ ta.value = fr.result; ta.dispatchEvent(new Event("input")); } }, 60); }; fr.readAsText(f);
  } else toast("取り込めるのは .apkg / .colpkg / .csv / .tsv / .txt / .json です");
});
css.push(`
.fdrop{position:fixed;inset:0;z-index:300;display:grid;place-items:center;background:color-mix(in srgb,var(--accent) 16%,rgba(0,0,0,.35));backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .15s}
.fdrop.on{opacity:1}
.fdrop-box{display:flex;flex-direction:column;align-items:center;gap:6px;padding:34px 48px;border:3px dashed #fff;border-radius:22px;color:#fff;text-align:center;transform:scale(.94);transition:transform .2s cubic-bezier(.3,1.4,.5,1)}
.fdrop.on .fdrop-box{transform:none}
.fdrop-ic{font-size:2.6rem}.fdrop-box b{font-size:1.3rem}.fdrop-box small{opacity:.9}`);

/* ================= 共通：つかんで運ぶゴースト ================= */
function startGhost(e, html, badge){
  const g = h("div", { class: "dg-ghost" }); g.innerHTML = html; if (badge) g.append(h("span", { class: "dg-badge" }, String(badge)));
  document.body.append(g); fixed(g, e.clientX + 12, e.clientY + 8); return g;
}
css.push(`
.dg-ghost{position:fixed;z-index:250;pointer-events:none;max-width:280px;padding:8px 12px;border-radius:10px;background:var(--surface);border:1px solid var(--line);box-shadow:0 14px 30px rgba(0,0,0,.25);font-size:.85rem;transform:rotate(-2deg) scale(1.03);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dg-ghost.stack{box-shadow:0 14px 30px rgba(0,0,0,.25),6px 6px 0 -1px var(--surface),6px 6px 0 0 var(--line),12px 12px 0 -1px var(--surface),12px 12px 0 0 var(--line)}
.dg-ghost.back{transition:left .28s cubic-bezier(.3,1.5,.5,1),top .28s cubic-bezier(.3,1.5,.5,1),opacity .28s;opacity:0}
.dg-badge{position:absolute;top:-9px;right:-9px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--again);color:#fff;font-size:.75rem;font-weight:700;display:grid;place-items:center}`);
function backTo(g, x, y){ g.classList.add("back"); fixed(g, x, y); setTimeout(() => g.remove(), 300); }
/** 少し動いたらドラッグ開始。onStart(e) が false を返したら何もしない */
function dragAfter(e0, { onStart, onMove, onEnd, threshold = 8 }){
  let on = false;
  const move = e => {
    if (!on){ if (Math.hypot(e.clientX - e0.clientX, e.clientY - e0.clientY) < threshold) return; on = onStart(e) !== false; if (!on){ cleanup(); return; } document.body.classList.add("nosel"); try { getSelection().removeAllRanges(); } catch(_){} }
    e.preventDefault(); onMove(e);
  };
  const up = e => { cleanup(); if (on) onEnd(e); };
  const cleanup = () => { document.body.classList.remove("nosel"); document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up); };
  document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
}

/* ================= 15 グループ化：デッキを重ねてサブデッキに ================= */
/* 12/9：スマホでスクロールしただけで「公衆衛生」などが別のデッキの中に入ってしまっていた。
   → 指（スマホ）ではつかんで動かさない（⋮ →「ほかのデッキの中へ移動…」で移す）。
     マウスでも長押し（0.5秒）してからでないと動かない・離したら確認する・移したあとも「元に戻す」で戻せる */
function renameTree(oldName, newName){ const now = Date.now(); for (const x of Object.values(S.decks)) if (x.name === oldName || x.name.startsWith(oldName + "::")){ x.name = newName + x.name.slice(oldName.length); x.mod = now; } }
/** ⋮ メニューから：移動先を選んで移す（スマホではこちらだけ。つかんで動かすのは PC のマウスだけ） */
async function moveDeckDialog(d){
  const sub = subtreeIds(d.id);
  const sel = h("select", { style: "width:100%" }, h("option", { value: "" }, "（いちばん上の階層）"),
    sortedDecks().filter(x => !sub.has(x.id) && x.name !== parentName(d.name)).map(x => h("option", { value: x.id }, x.name.replace(/::/g, " › "))));
  const ok = await modal({ title: `「${leafName(d.name)}」を移動`, body: h("div", {}, h("p", { class: "small muted" }, "今の場所：" + d.name.replace(/::/g, " › ")), h("label", { class: "lbl" }, "移動先"), sel),
    buttons: [{ label: "キャンセル", value: false }, { label: "移動する", primary: true, value: true }] });
  if (!ok) return;
  if (!sel.value && !parentName(d.name)) return;
  moveDeckInto(d, sel.value ? S.decks[sel.value] : null, true);
}
window.moveDeckDialog = moveDeckDialog;
async function moveDeckInto(d, parent, confirmed){ // parent: null ならいちばん上へ
  const old = d.name, nn = (parent ? parent.name + "::" : "") + leafName(old);
  if (nn === old) return;
  if (parent && (parent.name === old || parent.name.startsWith(old + "::"))){ toast("自分の中には入れられません"); return; }
  if (deckByName(nn)){ toast(`「${nn}」はもうあります`); return; }
  const ok = confirmed || await confirmDlg(parent ? `「${leafName(old)}」を「${leafName(parent.name)}」の中に移しますか？（${old.replace(/::/g, " › ")} → ${nn.replace(/::/g, " › ")}）` : `「${leafName(old)}」をいちばん上の階層に出しますか？`, "移す");
  if (!ok) return;
  const did = d.id;
  renameTree(old, nn);
  if (parent) parent.collapsed = false;
  markDirty(); route(true);
  undoToast(parent ? `「${leafName(old)}」を「${leafName(parent.name)}」の中に移しました` : `「${leafName(old)}」をいちばん上に出しました`, () => {
    const cur = S.decks[did]; if (!cur) return;
    if (deckByName(old)){ toast(`「${old}」がもうあるので戻せません`); return; }
    renameTree(cur.name, old); const p = parentName(old); if (p) ensureDeck(p); markDirty(); route(true); toast("元に戻しました");
  });
}
function undoToast(msg, undo){
  document.querySelectorAll(".utoast").forEach(x => x.remove());
  const t = h("div", { class: "utoast" }, h("span", {}, msg), h("button", { onclick: () => { t.remove(); undo(); } }, "元に戻す"));
  document.body.append(t); setTimeout(() => { t.style.opacity = "0"; setTimeout(() => t.remove(), 300); }, 8000);
}
let deckArmed = false;
document.addEventListener("pointerdown", e => {
  if (typeof currentView === "undefined" || currentView !== "decks" || e.button !== 0) return;
  // スマホ・タブレット（指・ペン）では、つかんで動かす移動はしない（スクロールのつもりで動いてしまうため）。⋮ →「ほかのデッキの中へ移動…」を使う
  if (e.pointerType && e.pointerType !== "mouse") return;
  const tr = e.target.closest("table.decks tr[data-did]"); if (!tr || e.target.closest("button,input,.tog")) return;
  const d = S.decks[tr.dataset.did]; if (!d) return;
  const x0 = e.clientX, y0 = e.clientY;
  tr.classList.add("dg-press");
  const early = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) stopPress(); };
  const stopPress = () => { clearTimeout(hold); tr.classList.remove("dg-press"); document.removeEventListener("pointermove", early); document.removeEventListener("pointerup", stopPress); document.removeEventListener("pointercancel", stopPress); };
  document.addEventListener("pointermove", early); document.addEventListener("pointerup", stopPress); document.addEventListener("pointercancel", stopPress);
  const hold = setTimeout(() => { stopPress(); deckArmed = true; tr.classList.add("dg-armed"); try { navigator.vibrate && navigator.vibrate(12); } catch(_){} startDeckDrag(e, tr, d); }, 500);
});
function startDeckDrag(e, tr, d){
  let g, top, over = null, sv = 0, timer = null, lastEv = null;
  const hit = ev => {
    const el = document.elementFromPoint(ev.clientX, ev.clientY);
    const row = el && el.closest("table.decks tr[data-did]");
    const onTop = el && el.closest(".dg-top");
    const target = onTop ? "top" : row && row !== tr ? row : null;
    if (target !== over){ if (over && over !== "top") over.classList.remove("dg-into"); top.classList.toggle("hot", target === "top"); if (target && target !== "top") target.classList.add("dg-into"); over = target; }
  };
  timer = setInterval(() => { if (sv && lastEv){ window.scrollBy(0, sv); hit(lastEv); } }, 16); // 10 自動スクロール
  g = startGhost(e, ICO("folder", 15).outerHTML + " " + esc(leafName(d.name)));
  tr.classList.add("dg-src");
  top = h("div", { class: "dg-top" }, "ここに離すと、いちばん上の階層へ"); document.body.append(top);
  requestAnimationFrame(() => top.classList.add("on"));
  const end = () => { deckArmed = false; tr.classList.remove("dg-armed"); };
  dragAfter(e, {
    threshold: 0,
    onStart: () => {},
    onMove: ev => {
      lastEv = ev; fixed(g, ev.clientX + 12, ev.clientY + 8);
      sv = ev.clientY < 90 && ev.clientY > 60 ? -12 : ev.clientY > window.innerHeight - 50 ? 12 : 0;
      hit(ev);
    },
    onEnd: () => {
      end(); clearInterval(timer);
      tr.classList.remove("dg-src"); top.remove();
      if (over && over !== "top") over.classList.remove("dg-into");
      const r = tr.getBoundingClientRect();
      if (over === "top"){ g.remove(); if (parentName(d.name)) moveDeckInto(d, null); return; }
      if (over){ g.remove(); moveDeckInto(d, S.decks[over.dataset.did]); return; }
      backTo(g, r.left + 20, r.top + 6);
    }
  });
  // 長押ししたまま離したとき（動かさなかった）も片付ける
  const quit = () => { document.removeEventListener("pointerup", quit); if (!lastEv){ end(); clearInterval(timer); tr.classList.remove("dg-src"); top.remove(); g.remove(); } };
  document.addEventListener("pointerup", quit);
}
css.push(`
table.decks tr.dg-press td{transition:background .5s}
table.decks tr.dg-press td{background:color-mix(in srgb,var(--accent) 6%,transparent)}
table.decks tr.dg-armed td{background:color-mix(in srgb,var(--accent) 12%,transparent)!important}
.utoast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:210;display:flex;align-items:center;gap:12px;background:var(--ink);color:var(--surface);padding:9px 10px 9px 16px;border-radius:10px;font-size:.88rem;box-shadow:var(--shadow);transition:opacity .3s;max-width:calc(100vw - 24px)}
.utoast button{border:0;border-radius:7px;padding:5px 10px;background:var(--surface);color:var(--ink);font-weight:700;cursor:pointer;white-space:nowrap}`);
css.push(`
table.decks{user-select:none;-webkit-user-select:none}
body.nosel,body.nosel *{user-select:none!important;-webkit-user-select:none!important}
table.decks tr[data-did] .dname{cursor:grab}
table.decks tr.dg-src{opacity:.35}
table.decks tr.dg-into td{background:color-mix(in srgb,var(--accent) 14%,transparent)!important}
table.decks tr.dg-into td:first-child{box-shadow:inset 4px 0 0 var(--accent)}
.dg-top{position:fixed;left:50%;top:10px;transform:translate(-50%,-70px);z-index:240;padding:10px 22px;border-radius:12px;border:2px dashed var(--accent);background:var(--surface);font-size:.9rem;font-weight:700;color:var(--accent);transition:transform .2s cubic-bezier(.3,1.4,.5,1),background .12s}
.dg-top.on{transform:translate(-50%,0)}
.dg-top.hot{background:color-mix(in srgb,var(--accent) 18%,var(--surface))}`);

/* ================= 閲覧：範囲選択・まとめて運ぶ・ドロップゾーン・リサイズ ================= */
let lastClicked = null;
function browseSync(){ // チェックボックスを browseState.sel に合わせる（draw をやり直さずに見た目だけ）
  document.querySelectorAll(".btable tr[data-cid]").forEach(tr => { const on = browseState.sel.has(tr.dataset.cid); const cb = tr.querySelector("input[type=checkbox]"); if (cb) cb.checked = on; tr.classList.toggle("rsel", on); });
}
const redrawBrowse = () => { if (currentView === "browse") route(true); };
// Shift+クリックで範囲選択
document.addEventListener("click", e => {
  if (currentView !== "browse") return;
  const cb = e.target.closest(".btable input[type=checkbox]"); if (!cb) return;
  const tr = cb.closest("tr[data-cid]"); if (!tr) return;
  if (e.shiftKey && lastClicked){
    const rows = [...document.querySelectorAll(".btable tr[data-cid]")].map(r => r.dataset.cid);
    const a = rows.indexOf(lastClicked), b = rows.indexOf(tr.dataset.cid);
    if (a >= 0 && b >= 0){ for (let i = Math.min(a, b); i <= Math.max(a, b); i++) browseState.sel.add(rows[i]); setTimeout(redrawBrowse, 0); }
  }
  lastClicked = tr.dataset.cid;
}, true);
document.addEventListener("pointerdown", e => {
  if (typeof currentView === "undefined" || currentView !== "browse" || e.button !== 0) return;
  const td = e.target.closest(".btable tbody td"); if (!td) return;
  const tr = td.closest("tr[data-cid]"); const wrap = td.closest(".bwrap");
  // 12 範囲選択：チェックの列（いちばん左）から
  if (td.cellIndex === 0 && !e.target.matches("input")){
    e.preventDefault(); document.body.classList.add("nosel");
    const wr = wrap.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY + wrap.scrollTop;
    const band = h("div", { class: "rs-band" }); wrap.append(band);
    const base = new Set(browseState.sel), rows = [...wrap.querySelectorAll("tr[data-cid]")];
    let sv = 0; const timer = setInterval(() => { if (sv){ wrap.scrollTop += sv; upd(lastE); } }, 16); let lastE = e;
    const upd = ev => {
      lastE = ev;
      const y1 = ev.clientY + wrap.scrollTop, top = Math.min(y0, y1), bot = Math.max(y0, y1);
      const left = Math.min(x0, ev.clientX) - wr.left, w = Math.abs(ev.clientX - x0);
      Object.assign(band.style, { left: left + "px", top: (top - wr.top) + "px", width: Math.max(2, w) + "px", height: (bot - top) + "px" });
      browseState.sel = new Set(base);
      for (const r of rows){ const rb = r.getBoundingClientRect(), rt = rb.top + wrap.scrollTop, rbtm = rb.bottom + wrap.scrollTop; if (rbtm > top && rt < bot) browseState.sel.add(r.dataset.cid); }
      sv = ev.clientY < wr.top + 30 ? -10 : ev.clientY > wr.bottom - 30 ? 10 : 0; // 10 自動スクロール
      browseSync();
    };
    const move = ev => { ev.preventDefault(); upd(ev); };
    const up = () => { document.body.classList.remove("nosel"); document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); clearInterval(timer); band.remove(); redrawBrowse(); };
    document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", up);
    return;
  }
  // 09 選んだカードをまとめて運ぶ
  if (!tr || !browseState.sel.has(tr.dataset.cid) || e.target.closest("input,button,a")) return;
  const n = browseState.sel.size;
  let g, tray, over = null;
  dragAfter(e, {
    onStart: ev => {
      const first = S.cards[tr.dataset.cid], note = first && S.notes[first.nid];
      g = startGhost(ev, ICO("cards", 15).outerHTML + " " + esc(note ? sortField(note).slice(0, 26) : "カード"), n); if (n > 1) g.classList.add("stack");
      document.querySelectorAll(".btable tr.rsel, .btable tr[data-cid]").forEach(r => { if (browseState.sel.has(r.dataset.cid)) r.classList.add("dg-src"); });
      tray = h("div", { class: "dz-tray" },
        h("div", { class: "dz", "data-act": "deck" }, ICO("folder", 24), h("b", {}, "デッキへ移す")),
        h("div", { class: "dz", "data-act": "susp" }, ICO("pause", 24), h("b", {}, "一時停止／再開")),
        h("div", { class: "dz", "data-act": "flag" }, ICO("flag", 24), h("b", {}, "フラグ（赤）")),
        h("div", { class: "dz danger", "data-act": "del" }, ICO("trash", 24), h("b", {}, "削除")));
      document.body.append(tray); requestAnimationFrame(() => tray.classList.add("on"));
    },
    onMove: ev => {
      fixed(g, ev.clientX + 12, ev.clientY + 8);
      const el = document.elementFromPoint(ev.clientX, ev.clientY), z = el && el.closest(".dz");
      if (z !== over){ over && over.classList.remove("hot"); z && z.classList.add("hot"); over = z; }
    },
    onEnd: () => {
      document.querySelectorAll(".btable tr.dg-src").forEach(r => r.classList.remove("dg-src"));
      tray.classList.remove("on"); setTimeout(() => tray.remove(), 200);
      if (!over){ const r = tr.getBoundingClientRect(); backTo(g, r.left + 20, r.top + 4); return; }
      g.remove();
      const act = over.dataset.act, cs = [...browseState.sel].map(id => S.cards[id]).filter(Boolean);
      const clickBtn = label => { const b = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === label); if (b) b.click(); };
      if (act === "deck") clickBtn("デッキ変更");
      else if (act === "del") clickBtn("削除");
      else if (act === "susp"){ const anyActive = cs.some(c => c.queue !== -1); cs.forEach(c => setSuspended(c, anyActive)); markDirty(); redrawBrowse(); toast(`${cs.length}枚を${anyActive ? "一時停止" : "再開"}しました`); }
      else if (act === "flag"){ const allRed = cs.every(c => c.flag === 1); cs.forEach(c => { c.flag = allRed ? 0 : 1; c.mod = Date.now(); }); markDirty(); redrawBrowse(); toast(allRed ? "フラグを外しました" : `${cs.length}枚に赤のフラグを付けました`); }
    }
  });
});
css.push(`
.btable td:first-child{cursor:crosshair}
.btable tr.rsel td{background:color-mix(in srgb,var(--accent) 9%,transparent)}
.btable tr[data-cid].rsel td:not(:first-child){cursor:grab}
.btable tr.dg-src{opacity:.4}
.bwrap{position:relative}
.rs-band{position:absolute;z-index:5;border:1.5px solid var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent);border-radius:4px;pointer-events:none}
.dz-tray{position:fixed;left:50%;bottom:18px;z-index:240;display:flex;gap:10px;transform:translate(-50%,120px);transition:transform .22s cubic-bezier(.3,1.4,.5,1)}
.dz-tray.on{transform:translate(-50%,0)}
.dz{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:96px;padding:12px 14px;border-radius:14px;border:2px dashed var(--line);background:var(--surface);box-shadow:0 8px 20px rgba(0,0,0,.15);color:var(--ink2);transition:transform .12s,background .12s,border-color .12s}
.dz b{font-size:.75rem}
.dz.hot{transform:scale(1.08);border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,var(--surface))}
.dz.danger.hot{border-color:var(--again);background:color-mix(in srgb,var(--again) 16%,var(--surface))}
@media (max-width:640px){.dz{min-width:70px;padding:10px 8px}}`);
// 11 リサイズハンドル（広い画面で編集を開いているとき）
function addSplit(){
  const grid = document.querySelector(".browse-grid"); if (!grid) return;
  const on = grid.classList.contains("has-ed") && window.innerWidth >= 900;
  let hd = grid.querySelector(":scope > .rz-handle");
  if (!on){ hd && hd.remove(); grid.style.gridTemplateColumns = ""; return; }
  const f = Math.max(.3, Math.min(.75, S.conf.browseSplit || .56));
  grid.style.gridTemplateColumns = `${f}fr ${1 - f}fr`;
  const place = () => { const r = grid.getBoundingClientRect(), a = grid.children[0].getBoundingClientRect(); hd.style.left = (a.right - r.left + 7 - 6) + "px"; };
  if (hd){ place(); return; }
  hd = h("div", { class: "rz-handle", title: "ドラッグで幅を変える" }, h("i", {}), h("span", { class: "rz-tip" }));
  grid.append(hd);
  place();
  hd.addEventListener("pointerdown", e => {
    e.preventDefault(); hd.setPointerCapture(e.pointerId); hd.classList.add("on");
    const r = grid.getBoundingClientRect();
    const move = ev => { const fr = Math.max(.3, Math.min(.75, (ev.clientX - r.left) / r.width)); S.conf.browseSplit = fr; grid.style.gridTemplateColumns = `${fr}fr ${1 - fr}fr`; place(); hd.querySelector(".rz-tip").textContent = `${Math.round(fr * 100)}% : ${Math.round((1 - fr) * 100)}%`; };
    const up = () => { hd.removeEventListener("pointermove", move); hd.removeEventListener("pointerup", up); hd.classList.remove("on"); markDirty(); };
    hd.addEventListener("pointermove", move); hd.addEventListener("pointerup", up);
  });
}
new MutationObserver(() => { if (typeof currentView !== "undefined" && currentView === "browse"){ addSplit(); browseSync(); } }).observe(document.getElementById("view"), { childList: true, subtree: true });
window.addEventListener("resize", addSplit);
css.push(`
.browse-grid{position:relative}
.rz-handle{position:absolute;top:0;bottom:0;width:12px;cursor:col-resize;z-index:3;display:flex;align-items:center;justify-content:center;touch-action:none}
.rz-handle i{width:4px;height:48px;border-radius:2px;background:var(--line);transition:background .12s,height .12s}
.rz-handle:hover i,.rz-handle.on i{background:var(--accent);height:72px}
.rz-tip{display:none;position:absolute;top:8px;background:var(--ink);color:var(--surface);font-size:.72rem;padding:2px 7px;border-radius:5px;white-space:nowrap}
.rz-handle.on .rz-tip{display:block}`);

/* ================= 科の順番ボード（カンバン・入れ替え・挿入位置の線） ================= */
if (window.Flow){
  Flow.board = function(){
    const cols = [["todo", "未着手"], ["kj", "記述中"], ["qb", "QBへ"], ["done", "完了"]];
    const body = h("div", {});
    const draw = () => {
      Flow.refresh(); const list = Flow.subjects();
      body.innerHTML = "";
      body.append(h("p", { class: "muted small", style: "margin:0 0 8px" }, "未着手・記述中のカードはドラッグで順番を変えられます（上ほど先にやる）。カードの真ん中に重ねると2つを入れ替え、未着手から「記述中」へ運ぶと次にやる科になります。実習中の科と期限つきの重点は自動でいちばん上です。"));
      const board = h("div", { class: "kb" });
      for (const [st, name] of cols){
        const items = list.filter(o => o.stage === st);
        const col = h("div", { class: "kb-col", "data-st": st }, h("div", { class: "kb-hd" }, name, h("span", {}, String(items.length))));
        const box = h("div", { class: "kb-list" });
        const pinned = new Set([...(Flow.activeRot()?.subjects || []), ...((pl().settings.focus && pl().settings.focus.until >= plToday()) ? pl().settings.focus.subjects : [])]);
        for (const o of items){
          const pin = pinned.has(o.sub);
          const card = h("div", { class: "kb-card" + ((st === "todo" || st === "kj") && !pin ? " mv" : "") + (pin ? " pin" : ""), "data-sub": o.sub, title: pin ? "実習中か期限つきの重点なので、いちばん上に固定" : "" },
            h("b", {}, pin ? ICO("pin", 13) : "", " ", o.sub), h("div", { class: "kb-bar" }, h("i", { style: `width:${o.tot ? o.started / o.tot * 100 : 0}%` })),
            h("small", {}, `記述 ${o.started}/${o.tot}` + (o.ch ? `・QB ${o.qbDone}/${o.qbTot}` : "")));
          box.append(card);
        }
        col.append(box); board.append(col);
      }
      body.append(board);
      flick(board);
    };
    const save = order => { const s = pl().settings; s.subOrder = order; markDirty(); };
    body.addEventListener("pointerdown", e => {
      const card = e.target.closest(".kb-card.mv"); if (!card || e.button !== 0) return;
      const r0 = card.getBoundingClientRect();
      let g, ph, line, target = null, mode = null;
      dragAfter(e, {
        onStart: ev => {
          g = card.cloneNode(true); g.classList.add("kb-ghost"); Object.assign(g.style, { width: r0.width + "px" }); document.body.append(g); fixed(g, r0.left, r0.top);
          card.classList.add("kb-ph"); // 03 プレースホルダー
          line = h("div", { class: "kb-line" }); document.body.append(line);
        },
        onMove: ev => {
          fixed(g, ev.clientX - (e.clientX - r0.left), ev.clientY - (e.clientY - r0.top));
          document.querySelectorAll(".kb-card.swap").forEach(c => c.classList.remove("swap"));
          document.querySelectorAll(".kb-col.hot").forEach(c => c.classList.remove("hot"));
          line.style.display = "none"; target = null; mode = null;
          const el = document.elementFromPoint(ev.clientX, ev.clientY); const col = el && el.closest(".kb-col");
          if (!col || !["todo", "kj"].includes(col.dataset.st)) return;
          col.classList.add("hot");
          const cards = [...col.querySelectorAll(".kb-card")].filter(c => c !== card);
          for (const c of cards){
            const b = c.getBoundingClientRect();
            if (ev.clientY >= b.top && ev.clientY <= b.bottom){
              const rel = (ev.clientY - b.top) / b.height;
              if (rel > .3 && rel < .7){ c.classList.add("swap"); target = c; mode = "swap"; return; } // 16 入れ替え
              target = rel <= .3 ? c : cards[cards.indexOf(c) + 1] || null; mode = "before"; break;
            }
            if (ev.clientY < b.top){ target = c; mode = "before"; break; }
          }
          if (!mode){ mode = "end"; target = col; }
          // 04 挿入位置の線
          const lb = col.querySelector(".kb-list").getBoundingClientRect();
          const y = mode === "before" && target ? target.getBoundingClientRect().top - 5 : (cards.length ? cards.at(-1).getBoundingClientRect().bottom + 3 : lb.top + 6);
          Object.assign(line.style, { display: "block", left: lb.left + "px", top: y + "px", width: lb.width + "px" });
          line._col = col;
        },
        onEnd: () => {
          line.remove(); card.classList.remove("kb-ph");
          document.querySelectorAll(".kb-card.swap,.kb-col.hot").forEach(c => c.classList.remove("swap", "hot"));
          if (!mode){ g.classList.add("back"); fixed(g, r0.left, r0.top); setTimeout(() => g.remove(), 300); return; }
          g.remove();
          // いまの並び（未着手・記述中）を作り直す
          const sub = card.dataset.sub;
          const order = Flow.subjects().filter(o => o.stage === "todo" || o.stage === "kj").map(o => o.sub);
          const from = order.indexOf(sub);
          if (mode === "swap"){ const j = order.indexOf(target.dataset.sub); [order[from], order[j]] = [order[j], order[from]]; toast(`${sub} と ${target.dataset.sub} を入れ替えました`); }
          else {
            order.splice(from, 1);
            if (mode === "before" && target) order.splice(order.indexOf(target.dataset.sub), 0, sub);
            else { // 列の最後
              const colSt = line._col.dataset.st; const last = [...line._col.querySelectorAll(".kb-card")].filter(c => c !== card).at(-1);
              if (last) order.splice(order.indexOf(last.dataset.sub) + 1, 0, sub); else if (colSt === "kj") order.unshift(sub); else order.push(sub);
            }
            if (line._col.dataset.st === "kj" && Flow.subjects().find(o => o.sub === sub)?.stage === "todo") toast(`${sub} を次にやる科にしました`);
          }
          save(order); draw();
          if (currentView === "today") setTimeout(() => route(true), 0);
        }
      });
    });
    draw();
    modal({ title: "科の順番ボード", wide: true, body, buttons: [{ label: "順番をリセット", onClick: () => { const s = pl().settings; delete s.subOrder; markDirty(); draw(); return false; } }, { label: "閉じる", primary: true, value: true }] }).then(() => { if (currentView === "today") route(true); });
  };
}
css.push(`
.kb{display:grid;grid-template-columns:repeat(4,minmax(150px,1fr));gap:10px;overflow-x:auto;padding-bottom:6px}
.kb-col{background:var(--surface2);border-radius:12px;padding:8px;min-height:120px;transition:background .12s,box-shadow .12s}
.kb-col.hot{box-shadow:inset 0 0 0 2px var(--accent)}
.kb-hd{display:flex;justify-content:space-between;font-weight:700;font-size:.85rem;margin:2px 4px 8px}
.kb-hd span{color:var(--ink2);font-weight:400}
.kb-list{display:flex;flex-direction:column;gap:6px;max-height:52vh;overflow:auto}
.kb-card{background:var(--surface);border:1px solid var(--line);border-radius:9px;padding:7px 9px;font-size:.82rem;user-select:none}
.kb-card.mv{cursor:grab;touch-action:none}
.kb-card small{color:var(--ink2);font-size:.72rem}
.kb-bar{height:4px;border-radius:2px;background:var(--line);margin:4px 0 2px;overflow:hidden}.kb-bar i{display:block;height:100%;background:var(--rev)}
.kb-card.kb-ph{opacity:.35;border-style:dashed}
.kb-card.pin{border-color:color-mix(in srgb,var(--accent) 40%,var(--line))}
.kb-card.swap{outline:2px solid #e08a1e;outline-offset:2px;background:color-mix(in srgb,#e08a1e 14%,var(--surface))}
.kb-ghost{position:fixed;z-index:400;pointer-events:none;transform:rotate(-2deg) scale(1.05);box-shadow:0 14px 30px rgba(0,0,0,.25)}
.kb-ghost.back{transition:left .28s cubic-bezier(.3,1.5,.5,1),top .28s cubic-bezier(.3,1.5,.5,1)}
.kb-line{display:none;position:fixed;z-index:399;height:3px;border-radius:2px;background:var(--accent);pointer-events:none}`);

/* ================= 14 慣性スクロール（マウスでつかんで横に送る） ================= */
function flick(el){
  if (!el || el._flick) return; el._flick = true;
  el.addEventListener("pointerdown", e => {
    if (e.pointerType !== "mouse" || e.button !== 0 || el.scrollWidth <= el.clientWidth + 4 || e.target.closest(".kb-card.mv,input,select,textarea")) return;
    let lastX = e.clientX, lastT = performance.now(), v = 0, moved = false;
    const move = ev => { const dx = ev.clientX - lastX, now = performance.now(); if (Math.abs(ev.clientX - e.clientX) > 4) moved = true; el.scrollLeft -= dx; v = dx / Math.max(1, now - lastT); lastX = ev.clientX; lastT = now; };
    const up = () => {
      document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up);
      if (moved){ el.addEventListener("click", ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true }); }
      let vel = v * 16; const step = () => { if (Math.abs(vel) < .4 || reduce) return; el.scrollLeft -= vel; vel *= .93; requestAnimationFrame(step); }; requestAnimationFrame(step);
    };
    document.addEventListener("pointermove", move); document.addEventListener("pointerup", up);
  });
}
flick(document.getElementById("nav"));

/* 01・02 ハンバーガー：ui-sidebar.js（左のサイドバー・狭い画面ではプッシュメニュー）に置きかえた */

/* ================= 03・14 メガメニュー＋ドリルダウン（広い画面の「デッキ」） ================= */
// サイドバーは描き直されるので、そのつど「学習」のボタンを探す
const deckBtnNow = () => document.querySelector('.side [data-id="decks"]') || document.querySelector('#nav button[data-go="decks"]');
const mega = h("div", { class: "mega" });
document.body.append(mega);
let megaT = null, stack = [];
function megaDraw(){
  const idx = buildIndex();
  const pid = stack.at(-1) || null;
  const items = pid ? childrenOf(pid) : visibleRootDecks();
  const pane = h("div", { class: "mega-pane" + (stack.length ? " in" : "") });
  const head = h("div", { class: "mega-hd" },
    stack.length ? h("button", { class: "btn sm", onclick: () => { stack.pop(); megaDraw(); } }, "‹ 戻る") : null,
    h("b", {}, pid ? leafName(S.decks[pid].name) : "デッキ"), h("div", { class: "spacer" }),
    pid ? h("button", { class: "btn sm primary", onclick: () => { closeMega(); routeParams.did = pid; go("study"); } }, "この中を学習 →") : null);
  const grid = h("div", { class: "mega-grid" });
  for (const d of items){
    const c = deckCounts(d.id, idx), kids = childrenOf(d.id).length;
    grid.append(h("button", { class: "mega-item", onclick: () => { if (kids){ stack.push(d.id); megaDraw(); } else { closeMega(); routeParams.did = d.id; go("study"); } } },
      h("b", {}, leafName(d.name), kids ? h("span", { class: "mega-more" }, "›") : null),
      h("small", {}, h("span", { style: "color:var(--new)" }, `新規${c.n}`), " ", h("span", { style: "color:var(--learn)" }, `学習中${c.l}`), " ", h("span", { style: "color:var(--rev)" }, `復習${c.r}`))));
  }
  if (!items.length) grid.append(h("p", { class: "muted small" }, "デッキがありません"));
  pane.append(head, grid);
  mega.innerHTML = ""; mega.append(pane);
}
function openMega(){
  const deckBtn = deckBtnNow();
  if (window.innerWidth < 900 || !deckBtn || document.querySelector(".side .side-edit.on")) return;
  clearTimeout(megaT); if (mega.classList.contains("on")) return;
  stack = []; megaDraw();
  const r = deckBtn.getBoundingClientRect();
  if (deckBtn.closest(".side")){ mega.style.top = Math.max(8, r.top - 10) + "px"; mega.style.left = (r.right + 10) + "px"; } // サイドバーの右に出す
  else { mega.style.top = (r.bottom + 6) + "px"; mega.style.left = Math.max(12, r.left - 40) + "px"; }
  mega.classList.add("on");
}
function closeMega(){ clearTimeout(megaT); mega.classList.remove("on"); }
document.addEventListener("mouseover", e => { const b = deckBtnNow(); if (b && b.contains(e.target) && !(e.relatedTarget && b.contains(e.relatedTarget))){ clearTimeout(megaT); megaT = setTimeout(openMega, 220); } });
document.addEventListener("mouseout", e => { const b = deckBtnNow(); if (b && b.contains(e.target) && !(e.relatedTarget && b.contains(e.relatedTarget))){ clearTimeout(megaT); megaT = setTimeout(closeMega, 260); } });
mega.addEventListener("mouseenter", () => clearTimeout(megaT));
mega.addEventListener("mouseleave", () => { megaT = setTimeout(closeMega, 260); });
document.addEventListener("click", e => { const b = deckBtnNow(); if (b && b.contains(e.target)) closeMega(); });
window.addEventListener("hashchange", closeMega);
css.push(`
.mega{position:fixed;z-index:30;width:min(760px,calc(100vw - 24px));max-height:70vh;overflow:hidden;background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.18);opacity:0;transform:translateY(-8px);pointer-events:none;transition:opacity .16s,transform .2s cubic-bezier(.3,1.3,.5,1)}
.mega.on{opacity:1;transform:none;pointer-events:auto}
.mega-pane{padding:14px;max-height:70vh;overflow:auto}
.mega-pane.in{animation:drillIn .22s cubic-bezier(.3,1.1,.5,1)}
@keyframes drillIn{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}
.mega-hd{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.mega-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}
.mega-item{display:flex;flex-direction:column;gap:2px;text-align:left;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface2);cursor:pointer;transition:transform .12s,border-color .12s}
.mega-item:hover{transform:translateY(-2px);border-color:var(--accent)}
.mega-item b{display:flex;justify-content:space-between;font-size:.9rem}
.mega-more{color:var(--ink2)}
.mega-item small{font-size:.72rem}`);

/* ================= 10 ラジアルメニュー（ペット） ================= */
function radial(x, y){
  document.querySelectorAll(".radial").forEach(r => r.remove());
  const acts = [
    ["hand", "なでる", () => { const v = Game._home; if (v && v.cv) v.cv.click(); }],
    ["cookie", "おやつ", () => { const b = [...document.querySelectorAll(".gbtns button")].find(x => x.textContent.includes("おやつ")); b && b.click(); }],
    ["compass", "おでかけ", () => Game.openTrip && Game.openTrip()],
    ["trophy", "やりこみ", () => Game.yarikomi && Game.yarikomi()],
    ["shop", "ショップ", () => { const b = [...document.querySelectorAll(".gbtns button")].find(x => x.textContent.includes("ショップ")); b && b.click(); }],
    ["star", "じっせき", () => { const b = [...document.querySelectorAll(".gbtns button")].find(x => x.textContent.includes("じっせき")); b && b.click(); }]
  ];
  const R = 74, wrap = h("div", { class: "radial", style: `left:${x}px;top:${y}px` });
  const close = () => { wrap.classList.remove("on"); setTimeout(() => wrap.remove(), 180); document.removeEventListener("pointerdown", off, true); };
  const off = e => { if (!wrap.contains(e.target)) close(); };
  acts.forEach(([ic, nm, run], i) => {
    const a = -Math.PI / 2 + i * 2 * Math.PI / acts.length;
    wrap.append(h("button", { class: "rd-btn", style: `--x:${Math.cos(a) * R}px;--y:${Math.sin(a) * R}px;--i:${i}`, title: nm, onclick: () => { close(); run(); } }, ICO(ic, 20), h("small", {}, nm)));
  });
  wrap.append(h("div", { class: "rd-hub" }));
  document.body.append(wrap); requestAnimationFrame(() => wrap.classList.add("on"));
  setTimeout(() => document.addEventListener("pointerdown", off, true), 0);
}
document.addEventListener("contextmenu", e => { const sc = e.target.closest(".gscene"); if (!sc || (currentView !== "decks" && currentView !== "pet")) return; e.preventDefault(); radial(e.clientX, e.clientY); });
let lp = null;
document.addEventListener("pointerdown", e => { const sc = e.target.closest(".gscene"); if (!sc || e.pointerType === "mouse") return; const x = e.clientX, y = e.clientY; lp = setTimeout(() => { lp = null; radial(x, y); }, 520); });
["pointerup", "pointercancel", "pointermove"].forEach(t => document.addEventListener(t, e => { if (lp && (t !== "pointermove" || Math.abs(e.movementX) + Math.abs(e.movementY) > 6)){ clearTimeout(lp); lp = null; } }));
css.push(`
.radial{position:fixed;z-index:260;width:0;height:0}
.rd-hub{position:absolute;left:-7px;top:-7px;width:14px;height:14px;border-radius:50%;background:var(--accent);transform:scale(0);transition:transform .2s}
.radial.on .rd-hub{transform:scale(1)}
.rd-btn{position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;border:0;background:var(--surface);box-shadow:0 6px 16px rgba(0,0,0,.22);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:translate(0,0) scale(.3);opacity:0;transition:transform .26s cubic-bezier(.3,1.5,.5,1),opacity .18s;transition-delay:calc(var(--i) * 22ms)}
.radial.on .rd-btn{transform:translate(var(--x),var(--y)) scale(1);opacity:1}
.rd-btn span{font-size:1.15rem;line-height:1}.rd-btn small{font-size:.58rem;margin-top:1px}
.rd-btn:hover{box-shadow:0 0 0 3px var(--accent),0 6px 16px rgba(0,0,0,.22)}`);

if (reduce) css.push(`.fullnav,.mega,.radial *,.dz-tray,.dg-top{transition:none!important;animation:none!important}`);
const st = document.createElement("style"); st.textContent = css.join("\n"); document.head.append(st);
})();
