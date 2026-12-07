/* ============================================================
   Kioku — おみやげのドット絵（10×10）
   形（GLYPH）＋色（パレット）で描く。o＝ふち、a＝本体、b＝かげ、c＝光、d＝別の色（茎・芯など）
   SOU_IMG(形, パレット, 大きさ) → <canvas>
   ============================================================ */
"use strict";
const SOU_GLYPH = {
  clover:   ["..aa..aa..", ".aaaa.aaa.", ".aacaaaaa.", "..aaaaaa..", ".aaaaaaaa.", ".aaaaaaab.", "..ab.dab..", ".....d....", "....d.....", "...d......"],
  bug:      ["...o..o...", "....oo....", "..aaoaaa..", ".aoaaoaoa.", ".aaaaoaaa.", ".aocaoaoa.", ".aaaaoaab.", "..aaaoab..", "...aaaa...", ".........."],
  flower:   ["...aa.....", ".aaaaa.aa.", ".aabaaaaa.", "..aaddaaa.", ".aaaddaa..", "aaaaaaaaa.", ".aa..aaa..", "....e.....", "...ee.....", "....e....."],
  crown:    ["..........", "a...a...a.", "aa.aaa.aa.", "aaaaaaaaa.", "aacaaaaba.", "aadaadaab.", "aaaaaaaab.", "bbbbbbbbb.", "..........", ".........."],
  mushroom: ["...aaaa...", "..aacaaa..", ".acaaacaa.", ".aaaaaaaab", "aaacaaaaab", ".bbbbbbbb.", "...dddd...", "...dddd...", "...ddde...", "....ee...."],
  acorn:    ["....e.....", "...bbbb...", "..bbbbbb..", ".bdbdbdbb.", "..aaaaaa..", "..acaaaa..", "..aaaaab..", "...aaab...", "....ab....", ".........."],
  log:      ["..........", "..........", ".bbbbbbb..", "baaaaaaadd", "bcaaaaaded", "baaaaaadad", "baaaaaaded", ".bbbbbbbdd", "..........", ".........."],
  feather:  [".......aa.", "......aca.", ".....aaa..", "....aaba..", "...aaba...", "..aaba....", ".aaba.....", ".aba......", ".d........", "d........."],
  jar:      ["...dddd...", "..dddddd..", "...bbbb...", "..aaaaaa..", ".acaaaaab.", ".aaeeeaab.", ".aaeeeaab.", ".aaaaaaab.", "..bbbbbb..", ".........."],
  horn:     [".a......a.", ".a.a..a.a.", ".aa.aa.aa.", "..aa..aa..", "...aaaa...", "....aa....", "....ab....", "....ab....", "....bb....", ".........."],
  shell:    ["....a.....", "...aaa....", "..aacaa...", "..aaaaab..", ".aabaabab.", ".aaaaaaab.", "aabaaabaab", "aaaaaaaabb", ".bbbbbbbb.", ".........."],
  star:     ["....aa....", "....aa....", "...acaa...", "aaaaaaaaaa", ".aaaaaaab.", "..aaaaab..", "..aab.ab..", ".aab...ab.", ".ab.....b.", ".........."],
  claw:     ["..aa......", ".acaa.....", ".aaaa..a..", ".aaaa.aa..", "..aaaaaa..", "...aaaab..", "...aaaab..", "....abb...", "....bb....", ".........."],
  bubble:   ["...aaaa...", "..a....a..", ".a.cc...a.", ".a.c....a.", ".a......a.", ".a......a.", "..a....a..", "...aaaa...", "......aa..", "......aa.."],
  scroll:   [".bbbbbbbb.", "baaaaaaaab", ".aeeeeaaa.", ".aaaaaaaa.", ".aeeeaeea.", ".aaaaaaaa.", ".aeeaeeea.", ".aaaaaaaa.", "baaaaaaaab", ".bbbbbbbb."],
  capsule:  ["......aaa.", ".....acaaa", "....aaaaaa", "...ddaaaa.", "..dddda...", ".ddddd....", ".dddd.....", "..dd......", "..........", ".........."],
  flask:    ["...oooo...", "....ab....", "....ab....", "...aaab...", "..aaaaab..", ".adddddab.", ".ddcddddb.", ".dddddddb.", "..bbbbbb..", ".........."],
  bone:     [".aa....aa.", "acaa..aaab", ".aaaaaaab.", "..aaaaab..", "..aaaaab..", ".aaaaaaab.", "aaab..aaab", ".bb....bb.", "..........", ".........."],
  coat:     ["..aa..aa..", ".aaaddaaa.", "aaaa..aaaa", "aaa.d..aaa", "aa.aaaa.aa", "aa.aeaa.aa", ".a.aaaa.a.", "...aaaa...", "...abab...", ".........."],
  snowflake:["....a.....", ".a..a..a..", "..a.a.a...", "...aaa....", "aaaacaaaa.", "...aaa....", "..a.a.a...", ".a..a..a..", "....a.....", ".........."],
  snowman:  ["...dddd...", "...dddd...", "..dddddd..", "...aaaa...", "..aeaeaa..", "..aaaaab..", ".aaaaaaab.", ".aacaaaab.", ".aaaaaaab.", "..bbbbbb.."],
  mitten:   ["..aaaa....", ".aaaaaa...", ".acaaaa.aa", ".aaaaaaaab", ".aaaaaaab.", ".aaaaaab..", ".dddddd...", ".dddddd...", "..........", ".........."],
  cup:      ["..d..d....", "...d..d...", "..........", ".aaaaaa...", ".acaaaaaa.", ".aaaaaa.a.", ".aaaaaaaa.", "..aaaab...", ".bbbbbbb..", ".........."],
  gem:      ["..aaaaaa..", ".acaaaaab.", "aaccaaaabb", "aaaaaaaaab", ".aaaaaaab.", "..aaaaab..", "...aaab...", "....ab....", "..........", ".........."],
  book:     [".aaaaaaa..", ".aceeeaab.", ".aaaaaaab.", ".aeeeeaab.", ".aaaaaaab.", ".aaaaaaab.", ".aaaaaaab.", ".dddddddb.", "..........", ".........."],
  key:      ["..aaa.....", ".a...a....", ".a.c.a....", ".a...a....", "..aaaa....", "....aaaaa.", "....a.a.a.", "......a...", "..........", ".........."],
  candle:   ["....d.....", "...ded....", "...ded....", "....e.....", "...aaa....", "...aca....", "...aaa....", "...aab....", "..bbbbb...", ".........."],
  pen:      [".......aa.", "......aca.", ".....aaa..", "....dddd..", "...dddd...", "..dddd....", ".eedd.....", ".ee.......", "e.........", ".........."],
  rock:     ["..........", "...aaaa...", "..acaaaa..", ".aaaaaaab.", ".aaabaaab.", "aaaaaaaabb", "aaabaaaabb", ".bbbbbbbb.", "..........", ".........."],
  flame:    ["....a.....", "...aa.....", "...aaa.a..", "..aaaaaa..", "..aadaaa..", ".aaddda.a.", ".adddeda..", ".addeeda..", "..adeea...", "...aaa...."],
  egg:      ["...aaaa...", "..acaaaa..", ".aaaaaaab.", ".adaaadab.", ".aaaaaaab.", ".aaadaaab.", ".aaaaaaab.", "..aaaaab..", "...bbbb...", ".........."],
  moon:     ["...aaa....", "..aca.....", ".aaa......", ".aaa......", ".aaa......", ".aaa......", ".aaab.....", "..aaab....", "...aaab...", ".........."],
  comet:    [".......aa.", "......acaa", "......aaaa", ".....daaa.", "...ddd....", "..ddd.....", ".dd.......", "dd........", "d.........", ".........."],
  planet:   ["..........", "...aaaa...", "..acaaaa..", "ddddddddd.", ".aaaaaaab.", "..aaaaab..", "...bbbb...", "..........", "..........", ".........."],
  sparkle:  ["....a.....", "....a.....", "...aca....", "aaaacaaaa.", "...aca....", "....a...d.", "....a..ddd", "........d.", "..........", ".........."],
  scale:    ["..a....a..", ".aaa..aaa.", "aacaaaaaa.", "aaaaaaaab.", ".aaaaaab..", ".aaaaaaab.", "aacaaaaaa.", ".aaa..aab.", "..a....b..", ".........."],
  pearl:    ["..........", "...aaaa...", "..accaaa..", ".acaaaaab.", ".aaaaaaab.", ".aaaaaaab.", "..aaaaab..", "...bbbb...", "..........", ".........."],
  bandage:  [".......aa.", "......aaa.", ".....adaa.", "....adda..", "...addda..", "..addda...", ".aadda....", ".aaaa.....", "..aa......", ".........."],
  steth:    ["..d...d...", "..d...d...", "..d...d...", "...d.d....", "....d.....", "....d..aa.", "....d.acaa", ".....ddaaa", "......aab.", ".........."],
  rainbow:  ["..aaaaaa..", ".aaddddaa.", "aadeeeedaa", "adecccceda", "adc....cda", "ad......da", "a........a", "..........", "..........", ".........."],
  bookmark: ["..aaaaa...", "..acaaa...", "..aaaaa...", "..aaaaa...", "..aaaaa...", "..aaaaa...", "..aaaaa...", "..aa.aa...", "..a...a...", ".........."],
  honey:    ["...bbbb...", "..aaaaaa..", ".acaaaaab.", ".aaaaaaab.", "..aaaaaa..", "...aaaa...", "....aa....", "....a.....", "..........", ".........."]
};
const SOU_PAL = {
  green:  { o: "#2f5d2a", a: "#5fb35a", b: "#3f8a3c", c: "#b6e8a8", d: "#6b4a2b", e: "#3f8a3c" },
  red:    { o: "#2b2320", a: "#e0473c", b: "#a8302a", c: "#ffb3a6", d: "#2b2320", e: "#3f8a3c" },
  yellow: { o: "#7a5a12", a: "#f2c94c", b: "#c9971d", c: "#fff3bf", d: "#e88a2a", e: "#3f8a3c" },
  gold:   { o: "#7a5a12", a: "#f0b72f", b: "#b8841a", c: "#fff0b0", d: "#d9483b", e: "#3f8a3c" },
  brown:  { o: "#4a2f1b", a: "#b07a4a", b: "#7d522d", c: "#e2b88a", d: "#5c3b22", e: "#3a8c3a" },
  cream:  { o: "#7d6a55", a: "#f3e6d0", b: "#cbb79b", c: "#ffffff", d: "#b07a4a", e: "#7d6a55" },
  pink:   { o: "#7d3550", a: "#f29bb5", b: "#c96a8a", c: "#ffe0ea", d: "#f2c94c", e: "#3f8a3c" },
  blue:   { o: "#1f3f6b", a: "#5c9de0", b: "#3a6fb0", c: "#cfe6ff", d: "#2b4f86", e: "#ffffff" },
  ice:    { o: "#3d6a8a", a: "#bfe6f7", b: "#86bfdb", c: "#ffffff", d: "#3d6a8a", e: "#2b2320" },
  teal:   { o: "#18514f", a: "#3bb3a9", b: "#258079", c: "#b8f0ea", d: "#18514f", e: "#ffffff" },
  purple: { o: "#3f2a66", a: "#9a7ee0", b: "#6c52b0", c: "#e4dbff", d: "#f2c94c", e: "#ffffff" },
  white:  { o: "#7d8590", a: "#f4f6f8", b: "#c6ccd3", c: "#ffffff", d: "#5c9de0", e: "#d9483b" },
  gray:   { o: "#3a3f47", a: "#8c939c", b: "#61676f", c: "#d0d4d9", d: "#3a3f47", e: "#f2c94c" },
  fire:   { o: "#7a2a12", a: "#f08a2a", b: "#c25a1a", c: "#ffe08a", d: "#f2c94c", e: "#fff6c8" },
  night:  { o: "#1d2450", a: "#f2d36b", b: "#c9a640", c: "#fffbe0", d: "#7a8ad9", e: "#ffffff" },
  rainbow:{ o: "#333", a: "#e0473c", b: "#e0473c", c: "#5c9de0", d: "#f2c94c", e: "#5fb35a" },
  steel:  { o: "#2d3340", a: "#c9a640", b: "#9a7a28", c: "#fff0b0", d: "#4f5868", e: "#ffffff" },
  medic:  { o: "#7d6a55", a: "#ffffff", b: "#d6dbe1", c: "#ffffff", d: "#e05a6a", e: "#5c9de0" },
  capsule:{ o: "#7d3550", a: "#f2f2f2", b: "#c6ccd3", c: "#ffffff", d: "#e05a6a", e: "#ffffff" },
  flask:  { o: "#3d6a8a", a: "#e8f3f8", b: "#b9d3df", c: "#ffffff", d: "#6fd0a0", e: "#3d6a8a" }
};
function SOU_IMG(glyph, pal, size = 30){
  const cv = document.createElement("canvas"); cv.width = cv.height = 10; cv.className = "sou-px";
  cv.style.width = cv.style.height = size + "px"; cv.style.imageRendering = "pixelated";
  const x = cv.getContext("2d"), G = SOU_GLYPH[glyph] || SOU_GLYPH.sparkle, P = SOU_PAL[pal] || SOU_PAL.gray;
  G.forEach((row, y) => [...row].forEach((ch, i) => { const col = ch === "." ? null : P[ch]; if (col){ x.fillStyle = col; x.fillRect(i, y, 1, 1); } }));
  return cv;
}
