const icons = {
 planet:'<circle cx="12" cy="12" r="8"/><path d="M4.1 12C-3 19 4 20 13 15S26 4 19 6"/>',
 orbits:'<circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="6"/><path d="M4 6a10 10 0 1 0 5-3.5"/><circle cx="6.3" cy="3.7" r="1.25" fill="currentColor"/>',
 book:'<path d="M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14"/>',
 play:'<path d="M7 4l13 8-13 8z" fill="currentColor" stroke-width="1.2"/>',
 reset:'<path d="M4 10a8.3 8.3 0 1 1 1.5 7M4 4v6h6"/>',
 drag:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3"/>',
 scroll:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
 pointer:'<path d="M9 14V4a1.6 1.6 0 0 1 3.2 0v6l6 1a3 3 0 0 1 2.4 3.2L20 20l-1 2H10L4 14a1.8 1.8 0 0 1 2.6-2.3z"/>',
 swipe:'<path d="M9 14 6 4a1.6 1.6 0 0 1 3-1l3 8 3-8a1.6 1.6 0 0 1 3 1l-2 7 3 1a3 3 0 0 1 2 3l-1 6H10l-6-7a1.8 1.8 0 0 1 2.6-2.3z"/>',
  search: '<circle cx="10.6" cy="10.6" r="7.2"/><path d="m16.2 16.2 5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  hand: '<path d="M7.6 12V5.5a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 1 1 3.2 0v7-5.6a1.6 1.6 0 0 1 3.2 0V12 8a1.6 1.6 0 1 1 3.2 0v6.1c0 5.1-2.8 7.9-7.3 7.9-3.4 0-5.2-1.5-6.7-4l-3.5-5.6a1.8 1.8 0 0 1 2.9-2.1l1.8 2.3Z"/>',
  help: '<circle cx="12" cy="12" r="9.2"/><path d="M9.4 9.2a2.7 2.7 0 1 1 4 2.3c-.94.55-1.4 1-1.4 2M12 16.9v.1"/>',
  spin: '<ellipse cx="12" cy="12" rx="5.8" ry="9"/><path d="M4 9c-5 2-3.1 5.6 6 5.8l7-.5m-3-2 3 2.05-2.2 2.7M20 9c2.7 1.2 3.6 3.1.5 4.3"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.4"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  compass: '<circle cx="12" cy="12" r="9.5"/><path d="m16.3 7.7-2.6 6-6 2.6 2.6-6z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  cross:
    '<circle cx="12" cy="12" r="7.3"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.5" ry="9.5"/><path d="M2.5 12h19"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  shrink: '<path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  satellite:
    '<path d="m8 11 5-5 5 5-5 5zm6-6 3-3 5 5-3 3M5 14l-3 3 5 5 3-3zM3 5c3 0 5 2 5 5M3 9v.2M17 15l4 4m-4 1 4-4"/>',
  zoom: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5M7 10.5h7M10.5 7v7"/>',
  pin: '<path d="M19.5 10c0 6-7.5 12-7.5 12S4.5 16 4.5 10a7.5 7.5 0 0 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  cam: '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
};
const icon = (n) =>
  '<svg fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">' +
  icons[n] +
  "</svg>";
document.querySelectorAll("i[data-icon]").forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
