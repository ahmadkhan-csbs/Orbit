// An index finger acts as an air pointer. Two fingers are reserved for
// swipes so turning the sphere with an open hand never changes planets.
const airControls = (() => {
  const cursor = $("finger");
  let mark = null,
    entered = 0,
    locked = false,
    x = 0,
    y = 0,
    last = 0,
    swipe = null,
    pointing = false,
    releaseAt = null;
  const span = (h) => Math.max(0.045, dist(h[0], h[9]), dist(h[5], h[17]));
  function pose(h) {
    const open = [8, 12, 16, 20].map((k) => dist(h[k], h[0]) > 1.14 * dist(h[k - 2], h[0]));
    if (!open[0] || open[2] || open[3]) return "";
    if (open[1]) return "swipe";
    return "point";
  }
  function clearMark() {
    mark?.classList.remove("targeted");
    locked = false;
    entered = 0;
    mark = null;
    cursor.style.setProperty("--fill", "0deg");
  }
  function reset() {
    clearMark();
    cursor.hidden = true;
    pointing = false;
    swipe = null;
    last = 0;
    releaseAt = null;
  }
  function aim(h, now) {
    const px = clamp((0.9 - h[8].x) / 0.8, 0, 1) * W(),
      py = clamp((h[8].y - 0.08) / 0.77, 0, 1) * H();
    const factor = pointing ? clamp(1 - Math.exp(-(now - last) / 68), 0.26, 0.86) : 1;
    x += (px - x) * factor;
    y += (py - y) * factor;
    pointing = true;
    const dialog = document.querySelector("dialog[open]");
    if (cursor.parentElement !== (dialog || document.body)) (dialog || document.body).append(cursor);
    cursor.hidden = false;
    cursor.style.left = x + "px";
    cursor.style.top = y + "px";
    if (releaseAt && Math.hypot(x - releaseAt.x, y - releaseAt.y) < 20) return;
    releaseAt = null;
    const node = document.elementFromPoint(clamp(x, 1, W() - 1), clamp(y, 1, H() - 1));
    let target = node?.closest("button:not([disabled]),summary,label");
    if (dialog && !dialog.contains(target)) target = null;
    // Do not trigger browser-only actions or file downloads from a dwell.
    if (["download", "fsBtn", "fullSpace", "start"].includes(target?.id)) target = null;
    const zone = node?.closest("#reading,#results,#trips,.popup,dialog");
    if (!target && zone && zone.clientHeight < zone.scrollHeight) {
      const r = zone.getBoundingClientRect(),
        dy = y - r.top < 50 ? -1 : r.bottom - y < 56 ? 1 : 0;
      if (dy) zone.scrollTop += dy * clamp((now - last) * 0.26, 4, 26);
    }
    if (!target && mark?.isConnected && mark.getClientRects().length) {
      const r = mark.getBoundingClientRect();
      if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8) target = mark;
    }
    if (target !== mark) {
      clearMark();
      mark = target;
      entered = now;
      mark?.classList.add("targeted");
    }
    if (!mark) {
      handStatus("Point to select", "Hold over a button to activate.");
      return;
    }
    const label = mark.getAttribute("aria-label") || mark.innerText || mark.title || "Select";
    const progress = clamp((now - entered) / 800, 0, 1);
    cursor.style.setProperty("--fill", 360 * progress + "deg");
    handStatus(locked ? "Selected" : "Selecting", label.trim().slice(0, 42));
    if (!locked && progress >= 1) {
      locked = true;
      releaseAt = { x, y };
      mark.click();
    }
  }
  function input(hands, now) {
    if (now - last > 460) reset();
    const h = hands.length === 1 ? hands[0] : null,
      kind = h ? pose(h) : "";
    if (kind === "point") {
      swipe = null;
      aim(h, now);
      last = now;
      return true;
    }
    clearMark();
    cursor.hidden = true;
    pointing = false;
    releaseAt = null;
    if (kind === "swipe" && !document.querySelector("dialog[open]")) {
      const u = 1 - (h[0].x + h[5].x + h[9].x) / 3;
      if (!swipe || (!swipe.done && now - swipe.since > 1200)) swipe = { u, since: now, done: false };
      const dx = u - swipe.u;
      if (!swipe.done && now - swipe.since >= 75 && Math.abs(dx) > clamp(0.75 * span(h), 0.105, 0.17)) {
        swipe.done = true;
        solar.step(dx > 0 ? 1 : -1);
      }
      handStatus(
        swipe.done ? "Planet changed" : "V swipe",
        swipe.done ? "Lower your fingers to reset." : "Move left or right to switch.",
      );
      last = now;
      return true;
    }
    swipe = null;
    last = now;
    return false;
  }
  return { input, reset, pose };
})();
