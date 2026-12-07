/* ============================================================
   Kioku — 自作のアイコン（絵文字の代わり）
   24×24 の線画。色は currentColor（文字色）なので、置いた場所の色に合わせて変わる。
   ICO(name, size?, cls?) → <span class="ico"><svg>…</svg></span>
   ============================================================ */
"use strict";
const ICONS = {
  home:     '<path d="M4 11.5 12 4.5l8 7"/><path d="M6 10v9.5h4.5V15h3v4.5H18V10"/>',
  cards:    '<rect x="7.5" y="4" width="12" height="15" rx="2"/><path d="M5 7.5v11a2 2 0 0 0 2 2h9"/><path d="M10.5 9h6M10.5 12h6M10.5 15h3.5"/>',
  pen:      '<path d="M15.5 4.5l4 4L9 19H5v-4z"/><path d="M13 7l4 4"/>',
  chart:    '<path d="M4 20h16"/><rect x="5.5" y="11" width="3" height="7" rx=".6"/><rect x="10.5" y="6.5" width="3" height="11.5" rx=".6"/><rect x="15.5" y="13.5" width="3" height="4.5" rx=".6"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="M8 13.5h2M11 13.5h2M14 13.5h2M8 16.5h2M11 16.5h2"/>',
  game:     '<path d="M7.5 8h9a4 4 0 0 1 3.9 4.9l-.8 3.5a2.3 2.3 0 0 1-3.9 1.1L13.8 15h-3.6l-1.9 2.5a2.3 2.3 0 0 1-3.9-1.1l-.8-3.5A4 4 0 0 1 7.5 8z"/><path d="M8.5 10.5v3M7 12h3"/><circle cx="15.5" cy="11.2" r=".6" fill="currentColor"/><circle cx="17" cy="12.9" r=".6" fill="currentColor"/>',
  gear:     '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/><circle cx="12" cy="12" r="6.3"/>',
  paw:      '<ellipse cx="12" cy="15.5" rx="4.2" ry="3.6"/><circle cx="6.6" cy="10.6" r="1.7"/><circle cx="9.7" cy="7" r="1.7"/><circle cx="14.3" cy="7" r="1.7"/><circle cx="17.4" cy="10.6" r="1.7"/>',
  menu:     '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
  close:    '<path d="M6 6l12 12M18 6 6 18"/>',
  plus:     '<path d="M12 5v14M5 12h14"/>',
  chevL:    '<path d="M14.5 6 8.5 12l6 6"/>',
  chevR:    '<path d="M9.5 6l6 6-6 6"/>',
  chevD:    '<path d="M6 9.5l6 6 6-6"/>',
  play:     '<path d="M8 5.5v13l10.5-6.5z"/>',
  repeat:   '<path d="M17.5 8.5A6.5 6.5 0 0 0 6 9.5"/><path d="M18 4.5v4h-4"/><path d="M6.5 15.5A6.5 6.5 0 0 0 18 14.5"/><path d="M6 19.5v-4h4"/>',
  memo:     '<path d="M6 3.5h8.5L18.5 7.5V20.5H6z"/><path d="M14.5 3.5v4h4"/><path d="M9 11h6.5M9 14h6.5M9 17h4"/>',
  mail:     '<rect x="3.5" y="6" width="17" height="12.5" rx="2"/><path d="M4 7l8 6 8-6"/>',
  target:   '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  hospital: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  ghost:    '<path d="M6 19.5V11a6 6 0 0 1 12 0v8.5l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6z"/><circle cx="9.8" cy="11" r=".9" fill="currentColor"/><circle cx="14.2" cy="11" r=".9" fill="currentColor"/>',
  flag:     '<path d="M6 21V4"/><path d="M6 4.5h11l-2.5 4 2.5 4H6"/>',
  trash:    '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10.5 10.5v6M13.5 10.5v6"/>',
  pause:    '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
  folder:   '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  inbox:    '<path d="M4 13.5 6.5 5h11l2.5 8.5V19H4z"/><path d="M4 13.5h4.5l1.2 2.3h4.6l1.2-2.3H20"/><path d="M12 7.5v4.5M10 10l2 2 2-2"/>',
  grip:     '<circle cx="9" cy="6.5" r="1.2" fill="currentColor"/><circle cx="15" cy="6.5" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="17.5" r="1.2" fill="currentColor"/><circle cx="15" cy="17.5" r="1.2" fill="currentColor"/>',
  eye:      '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:   '<path d="M4 4l16 16"/><path d="M9.8 6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.9 3.6M6.4 7.6A15.8 15.8 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.3-1.1"/><path d="M10 10a3 3 0 0 0 4.1 4.1"/>',
  check:    '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.8 2.8L16.2 9.5"/>',
  star:     '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
  trophy:   '<path d="M8 4.5h8v5a4 4 0 0 1-8 0z"/><path d="M8 6.5H5a3 3 0 0 0 3 4M16 6.5h3a3 3 0 0 1-3 4"/><path d="M12 13.5v3.5M8.5 20h7M10 17h4l.6 3h-5.2z"/>',
  shop:     '<path d="M5 8.5h14l-1.2 11.5H6.2z"/><path d="M9 10.5V7a3 3 0 0 1 6 0v3.5"/>',
  hand:     '<path d="M8 12.5V6.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V5a1.5 1.5 0 0 1 3 0v6"/><path d="M14 10.5V6.5a1.5 1.5 0 0 1 3 0V14a6.5 6.5 0 0 1-6.5 6.5c-2.2 0-3.6-.9-5-2.6L4 15a1.6 1.6 0 0 1 2.5-2l1.5 1.5"/>',
  cookie:   '<path d="M19.8 12.3A8 8 0 1 1 11.7 4.2a3 3 0 0 0 3.8 3.8 3 3 0 0 0 4.3 4.3z"/><circle cx="9" cy="10" r=".9" fill="currentColor"/><circle cx="14" cy="14.5" r=".9" fill="currentColor"/><circle cx="9.5" cy="15.5" r=".9" fill="currentColor"/>',
  compass:  '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  sparkle:  '<path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8z"/><path d="M18.5 16v4M16.5 18h4"/>',
  flame:    '<path d="M12 3.5c.5 3.5 5.5 5.2 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.6 1.4-4.2 2.6-5.3.2 1.9 1 3 2.2 3.3C11.3 9.6 11 6.3 12 3.5z"/>',
  sun:      '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  coin:     '<ellipse cx="12" cy="12" rx="7.5" ry="8"/><path d="M12 7.5v9M14.5 9.5c-.6-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 3.9 0 1.1-1.1 1.9-2.5 1.9-1 0-2-.4-2.6-1.2"/>',
  ticket:   '<path d="M4 8V6.5h16V8a2.5 2.5 0 0 0 0 5v4.5H4V13a2.5 2.5 0 0 0 0-5z"/><path d="M14.5 7v2M14.5 11v2M14.5 15v2"/>',
  gift:     '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3.5 9h17v3.5h-17zM12 9v11"/><path d="M12 9C10.5 5 7 5 7 7s3 2 5 2c2 0 5 0 5-2s-3.5-2-5 2z"/>',
  list:     '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="5" cy="7" r="1.1" fill="currentColor"/><circle cx="5" cy="12" r="1.1" fill="currentColor"/><circle cx="5" cy="17" r="1.1" fill="currentColor"/>',
  book:     '<path d="M4 5.5c3-1 5.5-1 8 .8v13.2c-2.5-1.8-5-1.8-8-.8z"/><path d="M20 5.5c-3-1-5.5-1-8 .8v13.2c2.5-1.8 5-1.8 8-.8z"/>',
  clock:    '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  sprout:   '<path d="M12 20v-8"/><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6z"/><path d="M12 14c0-3.5 2.5-5.5 7-5.5 0 3.5-2.5 5.5-7 5.5z"/>',
  walk:     '<circle cx="13" cy="4.8" r="1.8"/><path d="M10 21l2-6.5 2.5 2.5V21"/><path d="M8 11.5l2.5-3.5h3l2.5 3.5 2.5 1"/><path d="M10.5 8l-1 5.5"/>',
  run:      '<circle cx="15" cy="4.8" r="1.8"/><path d="M5 12.5l3-2.5 4 .5 2.5 3 3.5 .5"/><path d="M12 10.5 10 15l4 2-1 4"/><path d="M10 15l-4 4"/>',
  alert:    '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".9" fill="currentColor"/>',
  party:    '<path d="M4.5 19.5 9 8l7 7z"/><path d="M14 4.5c.5 1.5 0 2.5-1 3.2M19.5 10c-1.5-.5-2.5 0-3.2 1M16.5 4.5l.5 1.5M19.5 7l-1.5.5"/>',
  bed:      '<path d="M3.5 18.5V7M3.5 15h17v3.5M20.5 15v-2.5a3 3 0 0 0-3-3H11V15"/><circle cx="7.3" cy="11.8" r="2"/>',
  lock:     '<rect x="5.5" y="10.5" width="13" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  image:    '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17.5 10 13l3.5 3 2.5-2 3.5 3"/>',
  scissors: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 19.5 17M8.6 15.6 19.5 7"/>',
  chest:    '<path d="M4 10.5a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5V19H4z"/><path d="M4 11.5h16"/><rect x="10.5" y="10" width="3" height="4" rx=".8"/>',
  board:    '<rect x="3.5" y="4.5" width="5" height="15" rx="1.2"/><rect x="9.5" y="4.5" width="5" height="10" rx="1.2"/><rect x="15.5" y="4.5" width="5" height="12.5" rx="1.2"/>',
  wave:     '<path d="M7.5 11.5V7a1.4 1.4 0 0 1 2.8 0v4"/><path d="M10.3 10V5.5a1.4 1.4 0 0 1 2.8 0V10"/><path d="M13.1 10V6.5a1.4 1.4 0 0 1 2.8 0v7a6 6 0 0 1-6 6c-2 0-3.5-1-4.8-2.6L3.5 14.3a1.5 1.5 0 0 1 2.3-1.9l1.7 1.6"/><path d="M18.5 4.5c1 .8 1.5 1.8 1.5 3"/>',
  ice:      '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 6.5l2.5-2M9.5 19.5 12 17.5l2.5 2M4.5 10.2l3-.7-.8-3M19.5 13.8l-3 .7.8 3M4.5 13.8l3 .7-.8 3M19.5 10.2l-3-.7.8-3"/>',
  trendUp:  '<path d="M4 17l5.5-5.5 3.5 3.5L20 8"/><path d="M15 8h5v5"/>',
  trendDown:'<path d="M4 7l5.5 5.5 3.5-3.5L20 16"/><path d="M15 16h5v-5"/>',
  bell:     '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2H5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  shield:   '<path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  bulb:     '<path d="M9 17.5h6M10 20.5h4"/><path d="M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1 1.4-1 2.5h-5c0-1.1-.2-1.9-1-2.5z"/>',
  moon:     '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  puzzle:   '<path d="M5 8.5h3.5a2 2 0 1 1 4 0H16v3.5a2 2 0 1 1 0 4V19.5H5V16a2 2 0 1 0 0-4z"/>',
  rocket:   '<path d="M14.5 4.5c3 0 5 2 5 5-1.5 3-4.5 6-8 7.5l-4.5-4.5C8.5 9 11.5 6 14.5 4.5z"/><circle cx="14.5" cy="9.5" r="1.6"/><path d="M7 12.5 4.5 13l2 2M11.5 17l-.5 2.5-2-2M6.5 17.5 4 20"/>',
  download: '<path d="M12 4.5V15M8 11l4 4 4-4"/><path d="M5 15v4.5h14V15"/>',
  search:   '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  coffee:   '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3.5c-.6.9.6 1.6 0 2.5M12 3.5c-.6.9.6 1.6 0 2.5"/>',
  save:     '<path d="M5 4.5h11l3 3v12H5z"/><path d="M8 4.5v5h7v-5"/><rect x="8" y="13" width="8" height="6.5" rx=".8"/>',
  wifiOff:  '<path d="M4 4l16 16"/><path d="M8.5 13.5a5 5 0 0 1 5.5-1M5.5 10.5a9 9 0 0 1 4-2.2M18.5 10.5a9 9 0 0 0-3.5-2"/><circle cx="12" cy="17.5" r="1" fill="currentColor"/>',
  thermo:   '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><circle cx="12" cy="17.5" r="1.6" fill="currentColor"/><path d="M12 9v7"/>',
  dice:     '<rect x="4.5" y="4.5" width="15" height="15" rx="3"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/>',
  swords:   '<path d="M5 4.5h3l9 9-2.5 2.5-9-9z"/><path d="M19 4.5h-3l-5 5M13 13.5l-2.5 2.5M14.5 17l3 3M16.5 15l3 3M9.5 17l-3 3M7.5 15l-3 3"/>',
  dot:      '<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>',
  pin:      '<path d="M9 4h6l-1 5 3 3H7l3-3z"/><path d="M12 12v8"/>',
  swipe:    '<path d="M4.5 9.5h8M4.5 9.5 7 7M4.5 9.5 7 12"/><path d="M19.5 14.5h-8M19.5 14.5 17 12M19.5 14.5 17 17"/>',
  upload:   '<path d="M12 15.5V5M8 9l4-4 4 4"/><path d="M5 15v4.5h14V15"/>',
  route:    '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16"/>',
  bolt:     '<path d="M13 3.5 5.5 13.5H11L10 20.5l8-10.5h-5.5z"/>',
  medal:    '<circle cx="12" cy="15" r="5"/><path d="M8.5 11 6 3.5h4l2 5M15.5 11 18 3.5h-4l-2 5"/><path d="M12 12.8v4.4M10.5 14h1.5"/>',
  bag:      '<path d="M6 8.5h12v11.5H6z"/><path d="M9 8.5V6.5a3 3 0 0 1 6 0v2"/><path d="M9.5 12.5h5"/>',
  steth:    '<path d="M6 4v5a4 4 0 0 0 8 0V4"/><path d="M10 13v2.5a4 4 0 0 0 8 0V13"/><circle cx="18" cy="11" r="2"/>',
  brain:    '<path d="M9.5 5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 7 18a3 3 0 0 0 5 1V6a2.5 2.5 0 0 0-2.5-1z"/><path d="M14.5 5a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2A3 3 0 0 1 17 18a3 3 0 0 1-5 1"/>'
};
function ICO(name, size = 18, cls = ""){
  const s = document.createElement("span");
  s.className = "ico" + (cls ? " " + cls : "");
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.sparkle}</svg>`;
  return s;
}
(function(){
  const st = document.createElement("style");
  st.textContent = `.ico{display:inline-flex;align-items:center;justify-content:center;line-height:0;vertical-align:-.18em;flex:none}.ico svg{display:block}`;
  document.head.append(st);
})();
